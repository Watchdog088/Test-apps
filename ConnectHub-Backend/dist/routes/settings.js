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
router.get('/', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        let settings = await database_1.prisma.userSettings.findUnique({ where: { userId } });
        if (!settings) {
            settings = await database_1.prisma.userSettings.create({ data: { userId } });
        }
        res.json({ success: true, data: { settings } });
    }
    catch (error) {
        logger_1.default.error('Get settings error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
router.put('/', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const data = req.body;
        const settings = await database_1.prisma.userSettings.upsert({
            where: { userId },
            update: { ...data, updatedAt: new Date() },
            create: { userId, ...data },
        });
        res.json({ success: true, data: { settings } });
    }
    catch (error) {
        logger_1.default.error('Update settings error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
router.delete('/account', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        await database_1.prisma.user.update({ where: { id: userId }, data: { isActive: false, deletedAt: new Date() } });
        res.json({ success: true, message: 'Account deactivated successfully' });
    }
    catch (error) {
        logger_1.default.error('Delete account error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
//# sourceMappingURL=settings.js.map