/**
 * LynkApp / ConnectHub — Firebase Cloud Functions
 * Updated: September 14, 2026
 *
 * Sprint 3 additions:
 *  1. onNewMatch         — push notification to both users when a dating match is created
 *  2. onNewMessage       — push DM notification when receiver's app is closed
 *  3. onUserReportSubmit — alert admins + auto-flag content when a report is filed
 *  4. cleanExpiredStories (scheduled) — delete stories older than 24 hours every hour
 *  5. weeklyCreatorPayouts (scheduled) — trigger Stripe Connect payouts weekly
 *
 * Existing functions retained below the new ones.
 */

const functions = require('firebase-functions/v1');
const admin     = require('firebase-admin');

// Initialize once
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// Safe helper to read legacy runtime config without crashing if unavailable
function getLegacyConfig() {
  try {
    return typeof functions.config === 'function' ? functions.config() : {};
  } catch {
    return {};
  }
}

// ─── Helper: send OneSignal push notification (uses Node 22 native fetch) ─────
async function sendOneSignalPush({ userIds, title, body, data = {} }) {
  const cfg = getLegacyConfig();
  const appId  = process.env.ONESIGNAL_APP_ID       || cfg.onesignal?.app_id;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY || cfg.onesignal?.api_key;

  if (!appId || !apiKey) {
    console.warn('[OneSignal] Keys not configured — skipping OneSignal push');
    return;
  }

  const payload = {
    app_id: appId,
    include_external_user_ids: userIds,
    headings: { en: title },
    contents: { en: body },
    data,
    channel_for_external_user_ids: 'push',
  };

  try {
    const res = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    console.log('[OneSignal] Push sent:', JSON.stringify(json));
  } catch (err) {
    console.error('[OneSignal] Push error:', err.message);
  }
}

// ─── Helper: send FCM push notification (supports both pushToken & fcmToken) ──
async function sendFcmPushToUser(userId, title, body, data = {}) {
  try {
    const snap = await db.collection('users').doc(userId).get();
    if (!snap.exists) return;
    const u = snap.data() || {};
    const token = u.pushToken || u.fcmToken;
    if (!token) return;

    await admin.messaging().send({
      token,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v ?? '')])),
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });
  } catch (err) {
    console.warn('[FCM] Push skipped for', userId, ':', err.message);
  }
}

