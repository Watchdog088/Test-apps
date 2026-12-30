"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const database_1 = require("../config/database");
const auth_1 = require("../middleware/auth");
const logger_1 = __importDefault(require("../config/logger"));
const router = express_1.default.Router();
// GET /api/v1/help/faq
router.get('/faq', async (_req, res) => {
    res.json({ success: true, data: { faqs: [
                { id: '1', question: 'How do I reset my password?', answer: 'Go to Settings > Security > Change Password.' },
                { id: '2', question: 'How do I become a creator?', answer: 'Go to your profile and tap "Become a Creator".' },
                { id: '3', question: 'How does the dating feature work?', answer: 'Swipe right to like, left to pass. Matches can message each other.' },
                { id: '4', question: 'How do I cancel premium?', answer: 'Go to Settings > Premium > Cancel Subscription.' },
            ] } });
});
// POST /api/v1/help/tickets
router.post('/tickets', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { subject, description, category } = req.body;
        if (!subject || !description)
            return res.status(400).json({ success: false, message: 'subject and description required' });
        const ticket = await database_1.prisma.supportTicket.create({ data: { userId, subject, description, category: category || 'general', status: 'open' } });
        res.status(201).json({ success: true, data: { ticket } });
    }
    catch (error) {
        logger_1.default.error('Create ticket error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// GET /api/v1/help/tickets — user's own tickets
router.get('/tickets', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const tickets = await database_1.prisma.supportTicket.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
        res.json({ success: true, data: { tickets } });
    }
    catch (error) {
        logger_1.default.error('Get tickets error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
