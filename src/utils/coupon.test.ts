import { describe, expect, it } from 'vitest';
import { buildCouponRequest, toAppliedCoupon } from './coupon';

describe('buildCouponRequest', () => {
    it('sends productId (or id), price, qty and category, with no shipping', () => {
        const request = buildCouponRequest('SAVE', [
            { id: 'a-l', productId: 'a', name: 'A', price: 5, qty: 2, image: '', category: 'Oils' },
            { id: 'b', name: 'B', price: 7, qty: 1, image: '' },
        ]);
        expect(request).toEqual({
            couponCode: 'SAVE',
            shippingAmount: 0,
            cartItems: [
                { productId: 'a', price: 5, qty: 2, category: 'Oils' },
                { productId: 'b', price: 7, qty: 1, category: '' },
            ],
        });
    });

    it('handles an empty cart', () => {
        expect(buildCouponRequest('X', []).cartItems).toEqual([]);
    });
});

describe('toAppliedCoupon', () => {
    it('copies the amounts', () => {
        const data = { couponCode: 'S', discountAmount: 2, freeShippingAmount: 3, totalAfterDiscount: 8, extra: 1 };
        expect(toAppliedCoupon(data, 10)).toEqual({ couponCode: 'S', discountAmount: 2, freeShippingAmount: 3, totalAfterDiscount: 8 });
    });

    it('defaults missing amounts to zero and the total to the cart total', () => {
        expect(toAppliedCoupon({ couponCode: 'S' }, 10)).toEqual({ couponCode: 'S', discountAmount: 0, freeShippingAmount: 0, totalAfterDiscount: 10 });
    });

    it('replaces a total of 0 with the cart total (current behaviour, looks like a bug)', () => {
        // A 100% coupon should leave 0 to pay; `||` treats 0 as missing.
        expect(toAppliedCoupon({ couponCode: 'FREE', discountAmount: 10, totalAfterDiscount: 0 }, 10).totalAfterDiscount).toBe(10);
    });
});
