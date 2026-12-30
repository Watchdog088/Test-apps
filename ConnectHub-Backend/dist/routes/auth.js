"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../config/database");
const express_validator_1 = require("express-validator");
const auth_1 = require("../middleware/auth");
const logger_1 = __importDefault(require("../config/logger"));
const router = express_1.default.Router();
// Validation rules
const registerValidation = [
    (0, express_validator_1.body)('username').isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters'),
    (0, express_validator_1.body)('email').isEmail().withMessage('Valid email is required'),
    (0, express_validator_1.body)('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    (0, express_validator_1.body)('firstName').optional().isLength({ min: 1, max: 50 }).withMessage('First name must be 1-50 characters'),
    (0, express_validator_1.body)('lastName').optional().isLength({ min: 1, max: 50 }).withMessage('Last name must be 1-50 characters'),
    (0, express_validator_1.body)('datingEnabled').optional().isBoolean().withMessage('Dating enabled must be a boolean value')
];
const loginValidation = [
    (0, express_validator_1.body)('email').isEmail().withMessage('Valid email is required'),
    (0, express_validator_1.body)('password').isLength({ min: 1 }).withMessage('Password is required')
];
const forgotPasswordValidation = [
    (0, express_validator_1.body)('email').isEmail().withMessage('Valid email is required')
];
const resetPasswordValidation = [
    (0, express_validator_1.body)('token').isLength({ min: 1 }).withMessage('Reset token is required'),
    (0, express_validator_1.body)('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];
// Helper function to generate JWT tokens
const generateTokens = (userId) => {
    const accessToken = jsonwebtoken_1.default.sign({ userId }, process.env.JWT_SECRET || 'fallback-secret', { expiresIn: '7d' });
    const refreshToken = jsonwebtoken_1.default.sign({ userId }, process.env.REFRESH_TOKEN_SECRET || 'fallback-refresh-secret', { expiresIn: '30d' });
    return { accessToken, refreshToken };
};
// Register endpoint
router.post('/register', registerValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { username, email, password, firstName, lastName, datingEnabled } = req.body;
        // Check if user already exists
        const existingUser = await database_1.prisma.user.findFirst({
            where: {
                OR: [
                    { email: email },
                    { username: username }
                ]
            }
        });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'User with this email or username already exists'
            });
        }
        // Hash password
        const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
        const hashedPassword = await bcryptjs_1.default.hash(password, saltRounds);
        // Generate tokens
        const { accessToken, refreshToken } = generateTokens('temp');
        // Create user
        const user = await database_1.prisma.user.create({
            data: {
                username,
                email,
                passwordHash: hashedPassword,
                firstName: firstName || null,
                lastName: lastName || null,
                isVerified: false,
                lastActiveAt: new Date()
            }
        });
        // Update tokens with real user ID
        const finalTokens = generateTokens(user.id);
        await database_1.prisma.user.update({
            where: { id: user.id },
            data: { refreshToken: finalTokens.refreshToken }
        });
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    isVerified: user.isVerified
                },
                tokens: finalTokens
            }
        });
    }
    catch (error) {
        logger_1.default.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during registration'
        });
    }
});
// Login endpoint
router.post('/login', loginValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { email, password } = req.body;
        // Find user by email
        const user = await database_1.prisma.user.findUnique({
            where: { email }
        });
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        // Check password
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        // Generate new tokens
        const { accessToken, refreshToken } = generateTokens(user.id);
        // Update user last active time
        await database_1.prisma.user.update({
            where: { id: user.id },
            data: {
                lastActiveAt: new Date()
            }
        });
        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    isVerified: user.isVerified,
                    avatar: user.avatar
                },
                tokens: {
                    accessToken,
                    refreshToken
                }
            }
        });
    }
    catch (error) {
        logger_1.default.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during login'
        });
    }
});
// Get current user profile
router.get('/me', auth_1.authenticate, async (req, res) => {
    try {
        const user = await database_1.prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                username: true,
                email: true,
                firstName: true,
                lastName: true,
                bio: true,
                avatar: true,
                isVerified: true,
                createdAt: true,
                lastActiveAt: true,
                followersCount: true,
                followingCount: true,
                postsCount: true
            }
        });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        res.status(200).json({
            success: true,
            data: { user }
        });
    }
    catch (error) {
        logger_1.default.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Logout endpoint
router.post('/logout', auth_1.authenticate, async (req, res) => {
    try {
        // Clear refresh token
        await database_1.prisma.user.update({
            where: { id: req.user.id },
            data: { refreshToken: null }
        });
        res.status(200).json({
            success: true,
            message: 'Logout successful'
        });
    }
    catch (error) {
        logger_1.default.error('Logout error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during logout'
        });
    }
});
// Forgot Password endpoint
router.post('/forgot-password', forgotPasswordValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { email } = req.body;
        // Find user by email
        const user = await database_1.prisma.user.findUnique({
            where: { email }
        });
        // Always return success to prevent email enumeration attacks
        // But only send email if user exists
        if (user) {
            // Generate password reset token with user ID and timestamp
            const resetToken = jsonwebtoken_1.default.sign({
                userId: user.id,
                type: 'password_reset',
                timestamp: Date.now()
            }, process.env.JWT_SECRET || 'fallback-secret', { expiresIn: '1h' });
            // Send password reset email (using the email service)
            try {
                const emailService = require('../services/email');
                await emailService.sendPasswordResetEmail(user.email, user.firstName || user.username, resetToken);
                logger_1.default.info(`Password reset email sent to: ${email}`);
            }
            catch (emailError) {
                logger_1.default.error('Failed to send password reset email:', emailError);
                // Continue execution - don't reveal email sending failure
            }
        }
        res.status(200).json({
            success: true,
            message: 'If an account with that email exists, a password reset link has been sent.'
        });
    }
    catch (error) {
        logger_1.default.error('Forgot password error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
// Reset Password endpoint
router.post('/reset-password', resetPasswordValidation, async (req, res) => {
    try {
        const errors = (0, express_validator_1.validationResult)(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }
        const { token, password } = req.body;
        try {
            // Verify the reset token
            const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'fallback-secret');
            if (decoded.type !== 'password_reset') {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid reset token'
                });
            }
            // Check if token is not too old (additional security)
            const tokenAge = Date.now() - decoded.timestamp;
            if (tokenAge > 60 * 60 * 1000) { // 1 hour
                return res.status(400).json({
                    success: false,
                    message: 'Reset token has expired'
                });
            }
            // Find user
            const user = await database_1.prisma.user.findUnique({
                where: { id: decoded.userId }
            });
            if (!user) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid reset token'
                });
            }
            // Hash new password
            const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
            const hashedPassword = await bcryptjs_1.default.hash(password, saltRounds);
            // Update password and invalidate existing sessions
            await database_1.prisma.user.update({
                where: { id: user.id },
                data: {
                    passwordHash: hashedPassword,
                    refreshToken: null // Invalidate all existing sessions
                }
            });
            logger_1.default.info(`Password reset successful for user: ${user.email}`);
            res.status(200).json({
                success: true,
                message: 'Password reset successful. Please log in with your new password.'
            });
        }
        catch (jwtError) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired reset token'
            });
        }
    }
    catch (error) {
        logger_1.default.error('Reset password error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});
exports.default = router;
