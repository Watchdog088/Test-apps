"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Friends — Section 9
 * Auto-generated REST route — Firestore is primary; REST is fallback/admin layer
 */
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// GET /friends — list my friends
router.get('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, friends: [], total: 0 });
});
// POST /friends/request — send friend request
router.post('/request', auth_middleware_1.authMiddleware, (req, res, next) => {
    const { targetUserId } = req.body;
    res.status(201).json({ success: true, message: 'Friend request sent', targetUserId });
});
// PUT /friends/request/:id/accept
router.put('/request/:id/accept', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Friend request accepted' });
});
// PUT /friends/request/:id/reject
router.put('/request/:id/reject', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Friend request rejected' });
});
// DELETE /friends/:id — unfriend
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Unfriended', userId: req.params.id });
});
// GET /friends/suggestions
router.get('/suggestions/list', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, suggestions: [] });
});
// GET /friends/requests/pending
router.get('/requests/pending', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, requests: [] });
});
exports.default = router;
