/**
 * wallet.ts — Sprint 2: Wallet routes
 * Coin purchases, Stripe Connect onboarding, balance queries, transactions.
 * Registered in server.ts as /api/v1/wallet
 */

import { Router, Request, Response } from 'express';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore, FieldValue, Firestore } from 'firebase-admin/firestore';
import path from 'path';
import fs from 'fs';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  isStripeConfigured,
  COIN_PACKAGES,
  createCoinPaymentIntent,
  createConnectAccount,
  createConnectOnboardingLink,
  getConnectBalance,
  verifyStripeWebhook,
} from '../services/stripe-connect-service';

function getFirestore(): Firestore | null {
  try {
    if (!getApps().length) {
      const saPath = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path.join(__dirname, '../../serviceAccountKey.json');
      if (fs.existsSync(saPath)) {
        initializeApp({ credential: cert(require(saPath)) });
      } else {
        initializeApp({ credential: applicationDefault() });
      }
    }
    return getAdminFirestore();
  } catch (err: any) {
    console.warn('[wallet] Firestore init failed:', err?.message);
    return null;
  }
}

const router = Router();

// ── GET /api/v1/wallet/status ─────────────────────────────────────
router.get('/status', (_req: Request, res: Response) => {
  res.json({
    stripeConfigured: isStripeConfigured(),
    testMode: (process.env.STRIPE_SECRET_KEY || '').startsWith('sk_test_'),
  });
});

// ── GET /api/v1/wallet/coin-packages ─────────────────────────────
router.get('/coin-packages', (_req: Request, res: Response) => {
  res.json({ packages: COIN_PACKAGES });
});

// ── POST /api/v1/wallet/buy-coins ─────────────────────────────────
// Creates a Stripe PaymentIntent for the selected coin package.
router.post('/buy-coins', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({ error: 'Stripe not configured' });
    }
    const { packageId } = req.body;
    const userId = (req as any).user?.uid;
    if (!packageId) return res.status(400).json({ error: 'packageId required' });

    const result = await createCoinPaymentIntent(packageId, userId);
    return res.json(result);
  } catch (err: any) {
    console.error('[wallet/buy-coins]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/v1/wallet/connect/create ───────────────────────────
// Creates a Stripe Connect account for a creator wanting payouts.
router.post('/connect/create', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({ error: 'Stripe not configured' });
    }
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'email required' });

    const accountId = await createConnectAccount(email);
    return res.json({ stripeAccountId: accountId });
  } catch (err: any) {
    console.error('[wallet/connect/create]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/v1/wallet/connect/onboarding-link ─────────────────
router.post('/connect/onboarding-link', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { stripeAccountId, returnUrl, refreshUrl } = req.body;
    if (!stripeAccountId) return res.status(400).json({ error: 'stripeAccountId required' });

    const url = await createConnectOnboardingLink(
      stripeAccountId,
      returnUrl || `${process.env.FRONTEND_URL}/wallet/connect/return`,
      refreshUrl || `${process.env.FRONTEND_URL}/wallet`,
    );
    return res.json({ url });
  } catch (err: any) {
    console.error('[wallet/connect/onboarding-link]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/v1/wallet/connect/balance/:accountId ────────────────
router.get('/connect/balance/:accountId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { accountId } = req.params;
    const balance = await getConnectBalance(accountId);
    return res.json(balance);
  } catch (err: any) {
    console.error('[wallet/connect/balance]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/v1/wallet/webhook/stripe ───────────────────────────
// Stripe sends webhook events here (payment_intent.succeeded, etc.)
// Must be publicly accessible — no authMiddleware.
router.post('/webhook/stripe', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['stripe-signature'] as string;
    if (!signature) return res.status(400).json({ error: 'Missing stripe-signature header' });

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const event = verifyStripeWebhook(rawBody, signature);
    console.log(`[stripe-webhook] Event: ${event.type}`);

    const db = getFirestore();

    if (event.type === 'payment_intent.succeeded') {
      const pi    = event.data.object;
      const uid   = pi.metadata?.userId;
      const coins = parseInt(pi.metadata?.coins || '0', 10);
      const bonus = parseInt(pi.metadata?.bonus || '0', 10);
      const totalCoins = coins + bonus;

      if (uid && totalCoins > 0 && db) {
        const txRef = db.collection('transactions').doc(`stripe_${pi.id}`);
        const userRef = db.collection('users').doc(uid);
        await db.runTransaction(async (tx) => {
          const existing = await tx.get(txRef);
          if (existing.exists) return; // idempotent on Stripe webhook retries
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
            createdAt: FieldValue.serverTimestamp(),
          });
          tx.set(
            userRef,
            {
              coins: FieldValue.increment(totalCoins),
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        });
        console.log(`[stripe-webhook] Credited ${totalCoins} coins → ${uid} (${pi.id})`);
      }

      // Also update any matching marketplace_orders document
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
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          await batch.commit();
          console.log(`[stripe-webhook] Updated ${orderSnap.size} marketplace order(s) → Confirmed (${pi.id})`);
        }
      }
    } else if (event.type === 'payment_intent.payment_failed' && db) {
      const pi = event.data.object;
      const orderSnap = await db.collection('marketplace_orders').where('stripePaymentId', '==', pi.id).limit(5).get();
      if (!orderSnap.empty) {
        const batch = db.batch();
        orderSnap.docs.forEach((docSnap) => {
          batch.update(docSnap.ref, {
            status: 'PaymentFailed',
            failureReason: pi.last_payment_error?.message || 'Payment failed',
            updatedAt: FieldValue.serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } else if (event.type === 'charge.refunded' && db) {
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
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          await batch.commit();
        }
      }
    }

    return res.json({ received: true });
  } catch (err: any) {
    console.error('[wallet/webhook/stripe]', err.message);
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }
});

export default router;
