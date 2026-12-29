import { PrismaClient } from '@prisma/client';
import mongoose from 'mongoose';
import Neo4jService from '../config/neo4j';
import RedisService from '../config/redis-enhanced';
import S3StorageService from './s3-storage';
declare class PolyglotDatabaseService {
    private prisma;
    private static instance;
    private constructor();
    static getInstance(): PolyglotDatabaseService;
    initializeAll(): Promise<void>;
    private initializePostgreSQL;
    private initializeMongoDB;
    private initializeNeo4j;
    private initializeRedis;
    private initializeS3;
    private printDatabaseStatus;
    getPrisma(): PrismaClient;
    getMongo(): typeof mongoose;
    getNeo4j(): typeof Neo4jService;
    getRedis(): typeof RedisService;
    getS3(): typeof S3StorageService;
    createUser(userData: {
        email: string;
        username: string;
        password: string;
        firstName?: string;
        lastName?: string;
    }): Promise<any>;
    createPost(postData: {
        userId: string;
        content?: string;
        mediaUrls?: string[];
        privacy?: string;
    }): Promise<any>;
    createFollow(followerId: string, followingId: string): Promise<void>;
    uploadMedia(userId: string, file: Buffer, originalName: string, mimeType: string): Promise<any>;
    getUserFeed(userId: string, page?: number, limit?: number): Promise<any[]>;
    getFriendRecommendations(userId: string, limit?: number): Promise<any[]>;
    healthCheck(): Promise<Record<string, boolean>>;
    closeAll(): Promise<void>;
}
declare const _default: PolyglotDatabaseService;
export default _default;
