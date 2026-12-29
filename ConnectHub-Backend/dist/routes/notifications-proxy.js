"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const https_1 = __importDefault(require("https"));
const router = (0, express_1.Router)();
const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID || '';
const ONESIGNAL_API_KEY = process.env.ONESIGNAL_API_KEY || '';
function callOneSignal(payload) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({ app_id: ONESIGNAL_APP_ID, ...payload });
        const options = {
            hostname: 'onesignal.com',
            path: '/api/v1/notifications',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Basic ${ONESIGNAL_API_KEY}`,
                'Content-Length': Buffer.byteLength(body),
            },
        };
        const req = https_1.default.request(options, res => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode || 200, body: JSON.parse(data) });
                }
                catch {
                    resolve({ status: res.statusCode || 200, body: data });
                }
            });
        });
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}
function checkConfig(res) {
    if (!ONESIGNAL_APP_ID || !ONESIGNAL_API_KEY) {
        res.json({ skipped: true, reason: 'OneSignal not configured on this server' });
        return false;
    }
    return true;
}
router.post('/send', async (req, res, next) => {
    if (!checkConfig(res))
        return;
    try {
        const { headings, contents, filters, include_player_ids, data = {} } = req.body;
        if (!headings || !contents) {
            return res.status(400).json({ error: 'headings and contents are required' });
        }
        const payload = { headings, contents, data };
        if (include_player_ids?.length)
            payload.include_player_ids = include_player_ids;
        else if (filters?.length)
            payload.filters = filters;
        else
            payload.included_segments = ['All'];
        const result = await callOneSignal(payload);
        return res.status(result.status).json(result.body);
    }
    catch (err) {
        next(err);
    }
});
router.post('/marketplace', async (req, res, next) => {
    if (!checkConfig(res))
        return;
    try {
        const { event, toUserIds = [], payload = {} } = req.body;
        if (!event)
            return res.status(400).json({ error: 'event is required' });
        let headings = { en: 'ConnectHub Marketplace' };
        let contents = { en: '' };
        let data = { event, ...payload };
        switch (event) {
            case 'new_offer':
                headings = { en: '💰 New Offer Received' };
                contents = { en: `${payload.buyerName || 'A buyer'} offered $${payload.amount} for "${payload.itemTitle || 'your item'}"` };
                break;
            case 'order_shipped':
                headings = { en: '📦 Your Order Has Shipped!' };
                contents = { en: `Order #${payload.orderId} is on the way. Tracking: ${payload.trackingCode}` };
                break;
            case 'new_message':
                headings = { en: `💬 New message from ${payload.fromName || 'a buyer'}` };
                contents = { en: payload.preview || 'You have a new marketplace message' };
                break;
            case 'order_confirmed':
                headings = { en: '✅ Payment Confirmed' };
                contents = { en: `Order #${payload.orderId} payment was successful. Get it packed!` };
                break;
            case 'dispute_update':
                headings = { en: '⚠️ Dispute Update' };
                contents = { en: `Your dispute for Order #${payload.orderId} has been ${payload.status}` };
                break;
            default:
                headings = { en: 'ConnectHub Marketplace' };
                contents = { en: payload.message || 'You have a marketplace notification' };
        }
        const notifPayload = { headings, contents, data };
        if (toUserIds.length) {
            notifPayload.include_external_user_ids = toUserIds;
        }
        else {
            notifPayload.included_segments = ['All'];
        }
        const result = await callOneSignal(notifPayload);
        return res.status(result.status).json(result.body);
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
//# sourceMappingURL=notifications-proxy.js.map