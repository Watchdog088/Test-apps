/**
 * admin-team.ts — Staff Onboarding & Role-Based Team Access API
 * Mounted at /api/v1/admin-team
 */

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import emailService from '../services/email.service';

const router = Router();
const VALID_STAFF_ROLES = ['super_admin', 'marketing', 'support', 'moderator', 'finance'] as const;
const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  marketing: 'Marketing',
  support: 'Support',
  moderator: 'Trust & Safety Moderator',
  finance: 'Finance',
};

function getFirebase() {
  if (!getApps().length) {
    const saPath =
      process.env.FIREBASE_SERVICE_ACCOUNT ||
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
      path.join(__dirname, '../../serviceAccountKey.json');
    if (fs.existsSync(saPath)) initializeApp({ credential: cert(require(saPath)) });
    else initializeApp({ credential: applicationDefault() });
  }
  return { db: getAdminFirestore(), auth: getAuth() };
}

async function verifyCaller(req: Request): Promise<{ uid: string; email: string; isSuperAdmin: boolean } | null> {
  const hdr = req.headers.authorization || '';
  if (!hdr.startsWith('Bearer ')) return null;
  try {
    const { db, auth } = getFirebase();
    const decoded = await auth.verifyIdToken(hdr.slice(7));
    const uSnap = await db.collection('users').doc(decoded.uid).get();
    const u = uSnap.exists ? (uSnap.data() as any) : {};
    const role = String(u.staffRole || u.role || '').toLowerCase();
    const isSuperAdmin = Boolean(decoded.admin) || u.isAdmin === true || role === 'super_admin' || role === 'admin';
    return { uid: decoded.uid, email: decoded.email || u.email || '', isSuperAdmin };
  } catch { return null; }
}

async function applyRoleToUid(uid: string, staffRole: string | null, actorUid: string) {
  const { db, auth } = getFirebase();
  const isSuper = staffRole === 'super_admin';
  const fsPayload = staffRole
    ? { role: isSuper ? 'admin' : staffRole, staffRole, isAdmin: isSuper, isModerator: staffRole === 'moderator' || isSuper, updatedAt: FieldValue.serverTimestamp() }
    : { role: 'user', staffRole: null, isAdmin: false, isModerator: false, updatedAt: FieldValue.serverTimestamp() };
  const claims = staffRole
    ? { admin: isSuper, role: isSuper ? 'admin' : staffRole, staffRole }
    : { admin: false, role: 'user', staffRole: null };

  await Promise.all([
    db.collection('users').doc(uid).set(fsPayload, { merge: true }),
    auth.setCustomUserClaims(uid, claims).catch(() => {}),
    db.collection('adminLogs').add({
      action: staffRole ? 'staff_role_assigned' : 'staff_role_revoked',
      targetUid: uid, staffRole: staffRole || 'user', actorUid, createdAt: FieldValue.serverTimestamp(),
    }),
  ]);
}

