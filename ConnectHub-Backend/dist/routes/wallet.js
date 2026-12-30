"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const email_service_1 = __importDefault(require("../services/email.service"));
const stripe_connect_service_1 = require("../services/stripe-connect-service");
function getFirestore() {
    try {
        if (!(0, app_1.getApps)().length) {
            const saPath = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path_1.default.join(__dirname, '../../serviceAccountKey.json');
            if (fs_1.default.existsSync(saPath)) {
                (0, app_1.initializeApp)({ credential: (0, app_1.cert)(require(saPath)) });
            }
            else {
                (0, app_1.initializeApp)({ credential: (0, app_1.applicationDefault)() });
            }
        }
        return (0, firestore_1.getFirestore)();
    }
    catch (err) {
        console.warn('[wallet] Firestore init failed:', err?.message);
        return null;
    }
}
const router = (0, express_1.Router)();
router.get('/status', (_req, res) => {
    res.json({
        stripeConfigured: (0, stripe_connect_service_1.isStripeConfigured)(),
        testMode: (process.env.STRIPE_SECRET_KEY || '').startsWith('sk_test_'),
    });
});
router.get('/coin-packages', (_req, res) => {
    res.json({ packages: stripe_connect_service_1.COIN_PACKAGES });
});
router.post('/buy-coins', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        if (!(0, stripe_connect_service_1.isStripeConfigured)()) {
            return res.status(503).json({ error: 'Stripe not configured' });
        }
        const { packageId } = req.body;
        const userId = req.user?.uid;
        if (!packageId)
            return res.status(400).json({ error: 'packageId required' });
        const result = await (0, stripe_connect_service_1.createCoinPaymentIntent)(packageId, userId);
        return res.json(result);
    }
    catch (err) {
        console.error('[wallet/buy-coins]', err.message);
        return res.status(500).json({ error: err.message });
    }
});
router.post('/connect/create', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        if (!(0, stripe_connect_service_1.isStripeConfigured)()) {
            return res.status(503).json({ error: 'Stripe not configured' });
        }
        const { email } = req.body;
        if (!email)
            return res.status(400).json({ error: 'email required' });
        const accountId = await (0, stripe_connect_service_1.createConnectAccount)(email);
        return res.json({ stripeAccountId: accountId });
    }
    catch (err) {
        console.error('[wallet/connect/create]', err.message);
        return res.status(500).json({ error: err.message });
    }
});
router.post('/connect/onboarding-link', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { stripeAccountId, returnUrl, refreshUrl } = req.body;
        if (!stripeAccountId)
            return res.status(400).json({ error: 'stripeAccountId required' });
        const url = await (0, stripe_connect_service_1.createConnectOnboardingLink)(stripeAccountId, returnUrl || `${process.env.FRONTEND_URL}/wallet/connect/return`, refreshUrl || `${process.env.FRONTEND_URL}/wallet`);
        return res.json({ url });
    }
    catch (err) {
        console.error('[wallet/connect/onboarding-link]', err.message);
        return res.status(500).json({ error: err.message });
    }
});
router.get('/connect/balance/:accountId', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { accountId } = req.params;
        const balance = await (0, stripe_connect_service_1.getConnectBalance)(accountId);
        return res.json(balance);
    }
    catch (err) {
        console.error('[wallet/connect/balance]', err.message);
        return res.status(500).json({ error: err.message });
    }
});
router.post('/send-gift', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const senderUid = req.user?.uid || req.user?.id;
        const { streamId, recipientUid, amount, giftName } = req.body || {};
        const coins = Math.floor(Number(amount));
        if (!senderUid)
            return res.status(401).json({ error: 'Unauthorized' });
        if (!Number.isFinite(coins) || coins < 1 || coins > 100000) {
            return res.status(400).json({ error: 'Gift amount must be between 1 and 100,000 coins' });
        }
        const db = getFirestore();
        if (!db)
            return res.status(503).json({ error: 'Database unavailable' });
        const grossUsd = Number((coins * 0.01).toFixed(2));
        const creatorUsd = Number((grossUsd * 0.70).toFixed(2));
        const platformUsd = Number((grossUsd - creatorUsd).toFixed(2));
        const creatorCoins = Math.round(coins * 0.70);
        const result = await db.runTransaction(async (tx) => {
            const senderRef = db.collection('users').doc(senderUid);
            const senderSnap = await tx.get(senderRef);
            const senderData = senderSnap.exists ? senderSnap.data() : {};
            const currentBalance = Number(senderData.coins || 0);
            if (currentBalance < coins) {
                const err = new Error('Insufficient coin balance');
                err.statusCode = 402;
                err.code = 'INSUFFICIENT_COINS';
                err.balance = currentBalance;
                err.required = coins;
                throw err;
            }
            let targetUid = recipientUid || '';
            let activeGoalId = null;
            const streamRef = streamId ? db.collection('streams').doc(streamId) : null;
            if (streamRef) {
                const streamSnap = await tx.get(streamRef);
                if (streamSnap.exists) {
                    const s = streamSnap.data();
                    targetUid = targetUid || s.hostId || s.uid || s.userId || '';
                    activeGoalId = s.activeGiftGoal?.id || null;
                }
            }
            if (!targetUid) {
                const err = new Error('Recipient creator not found');
                err.statusCode = 400;
                throw err;
            }
            if (targetUid === senderUid) {
                const err = new Error('You cannot send a gift to your own stream');
                err.statusCode = 400;
                throw err;
            }
            const hostRef = db.collection('users').doc(targetUid);
            const senderName = senderData.displayName || senderData.username || req.user?.email?.split('@')[0] || 'Viewer';
            const giftId = `gift_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            tx.set(senderRef, { coins: firestore_1.FieldValue.increment(-coins), updatedAt: firestore_1.FieldValue.serverTimestamp() }, { merge: true });
            tx.set(hostRef, {
                coins: firestore_1.FieldValue.increment(creatorCoins),
                giftEarnings: firestore_1.FieldValue.increment(creatorUsd),
                monthlyEarnings: firestore_1.FieldValue.increment(creatorUsd),
                totalEarnings: firestore_1.FieldValue.increment(creatorUsd),
                availableEarningsUsd: firestore_1.FieldValue.increment(creatorUsd),
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true });
            if (streamRef) {
                tx.update(streamRef, { totalGifts: firestore_1.FieldValue.increment(coins), updatedAt: firestore_1.FieldValue.serverTimestamp() });
                tx.set(streamRef.collection('gifts').doc(giftId), {
                    uid: senderUid, userName: senderName, recipientUid: targetUid,
                    amount: coins, creatorCoins, creatorUsd, platformUsd,
                    giftName: giftName || (coins >= 100 ? 'Diamond Gift' : 'Coin Gift'),
                    timestamp: firestore_1.FieldValue.serverTimestamp(),
                });
                tx.set(streamRef.collection('messages').doc(`msg_${giftId}`), {
                    type: 'gift', uid: senderUid, userName: senderName, giftAmount: coins,
                    text: `🎁 sent ${coins.toLocaleString()} coins!`, timestamp: firestore_1.FieldValue.serverTimestamp(),
                });
                if (activeGoalId) {
                    tx.set(hostRef.collection('giftGoals').doc(activeGoalId), {
                        currentAmount: firestore_1.FieldValue.increment(coins), updatedAt: firestore_1.FieldValue.serverTimestamp(),
                    }, { merge: true });
                }
            }
            tx.set(db.collection('transactions').doc(`${giftId}_out`), {
                uid: senderUid, counterpartyUid: targetUid, streamId: streamId || null,
                type: 'gift_sent', coins: -coins, amountUsd: -grossUsd, status: 'completed', createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
            tx.set(db.collection('transactions').doc(`${giftId}_in`), {
                uid: targetUid, counterpartyUid: senderUid, streamId: streamId || null,
                type: 'live_gift', coins: creatorCoins, grossCoins: coins, amountUsd: creatorUsd, platformFeeUsd: platformUsd,
                status: 'completed', createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
            return { giftId, newBalance: currentBalance - coins, coins, creatorCoins, creatorUsd, platformUsd };
        });
        return res.json({ success: true, ...result });
    }
    catch (err) {
        if (err.statusCode === 402) {
            return res.status(402).json({ error: err.message, code: 'INSUFFICIENT_COINS', balance: err.balance, required: err.required });
        }
        if (err.statusCode === 400)
            return res.status(400).json({ error: err.message });
        console.error('[wallet/send-gift]', err.message);
        return res.status(500).json({ error: 'Failed to process gift' });
    }
});
router.post('/subscribe-creator', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        if (!(0, stripe_connect_service_1.isStripeConfigured)())
            return res.status(503).json({ error: 'Stripe not configured' });
        const subscriberUid = req.user?.uid || req.user?.id;
        const subscriberEmail = req.user?.email || undefined;
        const { creatorUid, creatorName = 'Creator', streamId = '' } = req.body || {};
        if (!creatorUid)
            return res.status(400).json({ error: 'creatorUid is required' });
        if (creatorUid === subscriberUid)
            return res.status(400).json({ error: 'Cannot subscribe to your own channel' });
        const Stripe = require('stripe');
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });
        const baseUrl = process.env.FRONTEND_URL || 'https://lynkapp.net';
        const returnPath = streamId ? `/live/watch/${streamId}` : `/profile/${creatorUid}`;
        const session = await stripe.checkout.sessions.create({
            mode: 'subscription',
            customer_email: subscriberEmail,
            line_items: [{
                    price_data: {
                        currency: 'usd',
                        unit_amount: 499,
                        recurring: { interval: 'month' },
                        product_data: {
                            name: `${creatorName} — Channel Subscription`,
                            description: 'Monthly supporter badge ⭐ + subscriber-only chat access on LynkApp',
                        },
                    },
                    quantity: 1,
                }],
            metadata: { type: 'creator_subscription', subscriberUid, creatorUid, streamId },
            subscription_data: {
                metadata: { type: 'creator_subscription', subscriberUid, creatorUid },
            },
            success_url: `${baseUrl}${returnPath}?subscribed=1`,
            cancel_url: `${baseUrl}${returnPath}`,
        });
        return res.json({ checkoutUrl: session.url, sessionId: session.id });
    }
    catch (err) {
        console.error('[wallet/subscribe-creator]', err.message);
        return res.status(500).json({ error: err.message || 'Subscription checkout failed' });
    }
});
router.post('/webhook/stripe', async (req, res) => {
    try {
        const signature = req.headers['stripe-signature'];
        if (!signature)
            return res.status(400).json({ error: 'Missing stripe-signature header' });
        const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
        const event = (0, stripe_connect_service_1.verifyStripeWebhook)(rawBody, signature);
        console.log(`[stripe-webhook] Event: ${event.type}`);
        const db = getFirestore();
        if (event.type === 'payment_intent.succeeded') {
            const pi = event.data.object;
            const uid = pi.metadata?.userId;
            const coins = parseInt(pi.metadata?.coins || '0', 10);
            const bonus = parseInt(pi.metadata?.bonus || '0', 10);
            const totalCoins = coins + bonus;
            if (uid && totalCoins > 0 && db) {
                const txRef = db.collection('transactions').doc(`stripe_${pi.id}`);
                const userRef = db.collection('users').doc(uid);
                await db.runTransaction(async (tx) => {
                    const existing = await tx.get(txRef);
                    if (existing.exists)
                        return;
                    tx.set(txRef, {
                        uid,
                        type: 'coin_purchase',
                        provider: 'stripe',
                        paymentIntentId: pi.id,
                        packageId: pi.metadata?.packageId || null,
                        coins,
                        bonus,
                        totalCoins,
                        amountCents: pi.amount,
                        currency: pi.currency,
                        status: 'completed',
                        createdAt: firestore_1.FieldValue.serverTimestamp(),
                    });
                    tx.set(userRef, {
                        coins: firestore_1.FieldValue.increment(totalCoins),
                        updatedAt: firestore_1.FieldValue.serverTimestamp(),
                    }, { merge: true });
                });
                console.log(`[stripe-webhook] Credited ${totalCoins} coins → ${uid} (${pi.id})`);
            }
            if (db && pi.metadata?.type === 'premium_subscription' && pi.metadata?.uid) {
                const days = Math.max(1, Number(pi.metadata.durationDays) || 30);
                const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
                const plan = String(pi.metadata.plan || 'monthly');
                await db.collection('users').doc(String(pi.metadata.uid)).set({
                    isPremium: true,
                    plan: `LynkApp Pro (${plan})`,
                    subscriptionTier: 'pro',
                    subscriptionPlan: plan,
                    subscriptionStatus: 'active',
                    premiumExpiresAt: expiresAt,
                    updatedAt: firestore_1.FieldValue.serverTimestamp(),
                }, { merge: true });
                console.log(`[stripe-webhook] Activated Premium (${plan}) for ${pi.metadata.uid} until ${expiresAt}`);
                if (pi.metadata.email) {
                    email_service_1.default.sendPremiumActivated(String(pi.metadata.email), plan, expiresAt).catch(() => { });
                }
            }
            if (db && pi.metadata?.type === 'ad_campaign' && pi.metadata?.campaignId) {
                const days = Math.max(1, Number(pi.metadata.durationDays) || 7);
                const endsAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
                await db.collection('ad_campaigns').doc(String(pi.metadata.campaignId)).set({
                    status: 'active',
                    paidAt: new Date().toISOString(),
                    stripePaymentId: pi.id,
                    endsAt,
                    updatedAt: firestore_1.FieldValue.serverTimestamp(),
                }, { merge: true });
                console.log(`[stripe-webhook] Activated ad_campaign ${pi.metadata.campaignId} until ${endsAt}`);
            }
            if (db && pi.metadata?.type === 'listing_boost' && pi.metadata?.listingId) {
                const hours = Math.max(1, Number(pi.metadata.durationHours) || 24);
                const boostedUntil = new Date(Date.now() + hours * 3600 * 1000).toISOString();
                await db.collection('marketplace_listings').doc(String(pi.metadata.listingId)).set({
                    boosted: true,
                    boostTier: pi.metadata.tier || 'spotlight',
                    boostedUntil,
                    boostedAt: firestore_1.FieldValue.serverTimestamp(),
                    boostPaymentId: pi.id,
                }, { merge: true });
                console.log(`[stripe-webhook] Boosted listing ${pi.metadata.listingId} until ${boostedUntil}`);
            }
            if (db) {
                const orderSnap = await db.collection('marketplace_orders').where('stripePaymentId', '==', pi.id).limit(5).get();
                if (!orderSnap.empty) {
                    const batch = db.batch();
                    for (const docSnap of orderSnap.docs) {
                        const orderData = docSnap.data() || {};
                        const updates = {
                            status: 'Confirmed',
                            paidAt: new Date().toISOString(),
                            paidAmountCents: pi.amount,
                            paymentCurrency: pi.currency,
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        };
                        if (!orderData.sellerCredited) {
                            const items = Array.isArray(orderData.items) ? orderData.items : [];
                            const sellerTotals = {};
                            for (const it of items) {
                                const sUid = it.sellerId || orderData.sellerId;
                                const lineTotal = Number(it.price || 0) * Number(it.qty || 1);
                                if (sUid && sUid !== 'anonymous' && lineTotal > 0) {
                                    sellerTotals[sUid] = (sellerTotals[sUid] || 0) + lineTotal;
                                }
                                if (typeof it.id === 'string' && it.id.length > 10) {
                                    batch.set(db.collection('marketplace_listings').doc(it.id), {
                                        sold: true,
                                        status: 'sold',
                                        soldTo: orderData.buyerId || null,
                                        soldAt: firestore_1.FieldValue.serverTimestamp(),
                                    }, { merge: true });
                                }
                            }
                            for (const [sUid, grossUsd] of Object.entries(sellerTotals)) {
                                const netUsd = Math.round(grossUsd * 0.90 * 100) / 100;
                                batch.set(db.collection('users').doc(sUid), {
                                    availableEarningsUsd: firestore_1.FieldValue.increment(netUsd),
                                    totalEarnings: firestore_1.FieldValue.increment(netUsd),
                                    marketplaceSalesCount: firestore_1.FieldValue.increment(1),
                                    updatedAt: firestore_1.FieldValue.serverTimestamp(),
                                }, { merge: true });
                            }
                            updates.sellerCredited = true;
                            updates.platformFeePct = 10;
                        }
                        batch.update(docSnap.ref, updates);
                    }
                    await batch.commit();
                    console.log(`[stripe-webhook] Updated ${orderSnap.size} marketplace order(s) → Confirmed (${pi.id})`);
                    for (const docSnap of orderSnap.docs) {
                        const od = docSnap.data() || {};
                        const buyerEmail = od.buyerEmail || od.shippingAddress?.email || od.email || pi.receipt_email || pi.metadata?.email || '';
                        const amt = Number(od.total || od.totalUsd || (Number(pi.amount || 0) / 100) || 0);
                        if (buyerEmail)
                            email_service_1.default.sendOrderConfirmed(String(buyerEmail), docSnap.id, amt).catch(() => { });
                    }
                }
            }
        }
        else if (event.type === 'payment_intent.payment_failed' && db) {
            const pi = event.data.object;
            const orderSnap = await db.collection('marketplace_orders').where('stripePaymentId', '==', pi.id).limit(5).get();
            if (!orderSnap.empty) {
                const batch = db.batch();
                orderSnap.docs.forEach((docSnap) => {
                    batch.update(docSnap.ref, {
                        status: 'PaymentFailed',
                        failureReason: pi.last_payment_error?.message || 'Payment failed',
                        updatedAt: firestore_1.FieldValue.serverTimestamp(),
                    });
                });
                await batch.commit();
            }
        }
        else if (event.type === 'checkout.session.completed' && db) {
            const session = event.data.object;
            if (session.metadata?.type === 'creator_subscription') {
                const { subscriberUid, creatorUid } = session.metadata;
                const subId = String(session.subscription || session.id);
                const grossUsd = Number(((session.amount_total || 499) / 100).toFixed(2));
                const creatorUsd = Number((grossUsd * 0.70).toFixed(2));
                const platformUsd = Number((grossUsd - creatorUsd).toFixed(2));
                if (subscriberUid && creatorUid) {
                    const txRef = db.collection('transactions').doc(`sub_${subId}_init`);
                    await db.runTransaction(async (tx) => {
                        if ((await tx.get(txRef)).exists)
                            return;
                        tx.set(db.collection('users').doc(creatorUid), {
                            subscribers: firestore_1.FieldValue.arrayUnion(subscriberUid),
                            subEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            monthlyEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            totalEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            availableEarningsUsd: firestore_1.FieldValue.increment(creatorUsd),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        }, { merge: true });
                        tx.set(db.collection('subscriptions').doc(subId), {
                            subscriptionId: subId, subscriberUid, creatorUid,
                            amountUsd: grossUsd, creatorUsd, status: 'active',
                            createdAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                        tx.set(txRef, {
                            uid: creatorUid, counterpartyUid: subscriberUid, type: 'subscription',
                            amountUsd: creatorUsd, platformFeeUsd: platformUsd, status: 'completed',
                            createdAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    console.log(`[stripe-webhook] Creator sub active: ${subscriberUid} -> ${creatorUid} ($${creatorUsd})`);
                }
            }
        }
        else if (event.type === 'invoice.paid' && db) {
            const inv = event.data.object;
            if (inv.billing_reason === 'subscription_cycle' && inv.subscription_details?.metadata?.type === 'creator_subscription') {
                const { subscriberUid, creatorUid } = inv.subscription_details.metadata;
                const grossUsd = Number(((inv.amount_paid || 499) / 100).toFixed(2));
                const creatorUsd = Number((grossUsd * 0.70).toFixed(2));
                const txRef = db.collection('transactions').doc(`sub_inv_${inv.id}`);
                if (subscriberUid && creatorUid) {
                    await db.runTransaction(async (tx) => {
                        if ((await tx.get(txRef)).exists)
                            return;
                        tx.set(db.collection('users').doc(creatorUid), {
                            subscribers: firestore_1.FieldValue.arrayUnion(subscriberUid),
                            subEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            monthlyEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            totalEarnings: firestore_1.FieldValue.increment(creatorUsd),
                            availableEarningsUsd: firestore_1.FieldValue.increment(creatorUsd),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        }, { merge: true });
                        tx.set(txRef, {
                            uid: creatorUid, counterpartyUid: subscriberUid, type: 'subscription',
                            amountUsd: creatorUsd, status: 'completed', createdAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                }
            }
        }
        else if (event.type === 'customer.subscription.deleted' && db) {
            const sub = event.data.object;
            const { subscriberUid, creatorUid } = sub.metadata || {};
            if (subscriberUid && creatorUid) {
                await db.collection('users').doc(creatorUid).set({
                    subscribers: firestore_1.FieldValue.arrayRemove(subscriberUid),
                    updatedAt: firestore_1.FieldValue.serverTimestamp(),
                }, { merge: true });
                await db.collection('subscriptions').doc(String(sub.id)).set({
                    status: 'canceled', canceledAt: firestore_1.FieldValue.serverTimestamp(),
                }, { merge: true });
                console.log(`[stripe-webhook] Creator sub canceled: ${subscriberUid} -> ${creatorUid}`);
            }
        }
        else if (event.type === 'charge.refunded' && db) {
            const charge = event.data.object;
            const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
            if (piId) {
                const orderSnap = await db.collection('marketplace_orders').where('stripePaymentId', '==', piId).limit(5).get();
                if (!orderSnap.empty) {
                    const batch = db.batch();
                    orderSnap.docs.forEach((docSnap) => {
                        batch.update(docSnap.ref, {
                            status: 'Refunded',
                            refundedAt: new Date().toISOString(),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    await batch.commit();
                }
            }
        }
        return res.json({ received: true });
    }
    catch (err) {
        console.error('[wallet/webhook/stripe]', err.message);
        return res.status(400).json({ error: `Webhook Error: ${err.message}` });
    }
});
exports.default = router;
//# sourceMappingURL=wallet.js.map