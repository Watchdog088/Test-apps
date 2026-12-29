"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.get('/', (req, res, next) => {
    try {
        res.json({ success: true, events: [], total: 0 });
    }
    catch (e) {
        next(e);
    }
});
router.get('/:id', (req, res, next) => {
    try {
        res.json({ success: true, event: { id: req.params.id } });
    }
    catch (e) {
        next(e);
    }
});
router.post('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.status(201).json({ success: true, event: { id: `event_${Date.now()}`, ...req.body, createdAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
router.put('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, event: { id: req.params.id, ...req.body, updatedAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, message: 'event deleted', id: req.params.id });
    }
    catch (e) {
        next(e);
    }
});
router.post('/:id/rsvp', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'RSVP recorded', status: req.body.status || 'going' });
});
router.get('/:id/attendees', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, attendees: [] });
});
router.get('/nearby/list', (req, res, next) => {
    res.json({ success: true, events: [] });
});
exports.default = router;
//# sourceMappingURL=events.js.map