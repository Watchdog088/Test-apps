import { Request, Response, NextFunction } from 'express';
export declare class DDoSProtection {
    private static suspiciousIPs;
    static middleware(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare class IPFilter {
    private static blacklist;
    private static whitelist;
    static addToBlacklist(ip: string): void;
    static addToWhitelist(ip: string): void;
    static middleware(req: Request, res: Response, next: NextFunction): void;
}
export declare const securityHeaders: (req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void;
export declare class InputSanitizer {
    private static sqlInjectionPatterns;
    private static xssPatterns;
    static sanitizeString(input: string): string;
    static middleware(req: Request, res: Response, next: NextFunction): void;
    private static sanitizeObject;
}
export declare class JWTAuth {
    private static readonly SECRET;
    private static readonly EXPIRY;
    static generateToken(userId: string, additional?: Record<string, any>): string;
    static verifyToken(token: string): any;
    static middleware(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare class TwoFactorAuth {
    static generateSecret(): string;
    static generateCode(): string;
    static verifyCode(secret: string, code: string, storedCode: string): Promise<boolean>;
    static middleware(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare class RBAC {
    private static readonly roles;
    static hasPermission(userRole: string, permission: string): boolean;
    static requirePermission(permission: string): (req: Request, res: Response, next: NextFunction) => Promise<void>;
}
export declare class EncryptionService {
    private static readonly ALGORITHM;
    private static readonly KEY;
    static encrypt(text: string): string;
    static decrypt(encryptedText: string): string;
    static hashPassword(password: string): Promise<string>;
    static verifyPassword(password: string, hash: string): Promise<boolean>;
    static generateSecureToken(length?: number): string;
}
export declare class OwnershipGuard {
    static verifyOwnership(req: Request, res: Response, next: NextFunction, resourceType: string, resourceId: string): Promise<void>;
}
export declare class PrivacyGuard {
    static canAccessResource(requestingUserId: string, resourceOwnerId: string, resourcePrivacy: string): Promise<boolean>;
}
export declare class AuditLogger {
    static log(data: {
        userId?: string;
        action: string;
        entityType?: string;
        entityId?: string;
        ipAddress?: string;
        userAgent?: string;
        severity?: 'info' | 'warning' | 'error' | 'critical';
        metadata?: Record<string, any>;
    }): Promise<void>;
    static middleware(action: string): (req: Request, res: Response, next: NextFunction) => Promise<void>;
}
export declare class SecurityMonitor {
    private static readonly suspiciousPatterns;
    static detectSuspiciousActivity(req: Request): Promise<boolean>;
    static middleware(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare class ThreatDetection {
    private static readonly MAX_FAILED_LOGINS;
    private static readonly LOCKOUT_DURATION;
    static recordFailedLogin(identifier: string): Promise<number>;
    static isAccountLocked(identifier: string): Promise<boolean>;
    static clearFailedLogins(identifier: string): Promise<void>;
}
export declare class AdvancedRateLimit {
    private static readonly limits;
    static middleware(req: Request, res: Response, next: NextFunction): void;
}
export declare const corsOptions: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => void;
    credentials: boolean;
    optionsSuccessStatus: number;
};
export declare class SQLInjectionPrevention {
    static middleware(req: Request, res: Response, next: NextFunction): void;
}
export declare const securityStack: ((req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void)[];
export declare const protectedStack: ((req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void)[];
