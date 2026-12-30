"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Groups — Section 10
 * Auto-generated REST route — Firestore is primary; REST is fallback/admin layer
 */
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// GET /groups
router.get('/', (req, res, next) => {
    try {
        res.json({ success: true, groups: [], total: 0 });
    }
    catch (e) {
        next(e);
    }
});
// GET /groups/:id
router.get('/:id', (req, res, next) => {
    try {
        res.json({ success: true, group: { id: req.params.id } });
    }
    catch (e) {
        next(e);
    }
});
// POST /groups
router.post('/', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.status(201).json({ success: true, group: { id: `group_${Date.now()}`, ...req.body, createdAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
// PUT /groups/:id
router.put('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, group: { id: req.params.id, ...req.body, updatedAt: new Date().toISOString() } });
    }
    catch (e) {
        next(e);
    }
});
// DELETE /groups/:id
router.delete('/:id', auth_middleware_1.authMiddleware, (req, res, next) => {
    try {
        res.json({ success: true, message: 'group deleted', id: req.params.id });
    }
    catch (e) {
        next(e);
    }
});
// POST /groups/:id/join
router.post('/:id/join', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Joined group', groupId: req.params.id });
});
// POST /groups/:id/leave
router.post('/:id/leave', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, message: 'Left group', groupId: req.params.id });
});
// GET /groups/:id/members
router.get('/:id/members', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, members: [] });
});
// GET /groups/:id/posts
router.get('/:id/posts', auth_middleware_1.authMiddleware, (req, res, next) => {
    res.json({ success: true, posts: [] });
});
exports.default = router;
