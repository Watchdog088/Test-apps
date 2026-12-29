import { Request } from 'express';
export declare class SecurityService {
    private static instance;
    private readonly encryptionKey;
    private readonly algorithm;
    constructor();
    static getInstance(): SecurityService;
    private generateEncryptionKey;
    encryptData(data: string): {
        encrypted: string;
        iv: string;
    };
    decryptData(encryptedData: {
        encrypted: string;
        iv: string;
    }): string;
    hashData(data: string, saltRounds?: number): Promise<string>;
    verifyHash(data: string, hash: string): Promise<boolean>;
    sanitizeInput(input: string): string;
    generateSecureToken(length?: number): string;
    createRateLimiter(windowMs?: number, maxRequests?: number, message?: string): import("express-rate-limit").RateLimitRequestHandler;
    validateFileUpload(file: Express.Multer.File): {
        isValid: boolean;
        errors: string[];
    };
    createSecureSession(userId: string, additionalData?: any): string;
    validateSession(sessionToken: string): {
        isValid: boolean;
        data?: any;
    };
    logSecurityEvent(event: string, userId?: string, details?: any): void;
    detectSuspiciousActivity(req: Request): {
        isSuspicious: boolean;
        reasons: string[];
    };
}
export declare const securityService: SecurityService;
