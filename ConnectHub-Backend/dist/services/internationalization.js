"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.internationalizationService = exports.localizationMiddleware = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
class InternationalizationService {
    constructor() {
        this.translations = new Map();
        this.supportedLanguages = [
            { code: 'en', name: 'English', nativeName: 'English', rtl: false, flag: '🇺🇸' },
            { code: 'es', name: 'Spanish', nativeName: 'Español', rtl: false, flag: '🇪🇸' },
            { code: 'fr', name: 'French', nativeName: 'Français', rtl: false, flag: '🇫🇷' },
            { code: 'de', name: 'German', nativeName: 'Deutsch', rtl: false, flag: '🇩🇪' },
            { code: 'it', name: 'Italian', nativeName: 'Italiano', rtl: false, flag: '🇮🇹' },
            { code: 'pt', name: 'Portuguese', nativeName: 'Português', rtl: false, flag: '🇵🇹' },
            { code: 'ru', name: 'Russian', nativeName: 'Русский', rtl: false, flag: '🇷🇺' },
            { code: 'zh', name: 'Chinese', nativeName: '中文', rtl: false, flag: '🇨🇳' },
            { code: 'ja', name: 'Japanese', nativeName: '日本語', rtl: false, flag: '🇯🇵' },
            { code: 'ko', name: 'Korean', nativeName: '한국어', rtl: false, flag: '🇰🇷' },
            { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true, flag: '🇸🇦' },
            { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', rtl: false, flag: '🇮🇳' },
            { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', rtl: false, flag: '🇧🇩' },
            { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true, flag: '🇵🇰' },
            { code: 'fa', name: 'Persian', nativeName: 'فارسی', rtl: true, flag: '🇮🇷' },
            { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', rtl: false, flag: '🇹🇷' },
            { code: 'pl', name: 'Polish', nativeName: 'Polski', rtl: false, flag: '🇵🇱' },
            { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', rtl: false, flag: '🇳🇱' },
            { code: 'sv', name: 'Swedish', nativeName: 'Svenska', rtl: false, flag: '🇸🇪' },
            { code: 'da', name: 'Danish', nativeName: 'Dansk', rtl: false, flag: '🇩🇰' }
        ];
        this.regionSettings = new Map([
            ['US', { language: 'en', region: 'US', timezone: 'America/New_York', currency: 'USD', dateFormat: 'MM/DD/YYYY', numberFormat: 'en-US' }],
            ['CA', { language: 'en', region: 'CA', timezone: 'America/Toronto', currency: 'CAD', dateFormat: 'DD/MM/YYYY', numberFormat: 'en-CA' }],
            ['GB', { language: 'en', region: 'GB', timezone: 'Europe/London', currency: 'GBP', dateFormat: 'DD/MM/YYYY', numberFormat: 'en-GB' }],
            ['AU', { language: 'en', region: 'AU', timezone: 'Australia/Sydney', currency: 'AUD', dateFormat: 'DD/MM/YYYY', numberFormat: 'en-AU' }],
            ['ES', { language: 'es', region: 'ES', timezone: 'Europe/Madrid', currency: 'EUR', dateFormat: 'DD/MM/YYYY', numberFormat: 'es-ES' }],
            ['MX', { language: 'es', region: 'MX', timezone: 'America/Mexico_City', currency: 'MXN', dateFormat: 'DD/MM/YYYY', numberFormat: 'es-MX' }],
            ['FR', { language: 'fr', region: 'FR', timezone: 'Europe/Paris', currency: 'EUR', dateFormat: 'DD/MM/YYYY', numberFormat: 'fr-FR' }],
            ['DE', { language: 'de', region: 'DE', timezone: 'Europe/Berlin', currency: 'EUR', dateFormat: 'DD.MM.YYYY', numberFormat: 'de-DE' }],
            ['IT', { language: 'it', region: 'IT', timezone: 'Europe/Rome', currency: 'EUR', dateFormat: 'DD/MM/YYYY', numberFormat: 'it-IT' }],
            ['PT', { language: 'pt', region: 'PT', timezone: 'Europe/Lisbon', currency: 'EUR', dateFormat: 'DD/MM/YYYY', numberFormat: 'pt-PT' }],
            ['BR', { language: 'pt', region: 'BR', timezone: 'America/Sao_Paulo', currency: 'BRL', dateFormat: 'DD/MM/YYYY', numberFormat: 'pt-BR' }],
            ['RU', { language: 'ru', region: 'RU', timezone: 'Europe/Moscow', currency: 'RUB', dateFormat: 'DD.MM.YYYY', numberFormat: 'ru-RU' }],
            ['CN', { language: 'zh', region: 'CN', timezone: 'Asia/Shanghai', currency: 'CNY', dateFormat: 'YYYY/MM/DD', numberFormat: 'zh-CN' }],
            ['JP', { language: 'ja', region: 'JP', timezone: 'Asia/Tokyo', currency: 'JPY', dateFormat: 'YYYY/MM/DD', numberFormat: 'ja-JP' }],
            ['KR', { language: 'ko', region: 'KR', timezone: 'Asia/Seoul', currency: 'KRW', dateFormat: 'YYYY.MM.DD', numberFormat: 'ko-KR' }],
            ['SA', { language: 'ar', region: 'SA', timezone: 'Asia/Riyadh', currency: 'SAR', dateFormat: 'DD/MM/YYYY', numberFormat: 'ar-SA' }],
            ['IN', { language: 'hi', region: 'IN', timezone: 'Asia/Kolkata', currency: 'INR', dateFormat: 'DD/MM/YYYY', numberFormat: 'hi-IN' }],
            ['TR', { language: 'tr', region: 'TR', timezone: 'Europe/Istanbul', currency: 'TRY', dateFormat: 'DD.MM.YYYY', numberFormat: 'tr-TR' }]
        ]);
        this.loadTranslations();
    }
    async loadTranslations() {
        for (const lang of this.supportedLanguages) {
            try {
                const translationPath = path_1.default.join(__dirname, '../locales', `${lang.code}.json`);
                if (fs_1.default.existsSync(translationPath)) {
                    const translationData = JSON.parse(fs_1.default.readFileSync(translationPath, 'utf8'));
                    this.translations.set(lang.code, translationData);
                }
                else {
                    await this.createDefaultTranslation(lang.code);
                }
            }
            catch (error) {
                console.error(`Error loading translation for ${lang.code}:`, error);
            }
        }
    }
    async createDefaultTranslation(languageCode) {
        const defaultTranslations = {
            common: {
                welcome: 'Welcome',
                hello: 'Hello',
                goodbye: 'Goodbye',
                yes: 'Yes',
                no: 'No',
                save: 'Save',
                cancel: 'Cancel',
                delete: 'Delete',
                edit: 'Edit',
                create: 'Create',
                update: 'Update',
                loading: 'Loading...',
                error: 'Error',
                success: 'Success',
                search: 'Search',
                back: 'Back',
                next: 'Next',
                previous: 'Previous',
                submit: 'Submit'
            },
            auth: {
                login: 'Login',
                logout: 'Logout',
                register: 'Register',
                email: 'Email',
                password: 'Password',
                confirmPassword: 'Confirm Password',
                forgotPassword: 'Forgot Password?',
                resetPassword: 'Reset Password',
                loginError: 'Invalid email or password',
                registrationSuccess: 'Registration successful'
            },
            profile: {
                profile: 'Profile',
                editProfile: 'Edit Profile',
                firstName: 'First Name',
                lastName: 'Last Name',
                bio: 'Bio',
                age: 'Age',
                location: 'Location',
                interests: 'Interests',
                photos: 'Photos',
                settings: 'Settings',
                privacy: 'Privacy',
                notifications: 'Notifications'
            },
            social: {
                posts: 'Posts',
                createPost: 'Create Post',
                like: 'Like',
                comment: 'Comment',
                share: 'Share',
                followers: 'Followers',
                following: 'Following',
                feed: 'Feed',
                trending: 'Trending',
                hashtag: 'Hashtag'
            },
            dating: {
                matches: 'Matches',
                swipe: 'Swipe',
                like: 'Like',
                pass: 'Pass',
                superLike: 'Super Like',
                itsAMatch: "It's a Match!",
                startConversation: 'Start Conversation',
                dateIdeas: 'Date Ideas',
                compatibility: 'Compatibility',
                preferences: 'Preferences'
            },
            messaging: {
                messages: 'Messages',
                sendMessage: 'Send Message',
                typing: 'Typing...',
                online: 'Online',
                offline: 'Offline',
                lastSeen: 'Last seen',
                voiceCall: 'Voice Call',
                videoCall: 'Video Call',
                chatSettings: 'Chat Settings'
            },
            gamification: {
                achievements: 'Achievements',
                rewards: 'Rewards',
                points: 'Points',
                level: 'Level',
                streak: 'Streak',
                badges: 'Badges',
                leaderboard: 'Leaderboard',
                daily_challenge: 'Daily Challenge',
                weekly_goal: 'Weekly Goal',
                experience: 'Experience'
            },
            notifications: {
                newMatch: 'You have a new match!',
                newMessage: 'New message from {name}',
                likedYour: '{name} liked your {type}',
                commented: '{name} commented on your post',
                achievement: 'Achievement unlocked: {achievement}',
                reminder: 'Don\'t forget to check your matches!'
            }
        };
        const localesDir = path_1.default.join(__dirname, '../locales');
        if (!fs_1.default.existsSync(localesDir)) {
            fs_1.default.mkdirSync(localesDir, { recursive: true });
        }
        const translationPath = path_1.default.join(localesDir, `${languageCode}.json`);
        fs_1.default.writeFileSync(translationPath, JSON.stringify(defaultTranslations, null, 2));
        this.translations.set(languageCode, defaultTranslations);
    }
    translate(key, languageCode = 'en', params) {
        const translations = this.translations.get(languageCode) || this.translations.get('en');
        if (!translations)
            return key;
        const keys = key.split('.');
        let value = translations;
        for (const k of keys) {
            if (typeof value === 'object' && value !== null && k in value) {
                value = value[k];
            }
            else {
                return key;
            }
        }
        if (typeof value !== 'string')
            return key;
        if (params) {
            Object.keys(params).forEach(param => {
                value = value.replace(new RegExp(`{${param}}`, 'g'), params[param]);
            });
        }
        return value;
    }
    getSupportedLanguages() {
        return this.supportedLanguages;
    }
    getRegionSettings(regionCode) {
        return this.regionSettings.get(regionCode.toUpperCase()) || null;
    }
    detectLanguageFromHeader(acceptLanguage) {
        if (!acceptLanguage)
            return 'en';
        const languages = acceptLanguage
            .split(',')
            .map(lang => {
            const [code, qValue] = lang.trim().split(';q=');
            return { code: code.split('-')[0], q: qValue ? parseFloat(qValue) : 1 };
        })
            .sort((a, b) => b.q - a.q);
        for (const lang of languages) {
            if (this.supportedLanguages.some(sl => sl.code === lang.code)) {
                return lang.code;
            }
        }
        return 'en';
    }
    formatDate(date, localization) {
        const options = {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            timeZone: localization.timezone
        };
        return new Intl.DateTimeFormat(localization.numberFormat, options).format(date);
    }
    formatCurrency(amount, localization) {
        return new Intl.NumberFormat(localization.numberFormat, {
            style: 'currency',
            currency: localization.currency
        }).format(amount);
    }
    formatNumber(number, localization) {
        return new Intl.NumberFormat(localization.numberFormat).format(number);
    }
}
const localizationMiddleware = (req, res, next) => {
    const i18n = new InternationalizationService();
    let language = 'en';
    if (req.user && req.user.preferredLanguage) {
        language = req.user.preferredLanguage;
    }
    else if (req.headers['accept-language']) {
        language = i18n.detectLanguageFromHeader(req.headers['accept-language']);
    }
    let regionCode = 'US';
    if (req.user && req.user.region) {
        regionCode = req.user.region;
    }
    const localization = i18n.getRegionSettings(regionCode);
    req.t = (key, params) => {
        return i18n.translate(key, language, params);
    };
    req.localization = localization || i18n.getRegionSettings('US');
    req.language = language;
    next();
};
exports.localizationMiddleware = localizationMiddleware;
exports.internationalizationService = new InternationalizationService();
//# sourceMappingURL=internationalization.js.map