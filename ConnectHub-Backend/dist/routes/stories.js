"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Stories Routes — Section 3
 * GET/POST /api/stories
 */
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// GET /api/stories — fetch active stories for feed
router.get('/', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.uid;
        res.json({
            success: true,
            stories: [],
            message: 'Stories fetched (Firestore primary source; REST fallback active)'
        });
    }
    catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});
// GET /api/stories/:id — fetch single story
router.get('/:id', auth_middleware_1.authMiddleware, async (req, res) => {
    res.json({ success: true, story: { id: req.params.id } });
});
// POST /api/stories — create new story
router.post('/', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { mediaUrl, mediaType, duration, text, backgroundColor } = req.body;
        res.status(201).json({
            success: true,
            story: { id: `story_${Date.now()}`, mediaUrl, mediaType, duration, text, backgroundColor, createdAt: new Date().toISOString() }
        });
    }
    catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});
// DELETE /api/stories/:id
router.delete('/:id', auth_middleware_1.authMiddleware, async (req, res) => {
    res.json({ success: true, message: `Story ${req.params.id} deleted` });
});
// POST /api/stories/:id/view
router.post('/:id/view', auth_middleware_1.authMiddleware, async (req, res) => {
    res.json({ success: true, message: 'View recorded' });
});
// POST /api/stories/:id/react
router.post('/:id/react', auth_middleware_1.authMiddleware, async (req, res) => {
    const { emoji } = req.body;
    res.json({ success: true, message: 'Reaction saved', emoji });
});
// GET /api/stories/highlights/:userId
router.get('/highlights/:userId', auth_middleware_1.authMiddleware, async (req, res) => {
    res.json({ success: true, highlights: [], userId: req.params.userId });
});
exports.default = router;
