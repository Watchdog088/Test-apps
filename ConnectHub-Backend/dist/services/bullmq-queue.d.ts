declare let Worker: any;
export declare const emailQueue: any;
export declare const pushQueue: any;
export declare const moderationQueue: any;
export declare const payoutsQueue: any;
export declare const storyCleanup: any;
export declare function enqueuePush(data: {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, any>;
}): Promise<void>;
export declare function enqueueEmail(data: {
    to: string;
    template: string;
    vars: Record<string, any>;
}): Promise<void>;
export declare function enqueueModeration(data: {
    type: 'post' | 'message' | 'comment';
    id: string;
    content: string;
    userId: string;
}): Promise<void>;
export declare function scheduleRepeatJobs(): void;
export { Worker };
