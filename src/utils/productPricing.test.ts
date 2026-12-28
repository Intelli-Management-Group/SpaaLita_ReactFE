import { describe, expect, it } from 'vitest';
import { getProductPricing } from './productPricing';

describe('getProductPricing', () => {
    it.each([
        ['sale price', { regular_price: '50', sale_price: '40' }, [50, 40, 40]],
        ['no sale', { regular_price: 50, sale_price: '' }, [50, 0, 50]],
        ['imported product with only price', { regular_price: '', price: '30' }, [30, 0, 30]],
        ['negative sale price', { regular_price: 50, sale_price: -1 }, [50, -1, 50]],
        ['unparseable values', { regular_price: 'abc', price: 'x', sale_price: 'y' }, [0, 0, 0]],
        ['empty object', {}, [0, 0, 0]],
    ])('%s', (_, item, [regularPrice, salePrice, price]) => {
        expect(getProductPricing(item)).toEqual({ regularPrice, salePrice, price });
    });

    it('handles a missing item', () => {
        expect(getProductPricing(null).price).toBe(0);
        expect(getProductPricing().price).toBe(0);
    });
});
