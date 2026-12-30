"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const router = (0, express_1.Router)();
router.get('/', (req, res, next) => {
    const { q, type = 'all', limit = 20, page = 1 } = req.query;
    res.json({
        success: true,
        query: q,
        type,
        results: { users: [], posts: [], groups: [], events: [], products: [] },
        total: 0,
        page: Number(page),
        limit: Number(limit)
    });
});
router.get('/trending/topics', (req, res, next) => {
    res.json({ success: true, trending: [] });
});
router.get('/hashtags/:tag', (req, res, next) => {
    res.json({ success: true, hashtag: req.params.tag, posts: [] });
});
exports.default = router;
//# sourceMappingURL=search.js.map