import AWS from 'aws-sdk';
interface UploadOptions {
    folder?: string;
    makePublic?: boolean;
    generateThumbnail?: boolean;
    compress?: boolean;
}
interface UploadResult {
    key: string;
    url: string;
    cloudFrontUrl?: string;
    thumbnailUrl?: string;
    fileSize: number;
    mimeType: string;
}
declare class S3StorageService {
    private s3;
    private bucket;
    private cloudFrontDomain?;
    private static instance;
    private constructor();
    static getInstance(): S3StorageService;
    uploadFile(file: Buffer, originalName: string, mimeType: string, options?: UploadOptions): Promise<UploadResult>;
    uploadMultipleFiles(files: Array<{
        buffer: Buffer;
        originalName: string;
        mimeType: string;
    }>, options?: UploadOptions): Promise<UploadResult[]>;
    private compressImage;
    private generateThumbnail;
    getFile(key: string): Promise<Buffer>;
    deleteFile(key: string): Promise<void>;
    deleteMultipleFiles(keys: string[]): Promise<void>;
    getSignedUrl(key: string, expiresInSeconds?: number): string;
    getSignedUploadUrl(key: string, mimeType: string, expiresInSeconds?: number): string;
    fileExists(key: string): Promise<boolean>;
    getFileMetadata(key: string): Promise<AWS.S3.HeadObjectOutput>;
    copyFile(sourceKey: string, destinationKey: string): Promise<void>;
    moveFile(sourceKey: string, destinationKey: string): Promise<void>;
    listFiles(folder: string, maxKeys?: number): Promise<string[]>;
    getUserStorageUsed(userId: string): Promise<number>;
    cleanupExpiredFiles(folder: string, olderThanDays: number): Promise<number>;
    uploadAvatar(userId: string, buffer: Buffer, mimeType: string): Promise<UploadResult>;
    uploadPostMedia(userId: string, buffer: Buffer, originalName: string, mimeType: string): Promise<UploadResult>;
    uploadStoryMedia(userId: string, buffer: Buffer, originalName: string, mimeType: string): Promise<UploadResult>;
    uploadVideoWithQualities(userId: string, buffer: Buffer, originalName: string): Promise<{
        original: UploadResult;
        qualities: Map<string, UploadResult>;
    }>;
}
declare const _default: S3StorageService;
export default _default;
