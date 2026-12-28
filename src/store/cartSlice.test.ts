import { describe, expect, it } from 'vitest';
import reducer, {
    addToCart, applyCouponToCart, clearCart, clearLastAddedItem, removeCoupon, removeFromCart,
    syncCartWithCheckout, updateQuantity, type CheckoutCart,
} from './cartSlice';

const initial = reducer(undefined, { type: 'init' });
const oil = { id: 'p1', name: 'Oil', price: 10, image: 'oil.jpg' };
const cream = { id: 'p2-large', productId: 'p2', option: 'large', name: 'Cream', price: 25, image: 'c.jpg' };
const withItems = () => [addToCart(oil), addToCart(cream)].reduce(reducer, initial);
const coupon = { couponCode: 'SAVE', discountAmount: 5, freeShippingAmount: 3, totalAfterDiscount: 30 };
const priced = (over: Partial<CheckoutCart> = {}): CheckoutCart => ({
    items: [], subtotal: 0, coupon: null, totalAmount: 99, ...over,
});

describe('cartSlice', () => {
    it('starts empty', () => {
        expect(initial.items).toEqual([]);
        expect(initial.lastAddedItem).toBeNull();
        expect(initial.discountAmount).toBe(0);
    });

    it('adds a new item with quantity 1 by default', () => {
        const state = reducer(initial, addToCart(oil));
        expect(state.items).toEqual([{ ...oil, qty: 1 }]);
        expect(state.lastAddedItem).toEqual({ ...oil, qty: 1 });
    });

    it('accumulates quantity; lastAddedItem holds only the quantity just added', () => {
        const state = [addToCart({ ...oil, qty: 2 }), addToCart({ ...oil, qty: 3 }), addToCart(oil)].reduce(reducer, initial);
        expect(state.items).toHaveLength(1);
        expect(state.items[0].qty).toBe(6);
        expect(state.lastAddedItem?.qty).toBe(1);
    });

    it('treats qty 0 as 1', () => {
        expect(reducer(initial, addToCart({ ...oil, qty: 0 })).items[0].qty).toBe(1);
    });

    it('removes only the matching item', () => {
        expect(reducer(withItems(), removeFromCart('p1')).items.map(i => i.id)).toEqual(['p2-large']);
        expect(reducer(withItems(), removeFromCart('nope')).items).toHaveLength(2);
    });

    it('updates quantity and ignores unknown ids', () => {
        expect(reducer(withItems(), updateQuantity({ id: 'p1', qty: 7 })).items[0].qty).toBe(7);
        expect(reducer(withItems(), updateQuantity({ id: 'x', qty: 7 }))).toEqual(withItems());
    });

    it('applies a coupon, defaulting free shipping to 0', () => {
        const state = reducer(withItems(), applyCouponToCart(coupon));
        expect(state).toMatchObject({ appliedCoupon: 'SAVE', discountAmount: 5, freeShippingAmount: 3, totalAfterDiscount: 30 });
        const noShip = reducer(withItems(), applyCouponToCart({ couponCode: 'A', discountAmount: 1, totalAfterDiscount: 34 }));
        expect(noShip.freeShippingAmount).toBe(0);
    });

    it('removeCoupon resets the discount and recalculates the total', () => {
        const state = [applyCouponToCart(coupon), updateQuantity({ id: 'p1', qty: 3 }), removeCoupon()].reduce(reducer, withItems());
        expect(state.appliedCoupon).toBeUndefined();
        expect(state.discountAmount).toBe(0);
        expect(state.freeShippingAmount).toBe(0);
        expect(state.totalAfterDiscount).toBe(55);
    });

    it('clearCart empties items but leaves the coupon (callers also dispatch removeCoupon)', () => {
        const state = [applyCouponToCart(coupon), clearCart()].reduce(reducer, withItems());
        expect(state.items).toEqual([]);
        expect(state.lastAddedItem).toBeNull();
        expect(state.appliedCoupon).toBe('SAVE');
    });

    it('clearLastAddedItem keeps the items', () => {
        const state = reducer(withItems(), clearLastAddedItem());
        expect(state.lastAddedItem).toBeNull();
        expect(state.items).toHaveLength(2);
    });

    describe('syncCartWithCheckout', () => {
        it('takes backend prices and names, matching productId and option', () => {
            const state = reducer(withItems(), syncCartWithCheckout(priced({
                items: [
                    { productId: 'p1', name: '', price: 12, qty: 9 },
                    { productId: 'p2', option: 'large', name: 'Cream XL', price: 30, qty: 1 },
                ],
            })));
            expect(state.items[0]).toMatchObject({ price: 12, name: 'Oil', qty: 1 });
            expect(state.items[1]).toMatchObject({ price: 30, name: 'Cream XL' });
        });

        it('ignores lines with another option or unknown product', () => {
            const state = reducer(withItems(), syncCartWithCheckout(priced({
                items: [
                    { productId: 'p2', option: 'small', name: 'x', price: 1, qty: 1 },
                    { productId: 'zz', name: 'y', price: 1, qty: 1 },
                ],
            })));
            expect(state.items).toEqual(withItems().items);
        });

        it('takes the backend coupon', () => {
            const state = reducer(withItems(), syncCartWithCheckout(priced({ coupon })));
            expect(state).toMatchObject({ appliedCoupon: 'SAVE', discountAmount: 5, freeShippingAmount: 3, totalAfterDiscount: 30 });
        });

        it('drops the coupon when the backend returns none', () => {
            const state = [applyCouponToCart(coupon), syncCartWithCheckout(priced())].reduce(reducer, withItems());
            expect(state.appliedCoupon).toBeUndefined();
            expect(state).toMatchObject({ discountAmount: 0, freeShippingAmount: 0, totalAfterDiscount: 99 });
        });
    });
});
