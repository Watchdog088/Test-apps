import { StreamInfo, StreamMessage, StreamViewer, StreamGift, StreamAnalytics, CreateStreamRequest, UpdateStreamRequest, StreamMessageType } from '../types/streaming';
declare class StreamingService {
    private streams;
    private viewers;
    private messages;
    private analytics;
    generateStreamKey(userId: string): string;
    createStream(userId: string, streamData: CreateStreamRequest): Promise<StreamInfo>;
    startStream(streamId: string, userId: string): Promise<StreamInfo>;
    endStream(streamId: string, userId: string): Promise<StreamInfo>;
    joinStream(streamId: string, userId: string, username: string): Promise<StreamViewer>;
    leaveStream(streamId: string, userId: string): Promise<void>;
    sendStreamMessage(streamId: string, userId: string, username: string, message: string, type?: StreamMessageType): Promise<StreamMessage>;
    sendGift(streamId: string, fromUserId: string, giftType: string, quantity: number, message?: string): Promise<StreamGift>;
    getStream(streamId: string): StreamInfo | undefined;
    getLiveStreams(category?: string, limit?: number): StreamInfo[];
    getStreamMessages(streamId: string, limit?: number): StreamMessage[];
    getStreamViewers(streamId: string): StreamViewer[];
    getStreamAnalytics(streamId: string): StreamAnalytics | undefined;
    updateStream(streamId: string, userId: string, updates: UpdateStreamRequest): Promise<StreamInfo>;
    private notifyStreamStart;
    private notifyStreamEnd;
    private finalizeStreamAnalytics;
    cleanup(): Promise<void>;
}
declare const _default: StreamingService;
export default _default;
