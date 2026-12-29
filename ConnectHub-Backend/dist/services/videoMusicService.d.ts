export interface AudioTrack {
    id: string;
    name: string;
    path: string;
    duration: number;
    genre: string;
    mood: 'energetic' | 'calm' | 'romantic' | 'upbeat' | 'dramatic' | 'chill';
    isPremium: boolean;
    artist?: string;
    license: 'royalty-free' | 'creative-commons' | 'premium' | 'user-upload';
}
export interface MusicOverlayOptions {
    musicTrack: AudioTrack;
    volume: {
        original: number;
        music: number;
    };
    fadeIn?: {
        enabled: boolean;
        duration: number;
    };
    fadeOut?: {
        enabled: boolean;
        duration: number;
    };
    startTime?: number;
    loop?: boolean;
    syncToBeats?: boolean;
}
export interface VideoEditingOptions {
    trim?: {
        start: number;
        duration: number;
    };
    speed?: number;
    filters?: {
        brightness?: number;
        contrast?: number;
        saturation?: number;
        vintage?: boolean;
        blackAndWhite?: boolean;
    };
}
declare class VideoMusicService {
    private readonly supportedAudioFormats;
    private readonly musicLibraryPath;
    private readonly userMusicPath;
    constructor();
    private ensureDirectories;
    private initializeMusicLibrary;
    private getDefaultMusicLibrary;
    getMusicLibrary(userSubscription?: 'free' | 'premium' | 'vip'): Promise<AudioTrack[]>;
    searchMusic(query: string, filters?: {
        mood?: string;
        genre?: string;
        maxDuration?: number;
        isPremium?: boolean;
    }): Promise<AudioTrack[]>;
    validateAudioFile(filePath: string): Promise<{
        isValid: boolean;
        errors: string[];
    }>;
    getAudioMetadata(filePath: string): Promise<any>;
    addMusicToVideo(videoPath: string, outputPath: string, musicOptions: MusicOverlayOptions, editingOptions?: VideoEditingOptions): Promise<{
        success: boolean;
        outputPath?: string;
        metadata?: any;
        error?: string;
    }>;
    getVideoMetadata(filePath: string): Promise<any>;
    createSocialMediaVersions(videoPath: string, outputDir: string, musicOptions: MusicOverlayOptions): Promise<{
        shorts?: string;
        story?: string;
        post?: string;
        landscape?: string;
    }>;
    getTrendingMusicForVideo(videoDuration: number, userSubscription?: 'free' | 'premium' | 'vip'): Promise<AudioTrack[]>;
    suggestMusicBasedOnContent(videoPath: string, contentType?: 'fitness' | 'travel' | 'food' | 'fashion' | 'dating' | 'general', userSubscription?: 'free' | 'premium' | 'vip'): Promise<AudioTrack[]>;
    uploadUserMusic(filePath: string, userId: string, metadata: {
        name: string;
        genre?: string;
        mood?: string;
    }): Promise<{
        success: boolean;
        trackId?: string;
        error?: string;
    }>;
    getUserMusicLibrary(userId: string): Promise<AudioTrack[]>;
    cleanup(filePaths: string[]): void;
}
export declare const videoMusicService: VideoMusicService;
export {};
