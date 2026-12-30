"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, friends: [], total: 0 });
});
router.post('/request', auth_middleware_1.authMiddleware, (req, res, next) => {
    const { targetUserId } = req.body;
    res.status(201).json({ success: true, message: 'Friend request sent', targetUserId });
});
router.put('/request/:id/accept', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Friend request accepted' });
});
router.put('/request/:id/reject', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Friend request rejected' });
});
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Unfriended', userId: req.params.id });
});
router.get('/suggestions/list', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, suggestions: [] });
});
router.get('/requests/pending', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, requests: [] });
});
exports.default = router;
//# sourceMappingURL=friends.js.map