export interface MuxStream {
    id: string;
    streamKey: string;
    rtmpUrl: string;
    playbackId: string;
    playbackUrl: string;
    status: 'active' | 'idle' | 'disabled';
}
export interface MuxVOD {
    assetId: string;
    playbackId: string;
    vodPlaybackUrl: string;
    durationSeconds: number;
    status: string;
}
export declare function createMuxStream(title: string): Promise<MuxStream>;
export declare function endMuxStream(muxStreamId: string): Promise<void>;
export declare function deleteMuxStream(muxStreamId: string): Promise<void>;
export declare function getMuxVOD(muxStreamId: string): Promise<MuxVOD | null>;
export declare function listActiveMuxStreams(): Promise<any[]>;
export declare function verifyMuxWebhook(rawBody: string, signatureHeader: string): boolean;
export declare function isMuxConfigured(): boolean;
