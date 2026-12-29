export interface BusinessAccount {
    id: string;
    userId: string;
    businessType: 'startup' | 'small_business' | 'enterprise' | 'agency' | 'nonprofit';
    companyName: string;
    businessDescription: string;
    website: string;
    industry: string;
    employeeCount: string;
    headquarters: string;
    founded: number;
    logo: string;
    coverImage: string;
    isVerified: boolean;
    verificationDate?: Date;
    features: string[];
    billingEmail: string;
    taxId?: string;
    status: 'active' | 'suspended' | 'pending_verification';
}
export interface TeamMember {
    id: string;
    businessAccountId: string;
    userId: string;
    role: 'owner' | 'admin' | 'manager' | 'editor' | 'viewer';
    permissions: string[];
    inviteStatus: 'pending' | 'accepted' | 'declined';
    invitedBy: string;
    invitedAt: Date;
    joinedAt?: Date;
}
export interface EnterpriseAnalytics {
    id: string;
    businessAccountId: string;
    period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    startDate: Date;
    endDate: Date;
    totalReach: number;
    totalImpressions: number;
    totalEngagements: number;
    engagementRate: number;
    postsPublished: number;
    averageLikes: number;
    averageComments: number;
    averageShares: number;
    topPerformingPosts: string[];
    followerGrowth: number;
    audienceDemographics: string;
    peakEngagementTimes: string;
    profileViews: number;
    websiteClicks: number;
    leadGenerated: number;
    conversionRate: number;
    matchesGenerated?: number;
    messagesExchanged?: number;
    dateRequestsReceived?: number;
}
export interface WhitelabelConfig {
    id: string;
    businessAccountId: string;
    domain: string;
    subdomain: string;
    branding: {
        primaryColor: string;
        secondaryColor: string;
        logoUrl: string;
        faviconUrl: string;
        fontFamily: string;
        customCss?: string;
    };
    features: {
        socialMedia: boolean;
        dating: boolean;
        messaging: boolean;
        videoCallsAvailable: boolean;
        customRegistration: boolean;
        ssoEnabled: boolean;
    };
    customization: {
        welcomeMessage: string;
        termsOfServiceUrl?: string;
        privacyPolicyUrl?: string;
        supportEmail: string;
        customFooter?: string;
    };
    isActive: boolean;
}
export interface EnterpriseSubscription {
    id: string;
    businessAccountId: string;
    planType: 'business_starter' | 'business_pro' | 'enterprise' | 'whitelabel';
    monthlyPrice: number;
    yearlyPrice: number;
    billingCycle: 'monthly' | 'yearly';
    maxUsers: number;
    maxTeamMembers: number;
    features: string[];
    customLimits: string;
    supportTier: 'standard' | 'priority' | 'dedicated';
    contractTerms?: string;
}
export interface CampaignManagement {
    id: string;
    businessAccountId: string;
    name: string;
    description: string;
    type: 'brand_awareness' | 'lead_generation' | 'engagement' | 'dating_promotion';
    status: 'draft' | 'active' | 'paused' | 'completed';
    budget: number;
    spent: number;
    startDate: Date;
    endDate: Date;
    targetAudience: string;
    creativeAssets: string[];
    kpis: string;
}
export interface APIAccess {
    id: string;
    businessAccountId: string;
    apiKey: string;
    secretKey: string;
    permissions: string[];
    rateLimit: number;
    usageStats: string;
    isActive: boolean;
    expiresAt?: Date;
}
export interface BusinessVerification {
    id: string;
    businessAccountId: string;
    verificationType: 'document' | 'domain' | 'phone' | 'manual_review';
    status: 'pending' | 'approved' | 'rejected' | 'requires_action';
    submittedDocuments: string[];
    reviewedBy?: string;
    reviewedAt?: Date;
    rejectionReason?: string;
    verificationBadge: 'none' | 'verified' | 'premium' | 'enterprise';
}
export interface ContentScheduling {
    id: string;
    businessAccountId: string;
    userId: string;
    postContent: string;
    mediaUrls: string[];
    scheduledFor: Date;
    platforms: string[];
    status: 'scheduled' | 'posted' | 'failed' | 'cancelled';
    postIds: string[];
    autoRepost?: boolean;
    repostFrequency?: string;
}
export interface AdvancedReporting {
    id: string;
    businessAccountId: string;
    reportType: 'performance' | 'audience' | 'content' | 'roi' | 'competitive';
    timeframe: string;
    filters: string;
    data: string;
    generatedAt: Date;
    generatedBy: string;
    format: 'json' | 'pdf' | 'excel';
    downloadUrl?: string;
}