// ─── Helper: write standardized in-app notification doc ───────────────────────
async function createInAppNotification({ recipientId, senderId = 'system', type, title, body, data = {} }) {
  await db.collection('notifications').add({
    recipientId,
    recipientUid: recipientId,
    userId: recipientId,
    senderId,
    type,
    title,
    body,
    data,
    read: false,
    isRead: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}

// ─── 0. onSwipeCreate — detect mutual right-swipes & create match ─────────────
exports.onSwipeCreate = functions.firestore
  .document('dating_swipes/{swipeId}')
  .onCreate(async (snap) => {
    const swipe = snap.data();
    if (!swipe) return null;

    const fromUid = swipe.fromUid || swipe.swiperId;
    const toUid   = swipe.toUid   || swipe.swipedId;
    const dir     = swipe.direction || swipe.action;

    if (!fromUid || !toUid || (dir !== 'right' && dir !== 'like' && dir !== 'superlike')) {
      return null;
    }

    const reverseSnap = await db.collection('dating_swipes')
      .where('fromUid', '==', toUid)
      .where('toUid', '==', fromUid)
      .limit(5)
      .get();

    const isMutual = reverseSnap.docs.some((d) => {
      const rDir = d.data().direction || d.data().action;
      return rDir === 'right' || rDir === 'like' || rDir === 'superlike';
    });

    if (!isMutual) return null;

    const sorted = [fromUid, toUid].sort();
    const matchId = `${sorted[0]}_${sorted[1]}`;
    const [u1Snap, u2Snap] = await Promise.all([
      db.collection('users').doc(sorted[0]).get().catch(() => null),
      db.collection('users').doc(sorted[1]).get().catch(() => null),
    ]);
    const displayNames = {
      [sorted[0]]: (u1Snap?.exists && u1Snap.data().displayName) || 'Match',
      [sorted[1]]: (u2Snap?.exists && u2Snap.data().displayName) || 'Match',
    };
    const matchPayload = {
      users: sorted,
      user1Id: sorted[0],
      user2Id: sorted[1],
      displayNames,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'active',
    };

    await Promise.all([
      db.collection('dating_matches').doc(matchId).set(matchPayload, { merge: true }),
      db.collection('matches').doc(matchId).set(matchPayload, { merge: true }),
    ]);

    console.log(`[onSwipeCreate] Mutual match created: ${matchId}`);
    return null;
  });

// ─── 1. onNewMatch — dating match push notification ───────────────────────────
// Triggered when a document is created in /matches/{matchId}
// The document must have: { user1Id, user2Id, createdAt }
exports.onNewMatch = functions.firestore
  .document('matches/{matchId}')
  .onCreate(async (snap, context) => {
    const match   = snap.data();
    const matchId = context.params.matchId;

    const user1Id = match?.user1Id || match?.userId1 || match?.users?.[0];
    const user2Id = match?.user2Id || match?.userId2 || match?.users?.[1];

    if (!user1Id || !user2Id) {
      console.warn('[onNewMatch] Missing user IDs in match document:', matchId);
      return null;
    }

    // Fetch both user display names for a personalised message
    const [u1Snap, u2Snap] = await Promise.all([
      db.collection('users').doc(user1Id).get(),
      db.collection('users').doc(user2Id).get(),
    ]);

    const u1Name = u1Snap.exists ? (u1Snap.data().displayName || 'Someone') : 'Someone';
    const u2Name = u2Snap.exists ? (u2Snap.data().displayName || 'Someone') : 'Someone';

    // Write in-app notifications + send OneSignal & FCM push to both users
    await Promise.all([
      createInAppNotification({
        recipientId: user1Id,
        senderId: user2Id,
        type: 'match',
        title: '💘 You have a new match!',
        body: `You matched with ${u2Name}! Say hello 👋`,
        data: { type: 'new_match', matchId, otherUserId: user2Id },
      }),
      createInAppNotification({
        recipientId: user2Id,
        senderId: user1Id,
        type: 'match',
        title: '💘 You have a new match!',
        body: `You matched with ${u1Name}! Say hello 👋`,
        data: { type: 'new_match', matchId, otherUserId: user1Id },
      }),
      sendOneSignalPush({
        userIds: [user1Id],
        title:   '💘 You have a new match!',
        body:    `You matched with ${u2Name}! Say hello 👋`,
        data:    { type: 'new_match', matchId, otherUserId: user2Id },
      }),
      sendOneSignalPush({
        userIds: [user2Id],
        title:   '💘 You have a new match!',
        body:    `You matched with ${u1Name}! Say hello 👋`,
        data:    { type: 'new_match', matchId, otherUserId: user1Id },
      }),
      sendFcmPushToUser(user1Id, '💘 You have a new match!', `You matched with ${u2Name}! Say hello 👋`, { type: 'match', matchId }),
      sendFcmPushToUser(user2Id, '💘 You have a new match!', `You matched with ${u1Name}! Say hello 👋`, { type: 'match', matchId }),
    ]);

    console.log(`[onNewMatch] Push sent to ${user1Id} and ${user2Id} for match ${matchId}`);
    return null;
  });

// ─── 2. onNewMessage — DM push when receiver's app is closed ─────────────────
// Triggered when a document is created in /conversations/{convId}/messages/{msgId}
// Document must have: { senderId, receiverId, text, conversationId }
exports.onNewMessage = functions.firestore
  .document('conversations/{convId}/messages/{msgId}')
  .onCreate(async (snap, context) => {
    const msg    = snap.data();
    const convId = context.params.convId;

    if (!msg || !msg.senderId) {
      console.warn('[onNewMessage] Missing sender in message:', context.params.msgId);
      return null;
    }

    const senderId = msg.senderId;
    let receiverId = msg.receiverId || msg.recipientId;
    if (!receiverId) {
      const convSnap = await db.collection('conversations').doc(convId).get();
      const participants = convSnap.exists ? (convSnap.data().participants || []) : [];
      receiverId = participants.find((p) => p !== senderId);
    }
    if (!receiverId || receiverId === senderId) return null;

    const text = msg.text || (msg.type === 'gif' ? 'Sent a GIF' : 'Sent you a message');
    const preview = text.length > 80 ? text.slice(0, 80) + '…' : text;

    // Fetch sender's name
    const senderSnap = await db.collection('users').doc(senderId).get();
    const senderName = senderSnap.exists ? (senderSnap.data().displayName || 'Someone') : 'Someone';

    // Update unread count on conversation
    await db.collection('conversations').doc(convId).set({
      unreadCounts: { [receiverId]: admin.firestore.FieldValue.increment(1) },
      unread: { [receiverId]: admin.firestore.FieldValue.increment(1) },
      lastMessage: preview,
      lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true }).catch(() => {});

    // Only send push if receiver is NOT currently in the conversation
    const presenceRef = db.collection('presence').doc(`${receiverId}_${convId}`);
    const presenceSnap = await presenceRef.get();
    const isInConv = presenceSnap.exists && presenceSnap.data().active === true;

    if (isInConv) {
      console.log(`[onNewMessage] Receiver ${receiverId} is active in conversation — skipping push`);
      return null;
    }

    await Promise.all([
      createInAppNotification({
        recipientId: receiverId,
        senderId,
        type: 'message',
        title: `💬 ${senderName}`,
        body: preview,
        data: { type: 'new_message', conversationId: convId, senderId },
      }),
      sendOneSignalPush({
        userIds: [receiverId],
        title:   `💬 ${senderName}`,
        body:    preview,
        data:    { type: 'new_message', conversationId: convId, senderId },
      }),
      sendFcmPushToUser(receiverId, `💬 ${senderName}`, preview, { type: 'message', conversationId: convId, senderId }),
    ]);

    console.log(`[onNewMessage] Push sent to ${receiverId} from ${senderId}`);
    return null;
  });

// ─── 3. onUserReportSubmit — admin alert + auto-flag ─────────────────────────
// Triggered when a report document is created in /reports/{reportId}
// Document must have: { reporterId, reportedUserId?, reportedPostId?, reason, category }
exports.onUserReportSubmit = functions.firestore
  .document('reports/{reportId}')
  .onCreate(async (snap, context) => {
    const report   = snap.data();
    const reportId = context.params.reportId;

    if (!report) return null;

    const reporterId      = report.reporterId || report.reportedBy || report.reportedById || 'unknown';
    const reportedUserId  = report.reportedUserId || (report.targetType === 'user' ? report.targetId : null);
    const reportedPostId  = report.reportedPostId || report.postId || (report.targetType === 'post' ? report.targetId : null);
    const reportedStoryId = report.reportedStoryId || (report.targetType === 'story' ? report.targetId : null);
    const reason          = report.reason || 'Reported content';
    const category        = report.category || report.targetType || 'general';

    console.log(`[onUserReportSubmit] New report ${reportId}: category=${category}, reason=${reason}`);

    // 1. Mark the report as received + pending review
    await snap.ref.update({
      status: 'pending',
      reporterId,
      receivedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 2. Auto-flag the reported user/content so admins see it in both flaggedContent and AdminContentModerationPage
    const flagData = {
      reportId,
      reporterId,
      reason,
      category,
      flaggedAt: admin.firestore.FieldValue.serverTimestamp(),
      autoFlagged: true,
      status: 'pending_review',
    };

    const flagTasks = [];

    if (reportedUserId) {
      flagTasks.push(
        db.collection('flaggedUsers').doc(reportedUserId).set(flagData, { merge: true })
      );
    }

    if (reportedPostId) {
      flagTasks.push(
        db.collection('flaggedContent').doc(reportedPostId).set(flagData, { merge: true }),
        db.collection('posts').doc(reportedPostId).set({
          flagged: true,
          flagStatus: 'pending',
          flagReason: reason,
          flaggedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true }).catch(() => {})
      );
    }

    if (reportedStoryId) {
      flagTasks.push(
        db.collection('flaggedContent').doc(reportedStoryId).set(flagData, { merge: true }),
        db.collection('stories').doc(reportedStoryId).set({
          flagged: true,
          flagStatus: 'pending',
          flagReason: reason,
          flaggedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true }).catch(() => {})
      );
    }

    await Promise.all(flagTasks);

    // 3. Send FCM push to all admin devices
    const adminsSnap = await db.collection('users').where('role', '==', 'admin').get();
    const adminIds   = adminsSnap.docs.map(d => d.id);

    if (adminIds.length > 0) {
      await sendOneSignalPush({
        userIds: adminIds,
        title:   '🚨 New Content Report',
        body:    `Report filed: ${category} — ${reason ? reason.slice(0, 60) : 'No reason given'}`,
        data:    { type: 'admin_report', reportId, reportedUserId, reportedPostId },
      });
    }

    console.log(`[onUserReportSubmit] Report ${reportId} processed. Admins notified: ${adminIds.length}`);
    return null;
  });

// ─── 4. cleanExpiredStories — scheduled every hour ────────────────────────────
// Stories expire 24 hours after creation. This function deletes them from Firestore.
exports.cleanExpiredStories = functions.pubsub
  .schedule('every 60 minutes')
  .onRun(async () => {
    const cutoff = admin.firestore.Timestamp.fromDate(
      new Date(Date.now() - 24 * 60 * 60 * 1000)
    );

    const expired = await db.collection('stories')
      .where('createdAt', '<', cutoff)
      .limit(200)
      .get();

    if (expired.empty) {
      console.log('[cleanExpiredStories] No expired stories found.');
      return null;
    }

    const batch = db.batch();
    let count = 0;

    expired.docs.forEach(doc => {
      batch.delete(doc.ref);
      count++;
    });

    await batch.commit();
    console.log(`[cleanExpiredStories] Deleted ${count} expired stories.`);
    return null;
  });

// ─── 5. weeklyCreatorPayouts — scheduled every Monday 6am UTC ────────────────
// Triggers the backend payout endpoint which calculates & initiates Stripe Connect payouts.
exports.weeklyCreatorPayouts = functions.pubsub
  .schedule('0 6 * * 1') // Every Monday at 06:00 UTC
  .timeZone('UTC')
  .onRun(async () => {
    const backendUrl = process.env.BACKEND_URL || 'https://api.lynkapp.net';
    const adminKey   = process.env.INTERNAL_API_KEY || '';

    try {
      const res = await fetch(`${backendUrl}/api/v1/monetization/trigger-payouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': adminKey,
        },
      });
      const json = await res.json();
      console.log('[weeklyCreatorPayouts] Payout trigger response:', JSON.stringify(json));
    } catch (err) {
      console.error('[weeklyCreatorPayouts] Failed to trigger payouts:', err.message);
    }

    return null;
  });

// ─── 6. onStreamCreate — Notify followers when a creator goes LIVE ───────────
exports.onStreamCreate = functions.firestore
  .document('streams/{streamId}')
  .onCreate(async (snap, context) => {
    const stream = snap.data();
    const streamId = context.params.streamId;
    if (!stream || (stream.status !== 'live' && !stream.isLive)) return null;

    const hostUid = stream.hostId || stream.uid || stream.userId;
    if (!hostUid) return null;

    const hostSnap = await db.collection('users').doc(hostUid).get();
    const hostData = hostSnap.exists ? hostSnap.data() : {};
    const creatorName = stream.userName || hostData.displayName || hostData.username || 'A creator';
    const streamTitle = stream.title || 'Live now on LynkApp!';

    // Gather followers from both users/{hostUid}/followers subcollection and followers array
    const followerSet = new Set();
    if (Array.isArray(hostData.followers)) {
      hostData.followers.forEach((f) => { if (f && f !== hostUid) followerSet.add(f); });
    }
    try {
      const subSnap = await db.collection('users').doc(hostUid).collection('followers').limit(500).get();
      subSnap.docs.forEach((d) => { if (d.id && d.id !== hostUid) followerSet.add(d.id); });
    } catch (_) { /* subcollection optional */ }

    const followers = Array.from(followerSet).slice(0, 500);
    if (followers.length === 0) {
      console.log(`[onStreamCreate] Stream ${streamId} by ${hostUid} — 0 followers to notify.`);
      return null;
    }

    const title = `🔴 ${creatorName} is LIVE!`;
    const body = streamTitle.slice(0, 100);
    const actionUrl = `/live/watch/${streamId}`;

    // 1. Write in-app notifications in chunks of 400
    for (let i = 0; i < followers.length; i += 400) {
      const chunk = followers.slice(i, i + 400);
      const batch = db.batch();
      chunk.forEach((followerUid) => {
        const ref = db.collection('notifications').doc();
        batch.set(ref, {
          recipientId: followerUid,
          userId: followerUid,
          senderId: hostUid,
          fromUid: hostUid,
          fromName: creatorName,
          fromAvatar: hostData.photoURL || hostData.avatar || stream.hostAvatar || null,
          type: 'live_stream',
          title,
          message: body,
          streamId,
          actionUrl,
          read: false,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });
      await batch.commit();
    }

    // 2. Send push via OneSignal + FCM
    await Promise.all([
      sendOneSignalPush({
        userIds: followers,
        title,
        body,
        data: { type: 'live_stream', streamId, hostUid, url: actionUrl },
      }),
      ...followers.slice(0, 50).map((fUid) =>
        sendFcmPushToUser(fUid, title, body, { type: 'live_stream', streamId, url: actionUrl }).catch(() => {})
      ),
    ]);

    console.log(`[onStreamCreate] Notified ${followers.length} follower(s) for stream ${streamId}`);
    return null;
  });

// ─── 8. onMarketplaceOrderCreate — notify seller(s) on new purchase ──────────
exports.onMarketplaceOrderCreate = functions.firestore
  .document('marketplace_orders/{orderId}')
  .onCreate(async (snap, context) => {
    const order = snap.data();
    const orderId = context.params.orderId;
    if (!order) return null;

    const buyerId = order.buyerId || '';
    const buyerName = order.buyerName || 'A buyer';
    const items = Array.isArray(order.items) ? order.items : [];
    const firstTitle = items[0]?.title || 'your item';
    const extraCount = items.length > 1 ? ` (+${items.length - 1} more)` : '';
    const totalStr = `$${Number(order.total || 0).toFixed(2)}`;

    const sellerIds = Array.from(new Set(
      (Array.isArray(order.sellerIds) ? order.sellerIds : [])
        .concat(order.sellerId ? [order.sellerId] : [])
        .concat(items.map((i) => i.sellerId).filter(Boolean))
    )).filter((sUid) => sUid && sUid !== buyerId);

    if (!sellerIds.length) {
      console.log(`[onMarketplaceOrderCreate] Order ${orderId} has no distinct sellerId — skipping`);
      return null;
    }

    const title = '🛍️ New Marketplace Sale!';
    const body = `${buyerName} ordered "${firstTitle}"${extraCount} (${totalStr})`;
    const actionUrl = '/marketplace/seller/dashboard';

    await Promise.all([
      ...sellerIds.map((sellerUid) =>
        createInAppNotification({
          recipientId: sellerUid,
          senderId: buyerId || 'system',
          type: 'marketplace_sale',
          title,
          body,
          data: { type: 'marketplace_sale', orderId, url: actionUrl },
        }).catch(() => {})
      ),
      sendOneSignalPush({ userIds: sellerIds, title, body, data: { type: 'marketplace_sale', orderId, url: actionUrl } }),
      ...sellerIds.map((sellerUid) =>
        sendFcmPushToUser(sellerUid, title, body, { type: 'marketplace_sale', orderId, url: actionUrl }).catch(() => {})
      ),
    ]);

    console.log(`[onMarketplaceOrderCreate] Notified ${sellerIds.length} seller(s) for order ${orderId}`);
    return null;
  });

// ─── 9. onMarketplaceOrderUpdate — notify buyer on shipment/refund & seller on delivery ──
exports.onMarketplaceOrderUpdate = functions.firestore
  .document('marketplace_orders/{orderId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data() || {};
    const after = change.after.data() || {};
    const orderId = context.params.orderId;

    if (!after.status || before.status === after.status) return null;

    const status = String(after.status);
    const buyerId = after.buyerId || '';
    const firstTitle = (Array.isArray(after.items) && after.items[0]?.title) || 'your order';
    const buyerUrl = `/marketplace/orders/${orderId}`;

    if (status === 'Shipped' && buyerId) {
      const trackingInfo = after.trackingCode ? ` · Track: ${after.trackingCode}` : '';
      const title = '🚚 Your order has shipped!';
      const body = `"${firstTitle}" is on the way${trackingInfo}`;
      await Promise.all([
        createInAppNotification({ recipientId: buyerId, senderId: after.sellerId || 'system', type: 'marketplace_shipped', title, body, data: { type: 'marketplace_shipped', orderId, trackingCode: after.trackingCode || '', url: buyerUrl } }),
        sendOneSignalPush({ userIds: [buyerId], title, body, data: { type: 'marketplace_shipped', orderId, url: buyerUrl } }),
        sendFcmPushToUser(buyerId, title, body, { type: 'marketplace_shipped', orderId, url: buyerUrl }),
      ]);
      console.log(`[onMarketplaceOrderUpdate] Sent Shipped alert to buyer ${buyerId} for ${orderId}`);
    } else if ((status === 'Cancelled' || status === 'Refunded' || status === 'Payment Failed') && buyerId) {
      const title = `📦 Order ${status}`;
      const body = `Your order for "${firstTitle}" is now ${status}.`;
      await Promise.all([
        createInAppNotification({ recipientId: buyerId, senderId: after.sellerId || 'system', type: 'marketplace_status', title, body, data: { type: 'marketplace_status', orderId, status, url: buyerUrl } }),
        sendOneSignalPush({ userIds: [buyerId], title, body, data: { type: 'marketplace_status', orderId, url: buyerUrl } }),
        sendFcmPushToUser(buyerId, title, body, { type: 'marketplace_status', orderId, url: buyerUrl }),
      ]);
      console.log(`[onMarketplaceOrderUpdate] Sent ${status} alert to buyer ${buyerId} for ${orderId}`);
    } else if (status === 'Delivered') {
      const sellerIds = Array.from(new Set(
        (Array.isArray(after.sellerIds) ? after.sellerIds : []).concat(after.sellerId ? [after.sellerId] : [])
      )).filter((sUid) => sUid && sUid !== buyerId);
      if (sellerIds.length) {
        const title = '✅ Buyer Confirmed Delivery!';
        const body = `Order "${firstTitle}" (#${orderId.slice(-8)}) was marked delivered.`;
        const sellerUrl = '/marketplace/seller/dashboard';
        await Promise.all([
          ...sellerIds.map((sUid) => createInAppNotification({ recipientId: sUid, senderId: buyerId || 'system', type: 'marketplace_delivered', title, body, data: { type: 'marketplace_delivered', orderId, url: sellerUrl } }).catch(() => {})),
          sendOneSignalPush({ userIds: sellerIds, title, body, data: { type: 'marketplace_delivered', orderId, url: sellerUrl } }),
          ...sellerIds.map((sUid) => sendFcmPushToUser(sUid, title, body, { type: 'marketplace_delivered', orderId, url: sellerUrl }).catch(() => {})),
        ]);
        console.log(`[onMarketplaceOrderUpdate] Sent Delivered alert to seller(s) for ${orderId}`);
      }
    }

    return null;
  });

// ─── 10. onDatingMessageCreate — notify match recipient on new dating chat message ──
exports.onDatingMessageCreate = functions.firestore
  .document('matches/{matchId}/messages/{msgId}')
  .onCreate(async (snap, context) => {
    const msg = snap.data();
    const matchId = context.params.matchId;
    if (!msg || !msg.senderId) return null;

    const matchSnap = await db.collection('matches').doc(matchId).get();
    if (!matchSnap.exists) return null;
    const match = matchSnap.data() || {};
    if (match.status === 'unmatched') return null;

    const users = Array.isArray(match.users) ? match.users : [match.user1Id, match.user2Id].filter(Boolean);
    const recipientId = users.find((u) => u && u !== msg.senderId);
    if (!recipientId) return null;

    const senderSnap = await db.collection('users').doc(msg.senderId).get().catch(() => null);
    const senderName = (senderSnap?.exists && senderSnap.data().displayName) || match.displayNames?.[msg.senderId] || 'Your Match';
    const preview = String(msg.text || 'Sent you a message').slice(0, 100);
    const actionUrl = `/dating/chat/${matchId}`;

    await Promise.all([
      createInAppNotification({
        recipientId,
        senderId: msg.senderId,
        type: 'dating_message',
        title: `💘 ${senderName}`,
        body: preview,
        data: { type: 'dating_message', matchId, senderId: msg.senderId, url: actionUrl },
      }),
      sendOneSignalPush({ userIds: [recipientId], title: `💘 ${senderName}`, body: preview, data: { type: 'dating_message', matchId, url: actionUrl } }),
      sendFcmPushToUser(recipientId, `💘 ${senderName}`, preview, { type: 'dating_message', matchId, url: actionUrl }),
    ]);

    console.log(`[onDatingMessageCreate] Notified ${recipientId} in match ${matchId}`);
    return null;
  });

// ─── 11. onUserCreateReferral — credit referrer on new signup with ?ref= code ──
exports.onUserCreateReferral = functions.firestore
  .document('users/{newUid}')
  .onCreate(async (snap, context) => {
    const newUser = snap.data();
    const newUid = context.params.newUid;
    if (!newUser || !newUser.referredByCode) return null;

    const code = String(newUser.referredByCode).trim();
    if (!code || code === newUid.slice(0, 8)) return null;

    // Resolve referrer by referralCode field OR UID prefix
    let referrerDoc = null;
    const byCode = await db.collection('users').where('referralCode', '==', code).limit(1).get();
    if (!byCode.empty) {
      referrerDoc = byCode.docs[0];
    } else {
      const byRange = await db.collection('users')
        .where(admin.firestore.FieldPath.documentId(), '>=', code)
        .where(admin.firestore.FieldPath.documentId(), '<=', code + '\uf8ff')
        .limit(1)
        .get();
      if (!byRange.empty) referrerDoc = byRange.docs[0];
    }

    if (!referrerDoc || referrerDoc.id === newUid) return null;

    const referrerUid = referrerDoc.id;
    const prevCount = Number(referrerDoc.data()?.referralCount || 0);
    const nextCount = prevCount + 1;
    const badgesToAdd = [];
    if (nextCount >= 1) badgesToAdd.push('Early Adopter');
    if (nextCount >= 3) badgesToAdd.push('Beta Pioneer');
    if (nextCount >= 10) badgesToAdd.push('Ambassador');

    await referrerDoc.ref.set({
      referralCount: admin.firestore.FieldValue.increment(1),
      ...(badgesToAdd.length ? { badges: admin.firestore.FieldValue.arrayUnion(...badgesToAdd) } : {}),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    const joinerName = newUser.displayName || 'A friend';
    const title = '🎉 New Referral Joined!';
    const body = `${joinerName} joined LynkApp using your invite link (${nextCount} total referrals)!`;

    await Promise.all([
      createInAppNotification({
        recipientId: referrerUid,
        senderId: newUid,
        type: 'referral',
        title,
        body,
        data: { type: 'referral', referredUid: newUid, referralCount: nextCount, url: '/invite' },
      }),
      sendOneSignalPush({ userIds: [referrerUid], title, body, data: { type: 'referral', url: '/invite' } }),
      sendFcmPushToUser(referrerUid, title, body, { type: 'referral', url: '/invite' }),
    ]);

    console.log(`[onUserCreateReferral] Credited referral to ${referrerUid} (count=${nextCount}) for ${newUid}`);
    return null;
  });

// ─── Keep any previously defined functions below this line ────────────────────
// (admin role setter, etc.)
try {
  const existingFunctions = require('./set-admin-role');
  if (existingFunctions) {
    Object.assign(exports, existingFunctions);
  }
} catch (_) {
  // set-admin-role.js doesn't export functions — that's fine
}
