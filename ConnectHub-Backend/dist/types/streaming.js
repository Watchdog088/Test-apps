"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StreamNotificationType = exports.StreamReactionType = exports.StreamMessageType = void 0;
var StreamMessageType;
(function (StreamMessageType) {
    StreamMessageType["CHAT"] = "chat";
    StreamMessageType["GIFT"] = "gift";
    StreamMessageType["FOLLOW"] = "follow";
    StreamMessageType["SUBSCRIBE"] = "subscribe";
    StreamMessageType["DONATION"] = "donation";
    StreamMessageType["SYSTEM"] = "system";
})(StreamMessageType || (exports.StreamMessageType = StreamMessageType = {}));
var StreamReactionType;
(function (StreamReactionType) {
    StreamReactionType["LIKE"] = "like";
    StreamReactionType["LOVE"] = "love";
    StreamReactionType["LAUGH"] = "laugh";
    StreamReactionType["WOW"] = "wow";
    StreamReactionType["CLAP"] = "clap";
    StreamReactionType["FIRE"] = "fire";
})(StreamReactionType || (exports.StreamReactionType = StreamReactionType = {}));
var StreamNotificationType;
(function (StreamNotificationType) {
    StreamNotificationType["STREAM_STARTED"] = "stream_started";
    StreamNotificationType["STREAM_ENDED"] = "stream_ended";
    StreamNotificationType["NEW_FOLLOWER"] = "new_follower";
    StreamNotificationType["NEW_DONATION"] = "new_donation";
    StreamNotificationType["MILESTONE_REACHED"] = "milestone_reached";
    StreamNotificationType["RAID_RECEIVED"] = "raid_received";
    StreamNotificationType["MODERATION_ACTION"] = "moderation_action";
})(StreamNotificationType || (exports.StreamNotificationType = StreamNotificationType = {}));
//# sourceMappingURL=streaming.js.map