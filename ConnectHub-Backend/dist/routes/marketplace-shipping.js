"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * marketplace-shipping.ts — Mounted at /api/v1/marketplace/shipping
 * POST /rates — Live Shippo carrier rates (if SHIPPO_API_KEY set) or server-side USPS/UPS zone/weight table
 * POST /label — Seller-authenticated shipping label & packing slip generator + auto-marks order Shipped
 */
const express_1 = require("express");
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const router = (0, express_1.Router)();
function getDb() {
    try {
        if (!(0, app_1.getApps)().length) {
            const saPath = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path_1.default.join(__dirname, '../../serviceAccountKey.json');
            if (fs_1.default.existsSync(saPath))
                (0, app_1.initializeApp)({ credential: (0, app_1.cert)(require(saPath)) });
            else
                (0, app_1.initializeApp)({ credential: (0, app_1.applicationDefault)() });
        }
        return (0, firestore_1.getFirestore)();
    }
    catch {
        return null;
    }
}
const ZIP_ZONE = {
    '0': 'Northeast', '1': 'Northeast', '2': 'Southeast', '3': 'Southeast',
    '4': 'Midwest', '5': 'Midwest', '6': 'South', '7': 'South', '8': 'West', '9': 'West',
};
const ZONE_BASE = {
    Same: { standard: 4.99, priority: 8.49, express: 14.99 },
    Northeast: { standard: 6.99, priority: 10.99, express: 19.99 },
    Southeast: { standard: 7.49, priority: 11.49, express: 21.49 },
    Midwest: { standard: 7.99, priority: 11.99, express: 22.99 },
    South: { standard: 7.49, priority: 11.49, express: 21.99 },
    West: { standard: 9.49, priority: 13.99, express: 24.99 },
    default: { standard: 7.99, priority: 12.49, express: 22.99 },
};
router.post('/rates', async (req, res) => {
    try {
        const { fromZip = '20001', toZip = '', weightLbs = 1.5, priceUSD = 0 } = req.body || {};
        const weight = Math.max(0.25, Math.min(70, Number(weightLbs) || 1.5));
        const orderTotal = Number(priceUSD) || 0;
        const shippoKey = process.env.SHIPPO_API_KEY;
        if (shippoKey && toZip && String(toZip).length >= 5) {
            try {
                const sRes = await fetch('https://api.goshippo.com/shipments/', {
                    method: 'POST',
                    headers: { Authorization: `ShippoToken ${shippoKey}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        address_from: { name: 'LynkApp Seller', street1: '100 Main St', city: 'Washington', state: 'DC', zip: String(fromZip).slice(0, 5), country: 'US' },
                        address_to: { name: 'LynkApp Buyer', street1: '100 Main St', city: 'Dest', state: 'US', zip: String(toZip).slice(0, 5), country: 'US' },
                        parcels: [{ length: '10', width: '8', height: '4', distance_unit: 'in', weight: String(weight), mass_unit: 'lb' }],
                        async: false,
                    }),
                });
                if (sRes.ok) {
                    const sData = await sRes.json();
                    const liveRates = (sData.rates || [])
                        .filter((r) => Number(r.amount) > 0)
                        .sort((a, b) => Number(a.amount) - Number(b.amount))
                        .slice(0, 3)
                        .map((r) => ({
                        carrier: r.provider,
                        service: r.servicelevel?.name || 'Standard',
                        label: `${r.provider} ${r.servicelevel?.name || ''} (${r.estimated_days || '3-5'}d)`.trim(),
                        price: `$${Number(r.amount).toFixed(2)}`,
                        value: Number(Number(r.amount).toFixed(2)),
                        days: String(r.estimated_days || '3-5'),
                        rateId: r.object_id,
                    }));
                    if (liveRates.length) {
                        liveRates.push({ carrier: 'Local', service: 'Local Pickup', label: 'Local Pickup', price: 'FREE', value: 0, days: 'Today' });
                        return res.json({ success: true, source: 'shippo', rates: liveRates });
                    }
                }
            }
            catch (e) {
                console.warn('[shipping/rates] Shippo fallback:', e?.message);
            }
        }
        const fromR = ZIP_ZONE[String(fromZip).charAt(0)] || 'default';
        const toR = ZIP_ZONE[String(toZip).charAt(0)] || 'default';
        const zone = fromR === toR ? 'Same' : toR;
        const base = ZONE_BASE[zone] || ZONE_BASE.default;
        const extraLb = Math.max(0, weight - 2) * 0.65;
        const stdVal = orderTotal >= 200 ? 0 : +(base.standard + extraLb).toFixed(2);
        const priVal = +(base.priority + extraLb).toFixed(2);
        const expVal = +(base.express + extraLb * 1.25).toFixed(2);
        const rates = [
            { carrier: 'USPS', service: 'Ground Advantage', label: stdVal === 0 ? 'USPS Ground Advantage (Free $200+)' : 'USPS Ground Advantage (3-5 days)', price: stdVal === 0 ? 'FREE' : `$${stdVal.toFixed(2)}`, value: stdVal, days: '3-5' },
            { carrier: 'USPS', service: 'Priority Mail', label: 'USPS Priority Mail (2-3 days)', price: `$${priVal.toFixed(2)}`, value: priVal, days: '2-3' },
            { carrier: 'UPS', service: '2nd Day Air', label: 'UPS 2nd Day Air (1-2 days)', price: `$${expVal.toFixed(2)}`, value: expVal, days: '1-2' },
            { carrier: 'Local', service: 'Local Pickup', label: 'Local Pickup', price: 'FREE', value: 0, days: 'Today' },
        ];
        return res.json({ success: true, source: 'zone-table', zone, rates });
    }
    catch (err) {
        console.error('[shipping/rates]', err?.message);
        return res.status(500).json({ error: 'Failed to calculate shipping rates' });
    }
});
router.post('/label', async (req, res) => {
    try {
        const sellerUid = req.user?.uid || req.user?.id || '';
        if (!sellerUid)
            return res.status(401).json({ error: 'Authentication required' });
        const { orderId, carrier = 'USPS', customTrackingCode = '' } = req.body || {};
        if (!orderId)
            return res.status(400).json({ error: 'orderId is required' });
        const db = getDb();
        if (!db)
            return res.status(503).json({ error: 'Firestore unavailable' });
        const orderRef = db.collection('marketplace_orders').doc(String(orderId));
        const snap = await orderRef.get();
        if (!snap.exists)
            return res.status(404).json({ error: 'Order not found' });
        const order = snap.data() || {};
        const isSeller = order.sellerId === sellerUid || (Array.isArray(order.sellerIds) && order.sellerIds.includes(sellerUid));
        const isAdmin = req.user?.role === 'admin';
        if (!isSeller && !isAdmin)
            return res.status(403).json({ error: 'Only the order seller can generate a shipping label' });
        const cleanCarrier = ['USPS', 'UPS', 'FedEx', 'DHL'].includes(carrier) ? carrier : 'USPS';
        const randDigits = String(Math.floor(100000000000 + Math.random() * 900000000000));
        const trackingCode = String(customTrackingCode || '').trim() || (cleanCarrier === 'UPS' ? `1ZLYNK${randDigits.slice(0, 10)}` :
            cleanCarrier === 'FedEx' ? randDigits :
                `TRK-LYNK-${randDigits.slice(0, 8)}`);
        const addr = order.shippingAddress || {};
        const buyerLine = addr.name || order.buyerName || 'LynkApp Buyer';
        const streetLine = addr.street || '';
        const cityStateZip = [addr.city, addr.state, addr.zip].filter(Boolean).join(', ') || order.shippingTo || 'See Order Details';
        const items = Array.isArray(order.items) ? order.items : [];
        const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
        const labelHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>LynkApp Label ${esc(orderId)}</title><style>body{font-family:system-ui,sans-serif;background:#fff;color:#111;margin:0;padding:24px}.box{max-width:420px;margin:0 auto;border:3px solid #111;padding:18px}.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:14px}.badge{font-size:22px;font-weight:900}.sec{margin-bottom:14px;padding-bottom:12px;border-bottom:1px dashed #666}.lbl{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#555;font-weight:700;margin-bottom:4px}.addr{font-size:15px;font-weight:700;line-height:1.4}.trk{text-align:center;padding:12px;background:#f5f5f5;border:2px solid #111;font-family:monospace;font-size:16px;font-weight:900}@media print{.no-print{display:none}}</style></head><body><div class="box"><div class="hdr"><div class="badge">${esc(cleanCarrier)}</div><div style="text-align:right;font-size:11px;font-weight:700">LYNKAPP MARKETPLACE<br/>ORDER #${esc(String(orderId).slice(-10))}</div></div><div class="sec"><div class="lbl">Ship To</div><div class="addr">${esc(buyerLine)}<br/>${esc(streetLine)}<br/>${esc(cityStateZip)}</div></div><div class="sec"><div class="lbl">Tracking Reference</div><div class="trk">${esc(trackingCode)}</div><div style="text-align:center;margin-top:8px"><img src="https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(trackingCode)}" alt="QR"/></div></div><div style="font-size:12px"><div class="lbl">Packing Slip</div>${items.map((it) => `<div>• ${esc(it.title)} ×${esc(it.qty || 1)} ($${Number(it.price || 0).toFixed(2)})</div>`).join('')}</div></div><div class="no-print" style="text-align:center;margin-top:18px"><button onclick="window.print()" style="padding:10px 24px;font-size:14px;font-weight:700;cursor:pointer">🖨️ Print Shipping Label</button></div></body></html>`;
        await orderRef.update({
            status: 'Shipped',
            carrier: cleanCarrier,
            trackingCode,
            shippedAt: new Date().toISOString(),
            labelGeneratedAt: firestore_1.FieldValue.serverTimestamp(),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        return res.json({ success: true, orderId, carrier: cleanCarrier, trackingCode, labelHtml });
    }
    catch (err) {
        console.error('[shipping/label]', err?.message);
        return res.status(500).json({ error: 'Failed to generate shipping label' });
    }
});
exports.default = router;
