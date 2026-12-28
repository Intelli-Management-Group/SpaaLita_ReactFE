import { afterEach, describe, expect, it, vi } from 'vitest';
import * as c from './constants';

afterEach(() => vi.unstubAllEnvs());

describe('constants', () => {
    it('booking links are https Fresha URLs with distinct carts', () => {
        const carts = Object.entries(c)
            .filter(([key]) => key.endsWith('_BOOK_NOW_URL') && !['BOOK_NOW_URL', 'FRESHA_BOOK_NOW_URL'].includes(key))
            .map(([, value]) => new URL(value as string));
        carts.push(new URL(c.BOOKING_POLICY));
        expect(carts).toHaveLength(11);
        for (const url of carts) expect(url.origin).toBe('https://www.fresha.com');
        expect(new Set(carts.map(u => u.searchParams.get('cartId'))).size).toBe(11);
    });

    it('offers each sort option once', () => {
        expect(c.PRODUCT_SORT_OPTIONS.map(o => o.value)).toEqual(['menu_order', 'popularity', 'date', 'price', 'price-desc']);
    });

    it('puts the spa address in the map link', () => {
        expect(c.GOOGLE_MAPS_EMBED.endsWith(`&q=${c.CONTACT_INFO.ADDRESS}`)).toBe(true);
    });

    it.each(['', 'custom-key'])('lets VITE_TIDIO_PUBLIC_KEY override the chat key with "%s"', async (key) => {
        vi.resetModules();
        vi.stubEnv('VITE_TIDIO_PUBLIC_KEY', key);
        expect((await import('./constants')).TIDIO_PUBLIC_KEY).toBe(key);
    });
});
