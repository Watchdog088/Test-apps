export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    userId: string;
}
export interface ChatSession {
    id: string;
    userId: string;
    messages: ChatMessage[];
    context: string;
    language: string;
    createdAt: Date;
    updatedAt: Date;
}
declare class AIChatbotService {
    private responses;
    createChatSession(userId: string, context?: string): Promise<string>;
    sendMessage(sessionId: string, userId: string, message: string): Promise<ChatMessage>;
    private analyzeMessage;
    getChatHistory(sessionId: string, userId: string): Promise<ChatMessage[]>;
    getUserChatSessions(userId: string): Promise<ChatSession[]>;
    deleteChatSession(sessionId: string, userId: string): Promise<boolean>;
    getQuickResponse(query: string): Promise<string>;
}
declare const _default: AIChatbotService;
export default _default;
