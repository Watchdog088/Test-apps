export interface WatermarkOptions {
    type: 'text' | 'image' | 'both';
    text?: {
        content: string;
        font: string;
        fontSize: number;
        color: string;
        position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
        opacity: number;
    };
    image?: {
        path: string;
        position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
        scale: number;
        opacity: number;
    };
    brandLogo?: boolean;
}
export interface VideoProcessingOptions {
    quality?: 'low' | 'medium' | 'high' | 'ultra';
    resolution?: {
        width: number;
        height: number;
    };
    bitrate?: string;
    format?: 'mp4' | 'webm' | 'mov';
    maxDuration?: number;
    maxFileSize?: number;
}
declare class VideoWatermarkService {
    private readonly supportedFormats;
    private readonly maxVideoSize;
    private readonly maxDuration;
    constructor();
    validateVideo(filePath: string): Promise<{
        isValid: boolean;
        errors: string[];
    }>;
    getVideoMetadata(filePath: string): Promise<any>;
    createBrandWatermark(outputPath: string, platform?: 'connecthub' | 'lynkdating'): Promise<string>;
    applyWatermark(inputPath: string, outputPath: string, watermarkOptions: WatermarkOptions, processingOptions?: VideoProcessingOptions): Promise<{
        success: boolean;
        outputPath?: string;
        metadata?: any;
        error?: string;
    }>;
    createPlatformOptimizedVersions(inputPath: string, outputDir: string, watermarkOptions: WatermarkOptions): Promise<{
        web?: string;
        mobile?: string;
        instagram?: string;
        tiktok?: string;
        youtube?: string;
    }>;
    private getQualitySettings;
    private getWatermarkPosition;
    private createTextFilter;
    cleanup(filePaths: string[]): void;
}
export declare const videoWatermarkService: VideoWatermarkService;
export {};
