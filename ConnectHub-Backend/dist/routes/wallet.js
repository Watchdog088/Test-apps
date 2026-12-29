"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const stripe_connect_service_1 = require("../services/stripe-connect-service");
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
        const event = (0, stripe_connect_service_1.verifyStripeWebhook)(req.body, signature);
        console.log(`[stripe-webhook] Event: ${event.type}`);
        if (event.type === 'payment_intent.succeeded') {
            const pi = event.data.object;
            const uid = pi.metadata?.userId;
            const coins = parseInt(pi.metadata?.coins || '0', 10);
            const bonus = parseInt(pi.metadata?.bonus || '0', 10);
            console.log(`[stripe-webhook] Coin credit: ${coins + bonus} coins → ${uid}`);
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