"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const aws_sdk_1 = __importDefault(require("aws-sdk"));
const uuid_1 = require("uuid");
const sharp_1 = __importDefault(require("sharp"));
class S3StorageService {
    constructor() {
        aws_sdk_1.default.config.update({
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            region: process.env.AWS_REGION || 'us-east-1'
        });
        this.s3 = new aws_sdk_1.default.S3({
            apiVersion: '2006-03-01',
            signatureVersion: 'v4'
        });
        this.bucket = process.env.AWS_S3_BUCKET || 'connecthub-media';
        this.cloudFrontDomain = process.env.AWS_CLOUDFRONT_DOMAIN;
        console.log('✓ AWS S3 Storage Service initialized');
    }
    static getInstance() {
        if (!S3StorageService.instance) {
            S3StorageService.instance = new S3StorageService();
        }
        return S3StorageService.instance;
    }
    async uploadFile(file, originalName, mimeType, options = {}) {
        const fileExtension = originalName.split('.').pop();
        const fileName = `${(0, uuid_1.v4)()}.${fileExtension}`;
        const folder = options.folder || 'uploads';
        const key = `${folder}/${fileName}`;
        let fileToUpload = file;
        let finalSize = file.length;
        if (options.compress && mimeType.startsWith('image/')) {
            fileToUpload = await this.compressImage(file);
            finalSize = fileToUpload.length;
        }
        const uploadParams = {
            Bucket: this.bucket,
            Key: key,
            Body: fileToUpload,
            ContentType: mimeType,
            ACL: options.makePublic ? 'public-read' : 'private',
            Metadata: {
                originalName: originalName,
                uploadedAt: new Date().toISOString()
            }
        };
        await this.s3.upload(uploadParams).promise();
        const url = `https://${this.bucket}.s3.amazonaws.com/${key}`;
        const cloudFrontUrl = this.cloudFrontDomain
            ? `https://${this.cloudFrontDomain}/${key}`
            : undefined;
        const result = {
            key,
            url,
            cloudFrontUrl,
            fileSize: finalSize,
            mimeType
        };
        if (options.generateThumbnail && (mimeType.startsWith('image/') || mimeType.startsWith('video/'))) {
            const thumbnailKey = await this.generateThumbnail(file, mimeType, folder);
            result.thumbnailUrl = this.cloudFrontDomain
                ? `https://${this.cloudFrontDomain}/${thumbnailKey}`
                : `https://${this.bucket}.s3.amazonaws.com/${thumbnailKey}`;
        }
        return result;
    }
    async uploadMultipleFiles(files, options = {}) {
        const uploads = files.map(file => this.uploadFile(file.buffer, file.originalName, file.mimeType, options));
        return await Promise.all(uploads);
    }
    async compressImage(buffer) {
        return await (0, sharp_1.default)(buffer)
            .resize(1920, 1080, {
            fit: 'inside',
            withoutEnlargement: true
        })
            .jpeg({
            quality: 85,
            progressive: true
        })
            .toBuffer();
    }
    async generateThumbnail(buffer, mimeType, folder) {
        if (!mimeType.startsWith('image/')) {
            return `${folder}/thumbnails/video-placeholder.jpg`;
        }
        const thumbnailBuffer = await (0, sharp_1.default)(buffer)
            .resize(400, 400, {
            fit: 'cover',
            position: 'center'
        })
            .jpeg({ quality: 80 })
            .toBuffer();
        const thumbnailKey = `${folder}/thumbnails/${(0, uuid_1.v4)()}.jpg`;
        await this.s3.upload({
            Bucket: this.bucket,
            Key: thumbnailKey,
            Body: thumbnailBuffer,
            ContentType: 'image/jpeg',
            ACL: 'public-read'
        }).promise();
        return thumbnailKey;
    }
    async getFile(key) {
        const params = {
            Bucket: this.bucket,
            Key: key
        };
        const data = await this.s3.getObject(params).promise();
        return data.Body;
    }
    async deleteFile(key) {
        const params = {
            Bucket: this.bucket,
            Key: key
        };
        await this.s3.deleteObject(params).promise();
    }
    async deleteMultipleFiles(keys) {
        if (keys.length === 0)
            return;
        const params = {
            Bucket: this.bucket,
            Delete: {
                Objects: keys.map(key => ({ Key: key }))
            }
        };
        await this.s3.deleteObjects(params).promise();
    }
    getSignedUrl(key, expiresInSeconds = 3600) {
        const params = {
            Bucket: this.bucket,
            Key: key,
            Expires: expiresInSeconds
        };
        return this.s3.getSignedUrl('getObject', params);
    }
    getSignedUploadUrl(key, mimeType, expiresInSeconds = 300) {
        const params = {
            Bucket: this.bucket,
            Key: key,
            Expires: expiresInSeconds,
            ContentType: mimeType,
            ACL: 'public-read'
        };
        return this.s3.getSignedUrl('putObject', params);
    }
    async fileExists(key) {
        try {
            await this.s3.headObject({
                Bucket: this.bucket,
                Key: key
            }).promise();
            return true;
        }
        catch (error) {
            if (error.code === 'NotFound') {
                return false;
            }
            throw error;
        }
    }
    async getFileMetadata(key) {
        const params = {
            Bucket: this.bucket,
            Key: key
        };
        return await this.s3.headObject(params).promise();
    }
    async copyFile(sourceKey, destinationKey) {
        const params = {
            Bucket: this.bucket,
            CopySource: `${this.bucket}/${sourceKey}`,
            Key: destinationKey
        };
        await this.s3.copyObject(params).promise();
    }
    async moveFile(sourceKey, destinationKey) {
        await this.copyFile(sourceKey, destinationKey);
        await this.deleteFile(sourceKey);
    }
    async listFiles(folder, maxKeys = 1000) {
        const params = {
            Bucket: this.bucket,
            Prefix: folder,
            MaxKeys: maxKeys
        };
        const data = await this.s3.listObjectsV2(params).promise();
        return data.Contents?.map(item => item.Key).filter(Boolean) || [];
    }
    async getUserStorageUsed(userId) {
        const files = await this.listFiles(`users/${userId}`);
        let totalSize = 0;
        for (const key of files) {
            const metadata = await this.getFileMetadata(key);
            totalSize += metadata.ContentLength || 0;
        }
        return totalSize;
    }
    async cleanupExpiredFiles(folder, olderThanDays) {
        const files = await this.listFiles(folder);
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        const filesToDelete = [];
        for (const key of files) {
            const metadata = await this.getFileMetadata(key);
            if (metadata.LastModified && metadata.LastModified < cutoffDate) {
                filesToDelete.push(key);
            }
        }
        if (filesToDelete.length > 0) {
            await this.deleteMultipleFiles(filesToDelete);
        }
        return filesToDelete.length;
    }
    async uploadAvatar(userId, buffer, mimeType) {
        const processedBuffer = await (0, sharp_1.default)(buffer)
            .resize(400, 400, {
            fit: 'cover',
            position: 'center'
        })
            .jpeg({ quality: 90 })
            .toBuffer();
        return await this.uploadFile(processedBuffer, `avatar-${userId}.jpg`, 'image/jpeg', {
            folder: `users/${userId}/avatar`,
            makePublic: true,
            compress: false
        });
    }
    async uploadPostMedia(userId, buffer, originalName, mimeType) {
        return await this.uploadFile(buffer, originalName, mimeType, {
            folder: `users/${userId}/posts`,
            makePublic: true,
            generateThumbnail: true,
            compress: mimeType.startsWith('image/')
        });
    }
    async uploadStoryMedia(userId, buffer, originalName, mimeType) {
        return await this.uploadFile(buffer, originalName, mimeType, {
            folder: `users/${userId}/stories`,
            makePublic: true,
            generateThumbnail: true,
            compress: true
        });
    }
    async uploadVideoWithQualities(userId, buffer, originalName) {
        const original = await this.uploadFile(buffer, originalName, 'video/mp4', {
            folder: `users/${userId}/videos`,
            makePublic: true,
            generateThumbnail: true
        });
        const qualities = new Map();
        qualities.set('1080p', original);
        return { original, qualities };
    }
}
exports.default = S3StorageService.getInstance();
//# sourceMappingURL=s3-storage.js.map