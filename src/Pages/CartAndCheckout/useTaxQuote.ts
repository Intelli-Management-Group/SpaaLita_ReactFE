import { useCallback, useEffect, useState } from 'react';
import { getTaxQuote, type TaxQuote } from '../../Services/ProductRelatedServices';
import type { CartItem } from '../../store/cartSlice';

interface Address {
    state: string;
    country: string;
}

/**
 * The sales tax of this cart for the entered provinces, as the backend will
 * charge it. `quote` is null until it has been loaded.
 */
export const useTaxQuote = (items: CartItem[], couponCode: string | undefined, shipping: Address, billing: Address) => {
    const key = JSON.stringify({
        items: items.map(item => ({
            productId: item.productId ?? item.id,
            qty: item.qty,
            ...(item.option && { option: item.option }),
        })),
        ...(couponCode && { coupon: { code: couponCode } }),
        shippingAddress: { state: shipping.state, country: shipping.country },
        billingAddress: { state: billing.state, country: billing.country },
    });
    const [result, setResult] = useState<{ key: string; quote: TaxQuote } | null>(null);
    const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const request = JSON.parse(key);
        if (request.items.length === 0) return;

        let cancelled = false;
        const fail = (message?: string) => setFailure({ key, message: message || 'Unable to calculate tax.' });

        getTaxQuote(request).then(response => {
            if (cancelled) return;

            if (response.success && response.data) {
                setResult({ key, quote: response.data });
                setFailure(null);
            } else {
                fail(response.message);
            }
        }).catch((error: unknown) => {
            if (!cancelled) fail(error instanceof Error ? error.message : undefined);
        });

        return () => {
            cancelled = true;
        };
    }, [key, attempt]);

    const refreshTax = useCallback(() => {
        setFailure(null);
        setAttempt(value => value + 1);
    }, []);

    return {
        quote: result?.key === key ? result.quote : null,
        error: failure?.key === key ? failure.message : null,
        refreshTax,
    };
};
