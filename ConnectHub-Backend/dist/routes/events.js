"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Events — Section 11
 * Auto-generated REST route — Firestore is primary; REST is fallback/admin layer
 */
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// GET /events
router.get('/', (req, res, next) => {
    try {
        res.json({ success: true, events: [], total: 0 });
    }
    catch (e) {
        next(e);
    }
});
// GET /events/:id
router.get('/:id', (req, res, next) => {
    try {
        res.json({ success: true, event: { id: req.params.id } });
    }
    catch (e) {
        next(e);
    }
});
// POST /events
router.post('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.status(201).json({ success: true, event: { id: `event_${Date.now()}`, ...req.body, createdAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
// PUT /events/:id
router.put('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, event: { id: req.params.id, ...req.body, updatedAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
// DELETE /events/:id
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, message: 'event deleted', id: req.params.id });
    }
    catch (e) {
        next(e);
    }
});
// POST /events/:id/rsvp
router.post('/:id/rsvp', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'RSVP recorded', status: req.body.status || 'going' });
});
// GET /events/:id/attendees
router.get('/:id/attendees', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, attendees: [] });
});
// GET /events/nearby
router.get('/nearby/list', (req, res, next) => {
    res.json({ success: true, events: [] });
});
exports.default = router;
