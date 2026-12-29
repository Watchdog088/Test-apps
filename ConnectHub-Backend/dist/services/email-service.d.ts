interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
    text?: string;
    replyTo?: string;
    tags?: string[];
}
interface SendResult {
    success: boolean;
    messageId?: string;
    error?: string;
}
export declare function sendEmail(opts: SendEmailOptions): Promise<SendResult>;
export declare function sendWelcomeEmail(opts: {
    to: string;
    displayName: string;
}): Promise<SendResult>;
export declare function sendEmailVerification(opts: {
    to: string;
    displayName: string;
    verifyUrl: string;
}): Promise<SendResult>;
export declare function sendPasswordReset(opts: {
    to: string;
    displayName: string;
    resetUrl: string;
    expiresInMinutes?: number;
}): Promise<SendResult>;
export declare function sendKYCApproved(opts: {
    to: string;
    displayName: string;
}): Promise<SendResult>;
export declare function sendKYCRejected(opts: {
    to: string;
    displayName: string;
    reason: string;
}): Promise<SendResult>;
export declare function sendOrderConfirmed(opts: {
    to: string;
    displayName: string;
    orderId: string;
    itemTitle: string;
    amountUsd: string;
}): Promise<SendResult>;
export declare function sendPayoutConfirmed(opts: {
    to: string;
    displayName: string;
    amountUsd: string;
    estimatedArrival: string;
}): Promise<SendResult>;
export declare function sendSecurityAlert(opts: {
    to: string;
    displayName: string;
    device: string;
    location: string;
    time: string;
}): Promise<SendResult>;
export declare function sendMatchNotification(opts: {
    to: string;
    displayName: string;
    matchName: string;
}): Promise<SendResult>;
export {};
