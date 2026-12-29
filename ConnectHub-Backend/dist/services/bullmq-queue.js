"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Worker = exports.storyCleanup = exports.payoutsQueue = exports.moderationQueue = exports.pushQueue = exports.emailQueue = void 0;
exports.enqueuePush = enqueuePush;
exports.enqueueEmail = enqueueEmail;
exports.enqueueModeration = enqueueModeration;
exports.scheduleRepeatJobs = scheduleRepeatJobs;
let Queue;
let Worker;
let QueueScheduler;
try {
    const bullmq = require('bullmq');
    Queue = bullmq.Queue;
    exports.Worker = Worker = bullmq.Worker;
    QueueScheduler = bullmq.QueueScheduler;
}
catch {
    console.warn('[bullmq] BullMQ not installed — install with: npm i bullmq');
}
const redisOpts = {
    connection: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD || undefined,
        tls: process.env.REDIS_TLS === 'true' ? {} : undefined,
    },
};
const stub = {
    add: async (..._args) => { console.warn('[bullmq-stub] Queue not available'); return null; },
    close: async () => { },
    on: (..._args) => { },
};
function makeQueue(name) {
    if (!Queue)
        return stub;
    try {
        const q = new Queue(name, redisOpts);
        q.on('error', (err) => console.error(`[bullmq:${name}]`, err.message));
        return q;
    }
    catch (err) {
        console.warn(`[bullmq] Could not create queue "${name}":`, err.message);
        return stub;
    }
}
exports.emailQueue = makeQueue('email');
exports.pushQueue = makeQueue('push');
exports.moderationQueue = makeQueue('moderation');
exports.payoutsQueue = makeQueue('payouts');
exports.storyCleanup = makeQueue('story-cleanup');
async function enqueuePush(data) {
    await exports.pushQueue.add('send-push', data, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 50,
    });
}
async function enqueueEmail(data) {
    await exports.emailQueue.add('send-email', data, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 200,
        removeOnFail: 100,
    });
}
async function enqueueModeration(data) {
    await exports.moderationQueue.add('moderate', data, {
        attempts: 2,
        removeOnComplete: 500,
        removeOnFail: 200,
    });
}
function scheduleRepeatJobs() {
    if (!Queue || exports.payoutsQueue === stub) {
        console.warn('[bullmq] Skipping repeat jobs — Redis not available');
        return;
    }
    exports.payoutsQueue.add('weekly-payouts', {}, {
        repeat: { cron: '0 0 * * 0' },
        removeOnComplete: 5,
        removeOnFail: 5,
    }).catch(() => { });
    exports.storyCleanup.add('expire-stories', {}, {
        repeat: { cron: '0 * * * *' },
        removeOnComplete: 10,
        removeOnFail: 10,
    }).catch(() => { });
    console.log('[bullmq] Repeat jobs scheduled: weekly-payouts, expire-stories');
}
//# sourceMappingURL=bullmq-queue.js.map