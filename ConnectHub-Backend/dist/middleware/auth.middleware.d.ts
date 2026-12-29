import { Request, Response, NextFunction } from 'express';
export interface AuthRequest extends Omit<Request, 'user'> {
    user?: {
        id: string;
        email: string;
        role: string;
        username?: string;
        isVerified?: boolean;
    };
}
export declare const authMiddleware: (req: AuthRequest, res: Response, next: NextFunction) => Response<any, Record<string, any>>;
