"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const admin = __importStar(require("firebase-admin"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = express_1.default.Router();
const PRODUCT_COIN_MAP = {
    lynkapp_coins_100: 100,
    lynkapp_coins_500: 550,
    lynkapp_coins_1000: 1150,
    lynkapp_coins_5000: 6000,
};
router.post('/verify-purchase', auth_middleware_1.authMiddleware, async (req, res) => {
    const uid = req.user?.uid;
    const { platform, productId, purchaseToken, transactionId, packageId } = req.body;
    if (!platform || !productId) {
        return res.status(400).json({ error: 'Missing required fields: platform, productId' });
    }
    if (!PRODUCT_COIN_MAP[productId]) {
        return res.status(400).json({ error: `Unknown productId: ${productId}` });
    }
    const db = admin.firestore();
    const coinsToCredit = PRODUCT_COIN_MAP[productId];
    try {
        const receiptId = purchaseToken || transactionId;
        if (receiptId) {
            const receiptRef = db.collection('iap_receipts').doc(receiptId);
            const receiptSnap = await receiptRef.get();
            if (receiptSnap.exists) {
                console.log(`[Billing] Duplicate receipt ignored: ${receiptId}`);
                return res.json({ success: true, coins: 0, message: 'Already processed' });
            }
        }
        if (platform === 'android') {
            console.log('[Billing] Android purchase — server-side verification pending Google API setup');
            console.log('[Billing] purchaseToken prefix:', purchaseToken?.slice(0, 30));
        }
        else if (platform === 'ios') {
            console.log('[Billing] iOS purchase — server-side verification pending Apple API setup');
            console.log('[Billing] transactionId:', transactionId);
        }
        else {
            return res.status(400).json({ error: `Unknown platform: ${platform}` });
        }
        const userRef = db.collection('users').doc(uid);
        await db.runTransaction(async (tx) => {
            const userSnap = await tx.get(userRef);
            const currentBalance = userSnap.data()?.coinBalance || 0;
            tx.update(userRef, {
                coinBalance: currentBalance + coinsToCredit,
                lastIAPAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        });
        if (receiptId) {
            await db.collection('iap_receipts').doc(receiptId).set({
                uid,
                platform,
                productId,
                coinsGranted: coinsToCredit,
                packageId,
                processedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
        await db.collection('coin_transactions').add({
            uid,
            type: 'iap_purchase',
            platform,
            productId,
            coinsGranted: coinsToCredit,
            packageId,
            receiptId: receiptId || null,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        console.log(`[Billing] ✅ Credited ${coinsToCredit} coins to user ${uid} for ${productId}`);
        return res.json({
            success: true,
            coins: coinsToCredit,
            productId,
            platform,
            message: `${coinsToCredit} coins credited to your account`,
        });
    }
    catch (err) {
        console.error('[Billing] verify-purchase error:', err);
        return res.status(500).json({ error: 'Purchase verification failed', details: err.message });
    }
});
router.get('/products', (_req, res) => {
    const products = Object.entries(PRODUCT_COIN_MAP).map(([productId, coins]) => ({
        productId,
        coins,
    }));
    return res.json({ products });
});
exports.default = router;
//# sourceMappingURL=billing.js.map