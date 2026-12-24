import { useCallback, useEffect, useState } from 'react';
import { getShippingQuote, type ShippingQuote } from '../../Services/ProductRelatedServices';
import type { CartItem } from '../../store/cartSlice';

/**
 * The flat-rate shipping of this cart, as the backend will charge it (the rate
 * is set in the admin panel). `quote` is null until it has been loaded.
 */
export const useShippingQuote = (items: CartItem[], couponCode?: string) => {
    const key = JSON.stringify([items.map(item => item.productId ?? item.id), couponCode ?? '']);
    const [result, setResult] = useState<{ key: string; quote: ShippingQuote } | null>(null);
    const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const [productIds, code] = JSON.parse(key);
        if (productIds.length === 0) return;

        let cancelled = false;

        getShippingQuote(productIds, code).then(response => {
            if (cancelled) return;

            if (response.success && response.data) {
                setResult({ key, quote: response.data });
                setFailure(null);
            } else {
                setFailure({ key, message: response.message || 'Unable to calculate shipping.' });
            }
        }).catch((error: unknown) => {
            if (cancelled) return;

            setFailure({
                key,
                message: error instanceof Error ? error.message : 'Unable to calculate shipping.',
            });
        });

        return () => {
            cancelled = true;
        };
    }, [key, attempt]);

    const refreshShipping = useCallback(() => {
        setFailure(null);
        setAttempt(value => value + 1);
    }, []);

    return {
        quote: result?.key === key ? result.quote : null,
        error: failure?.key === key ? failure.message : null,
        refreshShipping,
    };
};
