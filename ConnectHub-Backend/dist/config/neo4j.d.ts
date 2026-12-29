import { Session } from 'neo4j-driver';
declare class Neo4jService {
    private driver;
    private static instance;
    private constructor();
    static getInstance(): Neo4jService;
    connect(): Promise<void>;
    private initializeSchema;
    getSession(): Session;
    close(): Promise<void>;
    createUser(userId: string, properties: Record<string, any>): Promise<void>;
    createFollowRelationship(followerId: string, followingId: string): Promise<void>;
    removeFollowRelationship(followerId: string, followingId: string): Promise<void>;
    getMutualFriends(userId: string, targetUserId: string): Promise<string[]>;
    getFriendSuggestions(userId: string, limit?: number): Promise<any[]>;
    getFollowersCount(userId: string): Promise<number>;
    getFollowingCount(userId: string): Promise<number>;
    isFollowing(followerId: string, followingId: string): Promise<boolean>;
    getConnectionPath(userId1: string, userId2: string): Promise<string[]>;
    getTrendingUsers(limit?: number): Promise<any[]>;
    createGroupWithMembers(groupId: string, creatorId: string, memberIds: string[]): Promise<void>;
    getGroupRecommendations(userId: string, limit?: number): Promise<any[]>;
}
declare const _default: Neo4jService;
export default _default;
