interface EmailData {
    to: string;
    subject: string;
    template: string;
    data: Record<string, any>;
}
export declare const sendEmail: ({ to, subject, template, data }: EmailData) => Promise<void>;
export declare const sendBulkEmails: (emails: EmailData[]) => Promise<void>;
export declare const sendPasswordResetEmail: (email: string, name: string, resetToken: string) => Promise<void>;
export declare const sendEmailVerification: (email: string, name: string, verificationToken: string) => Promise<void>;
export declare const sendWelcomeEmail: (email: string, name: string) => Promise<void>;
declare const _default: {
    sendEmail: ({ to, subject, template, data }: EmailData) => Promise<void>;
    sendBulkEmails: (emails: EmailData[]) => Promise<void>;
    sendPasswordResetEmail: (email: string, name: string, resetToken: string) => Promise<void>;
    sendEmailVerification: (email: string, name: string, verificationToken: string) => Promise<void>;
    sendWelcomeEmail: (email: string, name: string) => Promise<void>;
};
export default _default;
