export interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
    text?: string;
}
export declare function sendTransactionalEmail(opts: SendEmailOptions): Promise<boolean>;
export declare const emailService: {
    sendOrderConfirmed(to: string, orderId: string, amountUsd: number): Promise<boolean>;
    sendPremiumActivated(to: string, plan: string, expiresAt: string): Promise<boolean>;
    sendKycDecision(to: string, approved: boolean, note?: string): Promise<boolean>;
    sendPayoutSent(to: string, amountUsd: number): Promise<boolean>;
    sendStaffInvite(to: string, name: string, roleLabel: string, inviteUrl: string, invitedBy: string, workEmail?: string): Promise<boolean>;
};
export default emailService;
