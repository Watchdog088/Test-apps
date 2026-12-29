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
            if (db) {
                const orderSnap = await db.collection('marketplace_orders').where('stripePaymentId', '==', pi.id).limit(5).get();
                if (!orderSnap.empty) {
                    const batch = db.batch();
                    orderSnap.docs.forEach((docSnap) => {
                        batch.update(docSnap.ref, {
                            status: 'Confirmed',
                            paidAt: new Date().toISOString(),
                            paidAmountCents: pi.amount,
                            paymentCurrency: pi.currency,
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    await batch.commit();
                    console.log(`[stripe-webhook] Updated ${orderSnap.size} marketplace order(s) → Confirmed (${pi.id})`);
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