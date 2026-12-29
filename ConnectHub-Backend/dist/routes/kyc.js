"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const router = (0, express_1.Router)();
function getDb() {
    if (!firebase_admin_1.default.apps.length) {
        firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.applicationDefault(),
            projectId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID,
        });
    }
    return firebase_admin_1.default.firestore();
}
async function requireAdmin(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing Authorization header' });
    }
    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decoded = await firebase_admin_1.default.auth().verifyIdToken(idToken);
        if (!decoded.admin) {
            return res.status(403).json({ error: 'Admin privileges required' });
        }
        req.adminUid = decoded.uid;
        next();
    }
    catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}
async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing Authorization header' });
    }
    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decoded = await firebase_admin_1.default.auth().verifyIdToken(idToken);
        req.user = decoded;
        next();
    }
    catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}
router.post('/verify', requireAdmin, async (req, res) => {
    const { uid, note = '' } = req.body;
    if (!uid)
        return res.status(400).json({ error: 'uid is required' });
    try {
        const db = getDb();
        await db.collection('users').doc(uid).set({
            id_verified: true,
            kycVerifiedAt: firebase_admin_1.default.firestore.FieldValue.serverTimestamp(),
            kycVerifiedBy: req.adminUid,
            kycNote: note,
            kycStatus: 'approved',
        }, { merge: true });
        console.log(`[KYC] Admin ${req.adminUid} verified user ${uid}`);
        return res.json({ success: true, uid, id_verified: true });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.post('/revoke', requireAdmin, async (req, res) => {
    const { uid, reason = '' } = req.body;
    if (!uid)
        return res.status(400).json({ error: 'uid is required' });
    try {
        const db = getDb();
        await db.collection('users').doc(uid).set({
            id_verified: false,
            kycRevokedAt: firebase_admin_1.default.firestore.FieldValue.serverTimestamp(),
            kycRevokedBy: req.adminUid,
            kycRevokeReason: reason,
            kycStatus: 'revoked',
        }, { merge: true });
        return res.json({ success: true, uid, id_verified: false });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.get('/status/:uid', requireAdmin, async (req, res) => {
    try {
        const db = getDb();
        const doc = await db.collection('users').doc(req.params.uid).get();
        if (!doc.exists)
            return res.status(404).json({ error: 'User not found' });
        const data = doc.data() || {};
        return res.json({
            uid: req.params.uid,
            id_verified: data.id_verified ?? false,
            kycStatus: data.kycStatus ?? 'none',
            kycVerifiedAt: data.kycVerifiedAt ?? null,
            kycSubmittedAt: data.kycSubmittedAt ?? null,
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.get('/pending', requireAdmin, async (req, res) => {
    try {
        const db = getDb();
        const snap = await db
            .collection('users')
            .where('kycStatus', '==', 'pending')
            .orderBy('kycSubmittedAt', 'desc')
            .limit(50)
            .get();
        const pending = snap.docs.map(d => ({
            uid: d.id,
            displayName: d.data().displayName,
            email: d.data().email,
            kycSubmittedAt: d.data().kycSubmittedAt,
            kycDocType: d.data().kycDocType,
        }));
        return res.json({ count: pending.length, users: pending });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.post('/submit', requireAuth, async (req, res) => {
    const { docType, docUrl } = req.body;
    const uid = req.user.uid;
    if (!docType || !docUrl) {
        return res.status(400).json({ error: 'docType and docUrl are required' });
    }
    const allowedDocTypes = ['passport', 'drivers_license', 'national_id', 'residence_permit'];
    if (!allowedDocTypes.includes(docType)) {
        return res.status(400).json({ error: `docType must be one of: ${allowedDocTypes.join(', ')}` });
    }
    try {
        const db = getDb();
        await db.collection('users').doc(uid).set({
            kycStatus: 'pending',
            kycDocType: docType,
            kycDocUrl: docUrl,
            kycSubmittedAt: firebase_admin_1.default.firestore.FieldValue.serverTimestamp(),
            id_verified: false,
        }, { merge: true });
        await db.collection('kyc_submissions').add({
            uid,
            docType,
            docUrl,
            submittedAt: firebase_admin_1.default.firestore.FieldValue.serverTimestamp(),
            status: 'pending',
        });
        return res.json({
            success: true,
            message: 'KYC submission received. You will be notified once verified.',
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
exports.default = router;
//# sourceMappingURL=kyc.js.map