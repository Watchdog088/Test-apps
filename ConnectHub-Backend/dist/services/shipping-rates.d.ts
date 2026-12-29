declare const router: import("express-serve-static-core").Router;
interface FlatRateResult {
    standard: number;
    express: number;
    zone: string;
    freeShipping: boolean;
    estimatedDaysStandard: number;
    estimatedDaysExpress: number;
    source: 'flat_rate';
}
declare function flatRateFallback(fromZip: string, toZip: string, weightLbs: number, priceUSD: number): FlatRateResult;
export { router as shippingRouter, flatRateFallback };
export default router;
