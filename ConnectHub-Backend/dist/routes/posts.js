"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const database_1 = require("../config/database");
const express_validator_1 = require("express-validator");
const auth_1 = require("../middleware/auth");
const logger_1 = __importDefault(require("../config/logger"));
const router = express_1.default.Router();
// Validation rules
const createPostValidation = [
    (0, express_validator_1.body)('content').isLength({ min: 1, max: 2000 }).withMessage('Content must be 1-2000 characters'),
    (0, express_validator_1.body)('contentType').optional().isIn(['text', 'image', 'video', 'mixed']).withMessage('Invalid content type'),
    (0, express_validator_1.body)('mediaUrls').optional().isArray().withMessage('Media URLs must be an array'),
    (0, express_validator_1.body)('hashtags').optional().isArray().withMessage('Hashtags must be an array'),
    (0, express_validator_1.body)('mentions').optional().isArray().withMessage('Mentions must be an array'),
    (0, express_validator_1.body)('visibility').optional().isIn(['public', 'followers', 'private']).withMessage('Invalid visibility'),
    (0, express_validator_1.body)('location').optional().isString().withMessage('Location must be a string')
];
const updatePostValidation = [
    (0, express_validator_1.param)('postId').isString().withMessage('Post ID is required'),
    (0, express_validator_1.body)('content').optional().isLength({ min: 1, max: 2000 }).withMessage('Content must be 1-2000 characters'),
    (0, express_validator_1.body)('visibility').optional().isIn(['public', 'followers', 'private']).withMessage('Invalid visibility'),
    (0, express_validator_1.body)('location').optional().isString().withMessage('Location must be a string')
];
const commentValidation = [
    (0, express_validator_1.param)('postId').isString().withMessage('Post ID is required'),
    (0, express_validator_1.body)('content').isLength({ min: 1, max: 500 }).withMessage('Comment must be 1-500 characters'),
    (0, express_validator_1.body)('parentCommentId').optional().isString().withMessage('Parent comment ID must be a string')
];
// Create a new post
router.post('/', auth_1.authenticate, createPostValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { content, contentType, mediaUrls, hashtags, mentions, visibility, location } = req.body;
        const userId = req.user.id;
        const post = await database_1.prisma.post.create({
            data: {
                userId,
                content,
                contentType: contentType || 'text',
                mediaUrls: JSON.stringify(mediaUrls || []),
                hashtags: JSON.stringify(hashtags || []),
                mentions: JSON.stringify(mentions || []),
                visibility: visibility || 'public',
                location: location || null,
                likesCount: 0,
                commentsCount: 0,
                sharesCount: 0,
                savesCount: 0,
                isEdited: false
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                }
            }
        });
        // Update user's posts count
        await database_1.prisma.user.update({
            where: { id: userId },
            data: {
                postsCount: { increment: 1 },
                updatedAt: new Date()
            }
        });
        // Parse JSON fields for response
        const responsePost = {
            ...post,
            mediaUrls: JSON.parse(post.mediaUrls),
            hashtags: JSON.parse(post.hashtags),
            mentions: JSON.parse(post.mentions)
        };
        res.status(201).json({
            success: true,
            message: 'Post created successfully',
            data: { post: responsePost }
        });
    }
    catch (error) {
        logger_1.default.error('Create post error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Get posts feed (with pagination)
router.get('/feed', auth_1.authenticate, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        const userId = req.user.id;
        // Get posts from followed users and own posts
        const posts = await database_1.prisma.post.findMany({
            where: {
                OR: [
                    { userId: userId }, // Own posts
                    {
                        user: {
                            followers: {
                                some: {
                                    followerId: userId
                                }
                            }
                        },
                        visibility: { in: ['public', 'followers'] }
                    }, // Posts from followed users
                    { visibility: 'public' } // All public posts
                ]
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                },
                _count: {
                    select: {
                        comments: true,
                        engagements: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit
        });
        // Get user's engagements with these posts
        const postIds = posts.map(post => post.id);
        const userEngagements = await database_1.prisma.postEngagement.findMany({
            where: {
                userId: userId,
                postId: { in: postIds }
            }
        });
        const engagementMap = userEngagements.reduce((acc, engagement) => {
            if (!acc[engagement.postId])
                acc[engagement.postId] = [];
            acc[engagement.postId].push(engagement.type);
            return acc;
        }, {});
        // Format response posts
        const responsePosts = posts.map(post => ({
            ...post,
            mediaUrls: JSON.parse(post.mediaUrls),
            hashtags: JSON.parse(post.hashtags),
            mentions: JSON.parse(post.mentions),
            isLiked: engagementMap[post.id]?.includes('like') || false,
            isSaved: engagementMap[post.id]?.includes('save') || false,
            commentsCount: post._count.comments,
            actualLikesCount: post.likesCount
        }));
        res.status(200).json({
            success: true,
            data: {
                posts: responsePosts,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(responsePosts.length / limit),
                    hasMore: responsePosts.length === limit
                }
            }
        });
    }
    catch (error) {
        logger_1.default.error('Get feed error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Get single post by ID
router.get('/:postId', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user.id;
        const post = await database_1.prisma.post.findUnique({
            where: { id: postId },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                },
                _count: {
                    select: {
                        comments: true
                    }
                }
            }
        });
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        // Check if user can view this post
        if (post.visibility === 'private' && post.userId !== userId) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }
        // Get user's engagement with this post
        const userEngagements = await database_1.prisma.postEngagement.findMany({
            where: {
                userId: userId,
                postId: postId
            }
        });
        const engagementTypes = userEngagements.map(e => e.type);
        // Record view if not the post owner
        if (post.userId !== userId && !engagementTypes.includes('view')) {
            await database_1.prisma.postEngagement.create({
                data: {
                    postId: postId,
                    userId: userId,
                    type: 'view'
                }
            });
        }
        const responsePost = {
            ...post,
            mediaUrls: JSON.parse(post.mediaUrls),
            hashtags: JSON.parse(post.hashtags),
            mentions: JSON.parse(post.mentions),
            isLiked: engagementTypes.includes('like'),
            isSaved: engagementTypes.includes('save'),
            commentsCount: post._count.comments
        };
        res.status(200).json({
            success: true,
            data: { post: responsePost }
        });
    }
    catch (error) {
        logger_1.default.error('Get post error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Update post
router.put('/:postId', auth_1.authenticate, updatePostValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { postId } = req.params;
        const { content, visibility, location } = req.body;
        const userId = req.user.id;
        // Check if post exists and user owns it
        const existingPost = await database_1.prisma.post.findUnique({
            where: { id: postId }
        });
        if (!existingPost) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        if (existingPost.userId !== userId) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }
        const updatedPost = await database_1.prisma.post.update({
            where: { id: postId },
            data: {
                content: content || existingPost.content,
                visibility: visibility || existingPost.visibility,
                location: location !== undefined ? location : existingPost.location,
                isEdited: true,
                updatedAt: new Date()
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                }
            }
        });
        const responsePost = {
            ...updatedPost,
            mediaUrls: JSON.parse(updatedPost.mediaUrls),
            hashtags: JSON.parse(updatedPost.hashtags),
            mentions: JSON.parse(updatedPost.mentions)
        };
        res.status(200).json({
            success: true,
            message: 'Post updated successfully',
            data: { post: responsePost }
        });
    }
    catch (error) {
        logger_1.default.error('Update post error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Delete post
router.delete('/:postId', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user.id;
        // Check if post exists and user owns it
        const existingPost = await database_1.prisma.post.findUnique({
            where: { id: postId }
        });
        if (!existingPost) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        if (existingPost.userId !== userId) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }
        // Delete post (cascade will handle comments and engagements)
        await database_1.prisma.post.delete({
            where: { id: postId }
        });
        // Update user's posts count
        await database_1.prisma.user.update({
            where: { id: userId },
            data: {
                postsCount: { decrement: 1 },
                updatedAt: new Date()
            }
        });
        res.status(200).json({
            success: true,
            message: 'Post deleted successfully'
        });
    }
    catch (error) {
        logger_1.default.error('Delete post error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Like/Unlike post
router.post('/:postId/like', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user.id;
        // Check if post exists
        const post = await database_1.prisma.post.findUnique({
            where: { id: postId }
        });
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        // Check if user already liked this post
        const existingLike = await database_1.prisma.postEngagement.findUnique({
            where: {
                postId_userId_type: {
                    postId: postId,
                    userId: userId,
                    type: 'like'
                }
            }
        });
        if (existingLike) {
            // Unlike: remove like and decrement count
            await database_1.prisma.postEngagement.delete({
                where: { id: existingLike.id }
            });
            await database_1.prisma.post.update({
                where: { id: postId },
                data: { likesCount: { decrement: 1 } }
            });
            res.status(200).json({
                success: true,
                message: 'Post unliked successfully',
                data: { isLiked: false }
            });
        }
        else {
            // Like: create like and increment count
            await database_1.prisma.postEngagement.create({
                data: {
                    postId: postId,
                    userId: userId,
                    type: 'like'
                }
            });
            await database_1.prisma.post.update({
                where: { id: postId },
                data: { likesCount: { increment: 1 } }
            });
            res.status(200).json({
                success: true,
                message: 'Post liked successfully',
                data: { isLiked: true }
            });
        }
    }
    catch (error) {
        logger_1.default.error('Like post error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Add comment to post
router.post('/:postId/comments', auth_1.authenticate, commentValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { postId } = req.params;
        const { content, parentCommentId } = req.body;
        const userId = req.user.id;
        // Check if post exists
        const post = await database_1.prisma.post.findUnique({
            where: { id: postId }
        });
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        // Create comment
        const comment = await database_1.prisma.comment.create({
            data: {
                postId: postId,
                userId: userId,
                content: content,
                parentCommentId: parentCommentId || null
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                }
            }
        });
        // Update post comments count
        await database_1.prisma.post.update({
            where: { id: postId },
            data: { commentsCount: { increment: 1 } }
        });
        // If it's a reply, update parent comment replies count
        if (parentCommentId) {
            await database_1.prisma.comment.update({
                where: { id: parentCommentId },
                data: { repliesCount: { increment: 1 } }
            });
        }
        res.status(201).json({
            success: true,
            message: 'Comment added successfully',
            data: { comment }
        });
    }
    catch (error) {
        logger_1.default.error('Add comment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Get comments for a post
router.get('/:postId/comments', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const skip = (page - 1) * limit;
        // Check if post exists
        const post = await database_1.prisma.post.findUnique({
            where: { id: postId }
        });
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found'
            });
        }
        // Get top-level comments (not replies)
        const comments = await database_1.prisma.comment.findMany({
            where: {
                postId: postId,
                parentCommentId: null
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        firstName: true,
                        lastName: true,
                        avatar: true,
                        isVerified: true
                    }
                },
                replies: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                                firstName: true,
                                lastName: true,
                                avatar: true,
                                isVerified: true
                            }
                        }
                    },
                    take: 3, // Only show first 3 replies
                    orderBy: { createdAt: 'asc' }
                }
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit
        });
        res.status(200).json({
            success: true,
            data: {
                comments,
                pagination: {
                    currentPage: page,
                    hasMore: comments.length === limit
                }
            }
        });
    }
    catch (error) {
        logger_1.default.error('Get comments error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// ── POST /api/v1/posts/:postId/share ──────────────────────────────
// Increments the sharesCount and records the engagement.
router.post('/:postId/share', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user?.uid || req.user?.id;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        // Record share engagement (allow duplicates — a user can share many times)
        await database_1.prisma.postEngagement.create({
            data: { postId, userId, type: 'share' },
        });
        await database_1.prisma.post.update({
            where: { id: postId },
            data: { sharesCount: { increment: 1 } },
        });
        logger_1.default.info(`Post ${postId} shared by ${userId}`);
        return res.json({ success: true, message: 'Post shared successfully' });
    }
    catch (error) {
        logger_1.default.error('Share post error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// ── POST /api/v1/posts/:postId/save  (toggle) ─────────────────────
// Save or un-save a post. Returns { isSaved: boolean }.
router.post('/:postId/save', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user?.uid || req.user?.id;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        const existing = await database_1.prisma.postEngagement.findUnique({
            where: { postId_userId_type: { postId, userId, type: 'save' } },
        });
        if (existing) {
            // Un-save
            await database_1.prisma.postEngagement.delete({ where: { id: existing.id } });
            await database_1.prisma.post.update({ where: { id: postId }, data: { savesCount: { decrement: 1 } } });
            return res.json({ success: true, isSaved: false, message: 'Post removed from saved' });
        }
        else {
            // Save
            await database_1.prisma.postEngagement.create({ data: { postId, userId, type: 'save' } });
            await database_1.prisma.post.update({ where: { id: postId }, data: { savesCount: { increment: 1 } } });
            return res.json({ success: true, isSaved: true, message: 'Post saved successfully' });
        }
    }
    catch (error) {
        logger_1.default.error('Save post error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// ── GET /api/v1/posts/:postId/likes ───────────────────────────────
// Returns a paginated list of users who liked a post.
router.get('/:postId/likes', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        const engagements = await database_1.prisma.postEngagement.findMany({
            where: { postId, type: 'like' },
            include: {
                user: {
                    select: { id: true, username: true, firstName: true, lastName: true, avatar: true, isVerified: true },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit,
        });
        return res.json({
            success: true,
            data: {
                users: engagements.map((e) => e.user),
                pagination: { currentPage: page, hasMore: engagements.length === limit },
            },
        });
    }
    catch (error) {
        logger_1.default.error('Get post likes error:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
});
// ── DELETE /api/v1/posts/:postId/comments/:commentId ──────────────
// Allows the comment author OR the post owner OR an admin to delete
// a specific comment. Returns 404 if comment/post not found,
// 403 if the caller is not authorised.
router.delete('/:postId/comments/:commentId', auth_1.authenticate, async (req, res) => {
    try {
        const { postId, commentId } = req.params;
        const requesterId = req.user?.uid || req.user?.id;
        if (!requesterId) {
            return res.status(401).json({ success: false, message: 'Unauthorised' });
        }
        // 1. Verify the post exists
        const post = await database_1.prisma.post.findUnique({
            where: { id: postId },
            select: { id: true, userId: true },
        });
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }
        // 2. Load the comment
        const comment = await database_1.prisma.comment.findUnique({
            where: { id: commentId },
            select: { id: true, userId: true, postId: true },
        });
        if (!comment || comment.postId !== postId) {
            return res.status(404).json({ success: false, message: 'Comment not found' });
        }
        // 3. Permission check:
        //    • comment author can always delete their own comment
        //    • post owner can delete any comment on their post
        //    • admin role can delete any comment
        const isCommentAuthor = comment.userId === requesterId;
        const isPostOwner = post.userId === requesterId;
        const isAdmin = req.user?.role === 'admin' || req.user?.isAdmin === true;
        if (!isCommentAuthor && !isPostOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to delete this comment',
            });
        }
        // 4. Delete the comment (cascade handles nested replies if schema uses onDelete: Cascade)
        await database_1.prisma.comment.delete({ where: { id: commentId } });
        // 5. Decrement post comment count (best-effort, non-fatal)
        try {
            await database_1.prisma.post.update({
                where: { id: postId },
                data: { commentCount: { decrement: 1 } },
            });
        }
        catch (_) { /* ignore if column doesn't exist yet */ }
        logger_1.default.info(`Comment ${commentId} deleted by ${requesterId} (author=${isCommentAuthor}, postOwner=${isPostOwner}, admin=${isAdmin})`);
        return res.json({
            success: true,
            message: 'Comment deleted successfully',
            commentId,
            postId,
        });
    }
    catch (error) {
        logger_1.default.error('Delete comment error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
        });
    }
});
// ── POST /posts/:postId/share ─────────────────────────────────────────────────
// Increments sharesCount and records the share in PostEngagement.
router.post('/:postId/share', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user.id;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        // Upsert engagement record — mark as shared
        await database_1.prisma.postEngagement.upsert({
            where: { userId_postId: { userId, postId } },
            update: { shared: true, updatedAt: new Date() },
            create: { userId, postId, shared: true },
        }).catch(() => {
            // If unique constraint doesn't exist, just create
            return database_1.prisma.postEngagement.create({ data: { userId, postId, shared: true } });
        });
        // Increment sharesCount on the post
        const updated = await database_1.prisma.post.update({
            where: { id: postId },
            data: { sharesCount: { increment: 1 } },
            select: { id: true, sharesCount: true },
        });
        return res.json({ success: true, sharesCount: updated.sharesCount });
    }
    catch (err) {
        logger_1.default.error('[POST /posts/:postId/share]', err.message);
        return res.status(500).json({ success: false, message: 'Failed to share post' });
    }
});
// ── POST /posts/:postId/save ──────────────────────────────────────────────────
// Toggles save state and increments/decrements savesCount.
router.post('/:postId/save', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const userId = req.user.id;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        // Check existing save
        const existing = await database_1.prisma.postEngagement.findFirst({
            where: { userId, postId },
        });
        const isSaved = existing?.saved === true;
        if (existing) {
            await database_1.prisma.postEngagement.update({
                where: { id: existing.id },
                data: { saved: !isSaved, updatedAt: new Date() },
            });
        }
        else {
            await database_1.prisma.postEngagement.create({
                data: { userId, postId, saved: true },
            });
        }
        const updated = await database_1.prisma.post.update({
            where: { id: postId },
            data: { savesCount: { increment: isSaved ? -1 : 1 } },
            select: { id: true, savesCount: true },
        });
        return res.json({ success: true, saved: !isSaved, savesCount: Math.max(0, updated.savesCount) });
    }
    catch (err) {
        logger_1.default.error('[POST /posts/:postId/save]', err.message);
        return res.status(500).json({ success: false, message: 'Failed to save post' });
    }
});
// ── GET /posts/:postId/likes ──────────────────────────────────────────────────
// Returns paginated list of users who liked this post.
router.get('/:postId/likes', auth_1.authenticate, async (req, res) => {
    try {
        const { postId } = req.params;
        const page = parseInt(String(req.query.page || '1'));
        const limit = parseInt(String(req.query.limit || '20'));
        const skip = (page - 1) * limit;
        const post = await database_1.prisma.post.findUnique({ where: { id: postId }, select: { id: true, likesCount: true } });
        if (!post)
            return res.status(404).json({ success: false, message: 'Post not found' });
        const engagements = await database_1.prisma.postEngagement.findMany({
            where: { postId, liked: true },
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
                user: {
                    select: { id: true, username: true, firstName: true, lastName: true, avatar: true, isVerified: true },
                },
            },
        });
        const users = engagements.map((e) => e.user).filter(Boolean);
        return res.json({
            success: true,
            data: users,
            total: post.likesCount,
            page,
            totalPages: Math.ceil(post.likesCount / limit),
        });
    }
    catch (err) {
        logger_1.default.error('[GET /posts/:postId/likes]', err.message);
        return res.status(500).json({ success: false, message: 'Failed to fetch likes' });
    }
});
// ── DELETE /posts/:postId/comments/:commentId ─────────────────────────────────
// Allows the comment owner OR the post owner OR an admin to delete a comment.
router.delete('/:postId/comments/:commentId', auth_1.authenticate, async (req, res) => {
    try {
        const { postId, commentId } = req.params;
        const requesterId = req.user.id;
        const requesterRole = req.user.role || 'user';
        const comment = await database_1.prisma.comment.findUnique({
            where: { id: commentId },
            select: { id: true, userId: true, postId: true },
        });
        if (!comment)
            return res.status(404).json({ success: false, message: 'Comment not found' });
        if (comment.postId !== postId)
            return res.status(400).json({ success: false, message: 'Comment does not belong to this post' });
        // Check the post owner
        const post = await database_1.prisma.post.findUnique({ where: { id: postId }, select: { userId: true } });
        const isOwner = comment.userId === requesterId;
        const isPostOwner = post?.userId === requesterId;
        const isAdmin = ['admin', 'moderator'].includes(requesterRole);
        if (!isOwner && !isPostOwner && !isAdmin) {
            return res.status(403).json({ success: false, message: 'You do not have permission to delete this comment' });
        }
        await database_1.prisma.comment.delete({ where: { id: commentId } });
        // Decrement comment count on the post
        await database_1.prisma.post.update({
            where: { id: postId },
            data: { commentsCount: { decrement: 1 } },
        }).catch(() => { }); // Non-fatal if column doesn't exist
        return res.json({ success: true, message: 'Comment deleted' });
    }
    catch (err) {
        logger_1.default.error('[DELETE /posts/:postId/comments/:commentId]', err.message);
        return res.status(500).json({ success: false, message: 'Failed to delete comment' });
    }
});
exports.default = router;
