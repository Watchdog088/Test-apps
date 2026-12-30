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
// GET /api/v1/music/playlists
router.get('/playlists', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const playlists = await database_1.prisma.playlist.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
        res.json({ success: true, data: { playlists } });
    }
    catch (error) {
        logger_1.default.error('Get playlists error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/music/playlists
router.post('/playlists', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, description, isPublic } = req.body;
        const playlist = await database_1.prisma.playlist.create({ data: { userId, name, description, isPublic: isPublic ?? false } });
        res.status(201).json({ success: true, data: { playlist } });
    }
    catch (error) {
        logger_1.default.error('Create playlist error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// POST /api/v1/music/playlists/:id/tracks — add track
router.post('/playlists/:id/tracks', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        const { trackId, trackTitle, trackArtist, trackUrl, durationSeconds } = req.body;
        const playlist = await database_1.prisma.playlist.findFirst({ where: { id: req.params.id, userId } });
        if (!playlist)
            return res.status(404).json({ success: false, message: 'Playlist not found' });
        const count = await database_1.prisma.playlistTrack.count({ where: { playlistId: req.params.id } });
        const track = await database_1.prisma.playlistTrack.create({ data: { playlistId: req.params.id, trackId, trackTitle, trackArtist, trackUrl, durationSeconds, position: count } });
        res.status(201).json({ success: true, data: { track } });
    }
    catch (error) {
        logger_1.default.error('Add track error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// DELETE /api/v1/music/playlists/:id
router.delete('/playlists/:id', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.user.id;
        await database_1.prisma.playlist.deleteMany({ where: { id: req.params.id, userId } });
        res.json({ success: true, message: 'Deleted' });
    }
    catch (error) {
        logger_1.default.error('Delete playlist error:', error);
        res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
exports.default = router;
