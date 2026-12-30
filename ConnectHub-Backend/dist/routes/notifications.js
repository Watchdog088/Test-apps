"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, notifications: [], unreadCount: 0 });
});
router.put('/:id/read', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Notification marked read' });
});
router.put('/mark/read-all', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'All notifications marked read' });
});
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Notification deleted' });
});
router.get('/settings/prefs', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, settings: { push: true, email: true, quietHours: false } });
});
router.put('/settings/prefs', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, settings: req.body });
});
exports.default = router;
//# sourceMappingURL=notifications.js.map