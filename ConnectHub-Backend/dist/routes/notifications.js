"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Notifications — Section 7
 * Auto-generated REST route — Firestore is primary; REST is fallback/admin layer
 */
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// GET /notifications
router.get('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, notifications: [], unreadCount: 0 });
});
// PUT /notifications/:id/read
router.put('/:id/read', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Notification marked read' });
});
// PUT /notifications/read-all
router.put('/mark/read-all', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'All notifications marked read' });
});
// DELETE /notifications/:id
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Notification deleted' });
});
// GET /notifications/settings
router.get('/settings/prefs', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, settings: { push: true, email: true, quietHours: false } });
});
// PUT /notifications/settings
router.put('/settings/prefs', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, settings: req.body });
});
exports.default = router;
