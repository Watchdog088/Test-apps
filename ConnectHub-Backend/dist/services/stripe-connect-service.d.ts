export declare const COIN_PACKAGES: {
    id: string;
    coins: number;
    bonus: number;
    priceUsd: number;
    label: string;
}[];
export declare function isStripeConfigured(): boolean;
export declare function createConnectAccount(email: string): Promise<string>;
export declare function createConnectOnboardingLink(accountId: string, returnUrl: string, refreshUrl: string): Promise<string>;
export declare function createCoinPaymentIntent(packageId: string, userId: string): Promise<{
    clientSecret: string;
    paymentIntentId: string;
}>;
export declare function getConnectBalance(accountId: string): Promise<{
    available: number;
    pending: number;
    currency: string;
}>;
export declare function verifyStripeWebhook(rawBody: Buffer, signature: string): any;
export declare function createPayout(accountId: string, amountUsd: number, currency?: string): Promise<string>;