// POST /api/v1/admin-team/invite
router.post('/invite', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req);
  if (!caller || !caller.isSuperAdmin) return res.status(403).json({ error: 'Super Admin privileges required' });

  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim();
  const staffRole = String(req.body?.staffRole || '').trim().toLowerCase();
  const departmentNote = String(req.body?.note || '').trim().slice(0, 200);

  if (!email || !email.includes('@')) return res.status(400).json({ error: 'Valid email is required' });
  if (!VALID_STAFF_ROLES.includes(staffRole as any)) {
    return res.status(400).json({ error: `Invalid role. Must be one of: ${VALID_STAFF_ROLES.join(', ')}` });
  }

  try {
    const { db, auth } = getFirebase();
    const token = crypto.randomBytes(18).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    const frontendUrl = (process.env.FRONTEND_URL || 'https://lynkapp.net').replace(/\/$/, '');
    const inviteUrl = `${frontendUrl}/signup?staffInvite=${token}&email=${encodeURIComponent(email)}`;

    let existingUser: any = null;
    try { existingUser = await auth.getUserByEmail(email); } catch {}

    const ref = await db.collection('staffInvites').add({
      email,
      name: name || email.split('@')[0],
      staffRole,
      roleLabel: ROLE_LABELS[staffRole],
      departmentNote,
      token,
      inviteUrl,
      status: existingUser ? 'accepted' : 'pending',
      invitedByUid: caller.uid,
      invitedByEmail: caller.email,
      acceptedUid: existingUser ? existingUser.uid : null,
      expiresAt,
      createdAt: FieldValue.serverTimestamp(),
      ...(existingUser ? { acceptedAt: FieldValue.serverTimestamp() } : {}),
    });

    if (existingUser) {
      await applyRoleToUid(existingUser.uid, staffRole, caller.uid);
    } else {
      await db.collection('adminLogs').add({
        action: 'staff_invite_sent', targetEmail: email, staffRole, actorUid: caller.uid, createdAt: FieldValue.serverTimestamp(),
      });
    }

    const emailSent = await emailService.sendStaffInvite(
      email,
      name || email.split('@')[0],
      ROLE_LABELS[staffRole],
      existingUser ? `${frontendUrl}/login` : inviteUrl,
      caller.email || 'LynkApp CEO'
    );

    return res.json({ success: true, inviteId: ref.id, status: existingUser ? 'accepted' : 'pending', autoActivated: Boolean(existingUser), emailSent, inviteUrl });
  } catch (err: any) {
    console.error('[admin-team/invite]', err);
    return res.status(500).json({ error: err?.message || 'Failed to send invite' });
  }
});

// POST /api/v1/admin-team/accept-invite
router.post('/accept-invite', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req);
  if (!caller) return res.status(401).json({ error: 'Authentication required' });
  const token = String(req.body?.token || '').trim();
  if (!token) return res.status(400).json({ error: 'Invite token required' });

  try {
    const { db } = getFirebase();
    const snap = await db.collection('staffInvites').where('token', '==', token).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Invite not found or invalid' });
    const docSnap = snap.docs[0];
    const inv = docSnap.data() as any;
    if (inv.status === 'revoked') return res.status(410).json({ error: 'This invite was revoked' });
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) return res.status(410).json({ error: 'This invite has expired' });
    if (inv.email && caller.email && inv.email.toLowerCase() !== caller.email.toLowerCase()) {
      return res.status(403).json({ error: `This invite is reserved for ${inv.email}` });
    }
    await applyRoleToUid(caller.uid, inv.staffRole, inv.invitedByUid || 'invite');
    await docSnap.ref.update({ status: 'accepted', acceptedUid: caller.uid, acceptedAt: FieldValue.serverTimestamp() });
    return res.json({ success: true, staffRole: inv.staffRole, roleLabel: inv.roleLabel || inv.staffRole });
  } catch (err: any) {
    console.error('[admin-team/accept-invite]', err);
    return res.status(500).json({ error: err?.message || 'Failed to accept invite' });
  }
});

// POST /api/v1/admin-team/update-role
router.post('/update-role', async (req: Request, res: Response) => {
  const caller = await verifyCaller(req);
  if (!caller || !caller.isSuperAdmin) return res.status(403).json({ error: 'Super Admin privileges required' });
  const targetUid = String(req.body?.uid || '').trim();
  const rawRole = req.body?.staffRole ? String(req.body.staffRole).trim().toLowerCase() : null;
  if (!targetUid) return res.status(400).json({ error: 'uid is required' });
  if (targetUid === caller.uid && rawRole !== 'super_admin') return res.status(400).json({ error: 'Cannot demote your own Super Admin account' });
  if (rawRole && rawRole !== 'user' && !VALID_STAFF_ROLES.includes(rawRole as any)) return res.status(400).json({ error: 'Invalid staffRole' });

  try {
    const nextRole = !rawRole || rawRole === 'user' ? null : rawRole;
    await applyRoleToUid(targetUid, nextRole, caller.uid);
    return res.json({ success: true, uid: targetUid, staffRole: nextRole || 'user' });
  } catch (err: any) {
    console.error('[admin-team/update-role]', err);
    return res.status(500).json({ error: err?.message || 'Failed to update role' });
  }
});

export default router;
