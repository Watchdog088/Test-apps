"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const logger_1 = __importDefault(require("../config/logger"));
const router = express_1.default.Router();
const CANNED = {
    hello: 'Hey there! How can LynkApp help you today?',
    hi: 'Hey there! How can LynkApp help you today?',
    reset: 'To reset your password go to Settings → Security → Change Password.',
    premium: 'LynkApp Plus starts at $9.99/month. Head to the Premium tab to subscribe!',
    creator: 'To become a creator, visit your Profile and tap "Become a Creator".',
    delete: 'To delete your account go to Settings → Account → Delete Account.',
    report: 'To report a user, tap the ⋯ menu on their profile and select "Report".',
};
router.post('/message', auth_1.authenticate, async (req, res) => {
    try {
        const { message } = req.body;
        if (!message)
            return res.status(400).json({ success: false, message: 'message required' });
        const key = Object.keys(CANNED).find(k => message.toLowerCase().includes(k));
        const reply = key
            ? CANNED[key]
            : 'I didn\'t quite catch that. Try asking about "reset", "premium", "creator", or "report".';
        res.json({ success: true, data: { reply, source: key ? 'canned' : 'fallback' } });
    }
    catch (error) {
        logger_1.default.error('Chatbot error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
//# sourceMappingURL=chatbot.js.map