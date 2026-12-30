"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const aws_sdk_1 = __importDefault(require("aws-sdk"));
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const auth_1 = require("firebase-admin/auth");
const email_service_1 = __importDefault(require("../services/email.service"));
const router = (0, express_1.Router)();
const VALID_STAFF_ROLES = ['super_admin', 'hr', 'marketing', 'support', 'moderator', 'finance'];
const ROLE_LABELS = {
    super_admin: 'Super Admin',
    hr: 'HR / People Ops',
    marketing: 'Marketing',
    support: 'Support',
    moderator: 'Trust & Safety Moderator',
    finance: 'Finance',
};
const MAIL_BUCKET = process.env.MAIL_INBOUND_BUCKET || 'lynkapp-mail-inbound-771844493459';
const ALIASES_KEY = 'config/aliases.json';
const s3Mail = new aws_sdk_1.default.S3({ region: process.env.AWS_REGION || 'us-east-1' });
async function provisionWorkEmailAlias(aliasPrefix, forwardTo) {
    const cleanAlias = aliasPrefix.toLowerCase().replace(/@lynkapp\.net$/i, '').replace(/[^a-z0-9._-]/g, '');
    const cleanForward = String(forwardTo || '').trim().toLowerCase();
    if (!cleanAlias || !cleanForward.includes('@'))
        return { status: 'skipped' };
    const fullWorkEmail = `${cleanAlias}@lynkapp.net`;
    try {
        let config = { defaultForward: '', aliases: {} };
        try {
            const existing = await s3Mail.getObject({ Bucket: MAIL_BUCKET, Key: ALIASES_KEY }).promise();
            if (existing.Body)
                config = JSON.parse(existing.Body.toString('utf8'));
        }
        catch (readErr) {
            if (readErr?.code !== 'NoSuchKey')
                console.warn('[provisionWorkEmailAlias] read warning:', readErr?.message);
        }
        config.aliases = config.aliases || {};
        config.aliases[fullWorkEmail] = cleanForward;
        await s3Mail.putObject({
            Bucket: MAIL_BUCKET,
            Key: ALIASES_KEY,
            Body: JSON.stringify(config, null, 2),
            ContentType: 'application/json',
        }).promise();
        return { status: 'active', detail: 'Provisioned automatically via AWS SES Mail Forwarder' };
    }
    catch (e) {
        console.error('[provisionWorkEmailAlias] S3 error:', e?.message);
        return { status: 'manual_setup_needed', detail: e?.message || 'Could not update AWS SES alias map' };
    }
}
function getFirebase() {
    if (!(0, app_1.getApps)().length) {
        const saPath = process.env.FIREBASE_SERVICE_ACCOUNT ||
            process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
            path_1.default.join(__dirname, '../../serviceAccountKey.json');
        if (fs_1.default.existsSync(saPath))
            (0, app_1.initializeApp)({ credential: (0, app_1.cert)(require(saPath)) });
        else
            (0, app_1.initializeApp)({ credential: (0, app_1.applicationDefault)() });
    }
    return { db: (0, firestore_1.getFirestore)(), auth: (0, auth_1.getAuth)() };
}
async function verifyCaller(req) {
    const hdr = req.headers.authorization || '';
    if (!hdr.startsWith('Bearer '))
        return null;
    try {
        const { db, auth } = getFirebase();
        const decoded = await auth.verifyIdToken(hdr.slice(7));
        const uSnap = await db.collection('users').doc(decoded.uid).get();
        const u = uSnap.exists ? uSnap.data() : {};
        const role = String(u.staffRole || u.role || '').toLowerCase();
        const isSuperAdmin = Boolean(decoded.admin) || u.isAdmin === true || role === 'super_admin' || role === 'admin';
        const isHR = isSuperAdmin || role === 'hr' || u.isHeadOfHR === true;
        return { uid: decoded.uid, email: decoded.email || u.email || '', isSuperAdmin, isHR };
    }
    catch {
        return null;
    }
}
async function applyRoleToUid(uid, staffRole, actorUid) {
    const { db, auth } = getFirebase();
    const isSuper = staffRole === 'super_admin';
    const fsPayload = staffRole
        ? { role: isSuper ? 'admin' : staffRole, staffRole, isAdmin: isSuper, isModerator: staffRole === 'moderator' || isSuper, updatedAt: firestore_1.FieldValue.serverTimestamp() }
        : { role: 'user', staffRole: null, isAdmin: false, isModerator: false, updatedAt: firestore_1.FieldValue.serverTimestamp() };
    const claims = staffRole
        ? { admin: isSuper, role: isSuper ? 'admin' : staffRole, staffRole }
        : { admin: false, role: 'user', staffRole: null };
    await Promise.all([
        db.collection('users').doc(uid).set(fsPayload, { merge: true }),
        auth.setCustomUserClaims(uid, claims).catch(() => { }),
        db.collection('adminLogs').add({
            action: staffRole ? 'staff_role_assigned' : 'staff_role_revoked',
            targetUid: uid, staffRole: staffRole || 'user', actorUid, createdAt: firestore_1.FieldValue.serverTimestamp(),
        }),
    ]);
}
router.post('/invite', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller || !caller.isHR)
        return res.status(403).json({ error: 'HR or Super Admin privileges required' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const staffRole = String(req.body?.staffRole || '').trim().toLowerCase();
    const departmentNote = String(req.body?.note || '').trim().slice(0, 200);
    const jobTitle = String(req.body?.jobTitle || ROLE_LABELS[staffRole] || '').trim().slice(0, 80);
    const hourlyRate = Number(req.body?.hourlyRate || 0);
    const rawWorkAlias = String(req.body?.workAlias || '').trim().toLowerCase().replace(/@lynkapp\.net$/i, '').replace(/[^a-z0-9._-]/g, '');
    const workEmail = rawWorkAlias ? `${rawWorkAlias}@lynkapp.net` : '';
    if (!email || !email.includes('@'))
        return res.status(400).json({ error: 'Valid email is required' });
    if (!VALID_STAFF_ROLES.includes(staffRole)) {
        return res.status(400).json({ error: `Invalid role. Must be one of: ${VALID_STAFF_ROLES.join(', ')}` });
    }
    if (staffRole === 'super_admin' && !caller.isSuperAdmin) {
        return res.status(403).json({ error: 'Only Super Admin can assign Super Admin role' });
    }
    try {
        const { db, auth } = getFirebase();
        const token = crypto_1.default.randomBytes(18).toString('hex');
        const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
        const frontendUrl = (process.env.FRONTEND_URL || 'https://lynkapp.net').replace(/\/$/, '');
        const inviteUrl = `${frontendUrl}/signup?staffInvite=${token}&email=${encodeURIComponent(email)}`;
        const aliasResult = rawWorkAlias
            ? await provisionWorkEmailAlias(rawWorkAlias, email)
            : { status: 'none' };
        let existingUser = null;
        try {
            existingUser = await auth.getUserByEmail(email);
        }
        catch { }
        const ref = await db.collection('staffInvites').add({
            email,
            workEmail,
            workEmailStatus: aliasResult.status,
            name: name || email.split('@')[0],
            jobTitle,
            hourlyRate: Number.isFinite(hourlyRate) ? hourlyRate : 0,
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
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            ...(existingUser ? { acceptedAt: firestore_1.FieldValue.serverTimestamp() } : {}),
        });
        const empDocId = existingUser ? existingUser.uid : ref.id;
        await db.collection('hrEmployees').doc(empDocId).set({
            uid: existingUser ? existingUser.uid : null,
            inviteId: ref.id,
            name: name || email.split('@')[0],
            email,
            workEmail,
            workEmailStatus: aliasResult.status,
            staffRole,
            jobTitle,
            department: departmentNote || ROLE_LABELS[staffRole],
            hourlyRate: Number.isFinite(hourlyRate) ? hourlyRate : 0,
            status: existingUser ? 'active' : 'onboarding',
            startDate: new Date().toISOString().slice(0, 10),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        if (existingUser) {
            await applyRoleToUid(existingUser.uid, staffRole, caller.uid);
            if (workEmail) {
                await db.collection('users').doc(existingUser.uid).set({ workEmail, jobTitle }, { merge: true });
            }
        }
        else {
            await db.collection('adminLogs').add({
                action: 'staff_invite_sent', targetEmail: email, workEmail, staffRole, actorUid: caller.uid, createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        const emailSent = await email_service_1.default.sendStaffInvite(email, name || email.split('@')[0], ROLE_LABELS[staffRole], existingUser ? `${frontendUrl}/login` : inviteUrl, caller.email || 'LynkApp Head of HR', workEmail || undefined);
        return res.json({
            success: true,
            inviteId: ref.id,
            status: existingUser ? 'accepted' : 'pending',
            autoActivated: Boolean(existingUser),
            emailSent,
            workEmail,
            workEmailStatus: aliasResult.status,
            inviteUrl,
        });
    }
    catch (err) {
        console.error('[admin-team/invite]', err);
        return res.status(500).json({ error: err?.message || 'Failed to send invite' });
    }
});
router.post('/accept-invite', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller)
        return res.status(401).json({ error: 'Authentication required' });
    const token = String(req.body?.token || '').trim();
    if (!token)
        return res.status(400).json({ error: 'Invite token required' });
    try {
        const { db } = getFirebase();
        const snap = await db.collection('staffInvites').where('token', '==', token).limit(1).get();
        if (snap.empty)
            return res.status(404).json({ error: 'Invite not found or invalid' });
        const docSnap = snap.docs[0];
        const inv = docSnap.data();
        if (inv.status === 'revoked')
            return res.status(410).json({ error: 'This invite was revoked' });
        if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now())
            return res.status(410).json({ error: 'This invite has expired' });
        if (inv.email && caller.email && inv.email.toLowerCase() !== caller.email.toLowerCase()) {
            return res.status(403).json({ error: `This invite is reserved for ${inv.email}` });
        }
        await applyRoleToUid(caller.uid, inv.staffRole, inv.invitedByUid || 'invite');
        if (inv.workEmail || inv.jobTitle) {
            await db.collection('users').doc(caller.uid).set({
                ...(inv.workEmail ? { workEmail: inv.workEmail } : {}),
                ...(inv.jobTitle ? { jobTitle: inv.jobTitle } : {}),
            }, { merge: true });
        }
        await db.collection('hrEmployees').doc(caller.uid).set({
            uid: caller.uid,
            inviteId: docSnap.id,
            name: inv.name || caller.email.split('@')[0],
            email: inv.email || caller.email,
            workEmail: inv.workEmail || '',
            workEmailStatus: inv.workEmailStatus || 'none',
            staffRole: inv.staffRole,
            jobTitle: inv.jobTitle || inv.roleLabel || inv.staffRole,
            department: inv.departmentNote || inv.roleLabel || inv.staffRole,
            hourlyRate: Number(inv.hourlyRate || 0),
            status: 'active',
            startDate: new Date().toISOString().slice(0, 10),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        if (docSnap.id !== caller.uid) {
            await db.collection('hrEmployees').doc(docSnap.id).delete().catch(() => { });
        }
        await docSnap.ref.update({ status: 'accepted', acceptedUid: caller.uid, acceptedAt: firestore_1.FieldValue.serverTimestamp() });
        return res.json({ success: true, staffRole: inv.staffRole, roleLabel: inv.roleLabel || inv.staffRole, workEmail: inv.workEmail || '' });
    }
    catch (err) {
        console.error('[admin-team/accept-invite]', err);
        return res.status(500).json({ error: err?.message || 'Failed to accept invite' });
    }
});
router.post('/provision-email', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller || !caller.isHR)
        return res.status(403).json({ error: 'HR or Super Admin privileges required' });
    const empId = String(req.body?.empId || '').trim();
    const forwardTo = String(req.body?.forwardTo || '').trim().toLowerCase();
    const rawAlias = String(req.body?.workAlias || '').trim().toLowerCase().replace(/@lynkapp\.net$/i, '').replace(/[^a-z0-9._-]/g, '');
    if (!rawAlias || !forwardTo.includes('@'))
        return res.status(400).json({ error: 'Valid @lynkapp.net alias and forwarding email required' });
    try {
        const { db } = getFirebase();
        const workEmail = `${rawAlias}@lynkapp.net`;
        const aliasResult = await provisionWorkEmailAlias(rawAlias, forwardTo);
        if (empId) {
            await db.collection('hrEmployees').doc(empId).set({
                workEmail,
                email: forwardTo,
                workEmailStatus: aliasResult.status,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true });
            const uRef = db.collection('users').doc(empId);
            const uSnap = await uRef.get();
            if (uSnap.exists)
                await uRef.set({ workEmail }, { merge: true });
        }
        return res.json({ success: true, workEmail, workEmailStatus: aliasResult.status, detail: aliasResult.detail || '' });
    }
    catch (err) {
        console.error('[admin-team/provision-email]', err);
        return res.status(500).json({ error: err?.message || 'Failed to provision work email' });
    }
});
router.post('/update-role', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller || !caller.isSuperAdmin)
        return res.status(403).json({ error: 'Super Admin privileges required' });
    const targetUid = String(req.body?.uid || '').trim();
    const rawRole = req.body?.staffRole ? String(req.body.staffRole).trim().toLowerCase() : null;
    if (!targetUid)
        return res.status(400).json({ error: 'uid is required' });
    if (targetUid === caller.uid && rawRole !== 'super_admin')
        return res.status(400).json({ error: 'Cannot demote your own Super Admin account' });
    if (rawRole && rawRole !== 'user' && !VALID_STAFF_ROLES.includes(rawRole))
        return res.status(400).json({ error: 'Invalid staffRole' });
    try {
        const nextRole = !rawRole || rawRole === 'user' ? null : rawRole;
        await applyRoleToUid(targetUid, nextRole, caller.uid);
        return res.json({ success: true, uid: targetUid, staffRole: nextRole || 'user' });
    }
    catch (err) {
        console.error('[admin-team/update-role]', err);
        return res.status(500).json({ error: err?.message || 'Failed to update role' });
    }
});
exports.default = router;
//# sourceMappingURL=admin-team.js.map