import { Request, Response, NextFunction } from 'express';
export interface Language {
    code: string;
    name: string;
    nativeName: string;
    rtl: boolean;
    flag: string;
}
export interface Translation {
    [key: string]: string | Translation;
}
export interface Localization {
    language: string;
    region: string;
    timezone: string;
    currency: string;
    dateFormat: string;
    numberFormat: string;
}
declare class InternationalizationService {
    private translations;
    private supportedLanguages;
    private regionSettings;
    constructor();
    private loadTranslations;
    private createDefaultTranslation;
    translate(key: string, languageCode?: string, params?: {
        [key: string]: string;
    }): string;
    getSupportedLanguages(): Language[];
    getRegionSettings(regionCode: string): Localization | null;
    detectLanguageFromHeader(acceptLanguage: string): string;
    formatDate(date: Date, localization: Localization): string;
    formatCurrency(amount: number, localization: Localization): string;
    formatNumber(number: number, localization: Localization): string;
}
export declare const localizationMiddleware: (req: Request, res: Response, next: NextFunction) => void;
export declare const internationalizationService: InternationalizationService;
export {};
