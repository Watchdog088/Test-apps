export interface Achievement {
    id: string;
    name: string;
    description: string;
    category: 'social' | 'dating' | 'engagement' | 'streaks' | 'special';
    icon: string;
    points: number;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    requirement: {
        type: string;
        value: number;
        timeframe?: string;
    };
    unlockConditions: any[];
    isHidden: boolean;
}
export interface Badge {
    id: string;
    name: string;
    description: string;
    icon: string;
    color: string;
    category: string;
    requirement: any;
}
export interface UserStats {
    userId: string;
    level: number;
    totalPoints: number;
    currentStreak: number;
    longestStreak: number;
    postsCreated: number;
    likesReceived: number;
    commentsGiven: number;
    matchesMade: number;
    messagesExchanged: number;
    dailyChallengesCompleted: number;
    achievementsUnlocked: number;
    badgesEarned: number;
    lastActiveDate: Date;
}
export interface DailyChallenge {
    id: string;
    date: string;
    type: 'post' | 'like' | 'comment' | 'match' | 'message' | 'profile';
    description: string;
    target: number;
    points: number;
    icon: string;
    progress?: number;
    completed?: boolean;
}
export interface Reward {
    id: string;
    name: string;
    description: string;
    type: 'coins' | 'premium_time' | 'boost' | 'super_like' | 'badge' | 'feature';
    value: number;
    cost: number;
    icon: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    duration?: number;
}
declare class GamificationService {
    private achievements;
    private badges;
    private rewards;
    calculateLevel(points: number): number;
    pointsToNextLevel(currentPoints: number): number;
    generateDailyChallenges(userId: string, userStats: UserStats): DailyChallenge[];
    checkAchievements(userId: string, userStats: UserStats): Promise<Achievement[]>;
    awardPoints(userId: string, points: number): Promise<void>;
    updateStreak(userId: string): Promise<{
        currentStreak: number;
        streakBroken: boolean;
    }>;
    getLeaderboard(type?: 'points' | 'level' | 'streak', limit?: number): Promise<any>;
    completeDailyChallenge(userId: string, challengeId: string): Promise<{
        points: number;
        completed: boolean;
    }>;
    redeemReward(userId: string, rewardId: string): Promise<{
        success: boolean;
        message: string;
    }>;
    getUserGamificationStats(userId: string): Promise<{
        level: number;
        totalPoints: any;
        pointsToNextLevel: number;
        currentStreak: any;
        longestStreak: any;
        achievements: any;
        badges: Badge[];
        dailyChallenges: DailyChallenge[];
        activeRewards: any;
    }>;
    private checkBadgeEligibility;
    getAvailableRewards(): Reward[];
    getAchievements(): Achievement[];
}
export declare const gamificationService: GamificationService;
export {};
