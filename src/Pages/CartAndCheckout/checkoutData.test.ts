import { beforeEach, describe, expect, it } from 'vitest';
import type { CartItem } from '../../store/cartSlice';
import {
    buildOrderPayload, cartFingerprint, pendingKlarnaCheckout, toKlarnaPaymentData,
    type CheckoutDetails, type PendingKlarnaCheckout,
} from './checkoutData';

const PRODUCT_ID = 'a'.repeat(24);
const item: CartItem = { id: PRODUCT_ID, name: 'Serum', price: 40, qty: 2, image: 's.jpg' };
const billing = {
    firstName: 'Ana', lastName: 'Roy', address1: '1 Main', address2: '', country: 'CA',
    state: 'QC', city: 'Laval', postcode: 'H7A', phone: '555', email: 'ana@example.com',
};
const shipping = {
    firstName: 'Bo', lastName: 'Li', address1: '2 Side', address2: 'Unit 3', state: 'QC',
    city: 'Laval', country: 'CA', postcode: 'H7B', giftCard: 'bo@example.com',
};
const details = (changes: Partial<CheckoutDetails> = {}): CheckoutDetails => ({
    subtotal: 80, shippingAmount: 25, taxAmount: 0, items: [item], shippingAddress: shipping, billingAddress: billing,
    isUserlogin: false, createAccount: false, newsletter: false, ...changes,
});

describe('buildOrderPayload', () => {
    it('sends the lines, subtotal, shipping and payment method', () => {
        const payload = buildOrderPayload(details(), 'card');

        expect(payload.items).toEqual([{ productId: PRODUCT_ID, name: 'Serum', price: 40, qty: 2, image: 's.jpg' }]);
        expect(payload).toMatchObject({ totalAmount: 80, shippingAmount: 25, paymentMethod: 'card' });
    });

    it.each([[0, 0], [null, 0]])('sends shipping %s as %s', (shippingAmount, sent) => {
        expect(buildOrderPayload(details({ shippingAmount }), 'card').shippingAmount).toBe(sent);
    });

    it('prefers productId, keeps the option and leaves out ids that are not real', () => {
        const payload = buildOrderPayload(details({
            items: [{ ...item, id: 'line-1', productId: PRODUCT_ID, option: 'Large' }, { ...item, id: 'old-id' }],
        }), 'card');

        expect(payload.items[0]).toMatchObject({ productId: PRODUCT_ID, option: 'Large' });
        expect(payload.items[1]).not.toHaveProperty('productId');
    });

    it('joins the address and fills in the contact details', () => {
        const { shippingAddress } = buildOrderPayload(details(), 'card');

        expect(shippingAddress).toMatchObject({
            name: 'Bo Li', address: '2 Side, Unit 3', zip: 'H7B', email: 'ana@example.com', phone: '555',
        });
    });

    it('sends the coupon only when one is applied', () => {
        const coupon = { couponCode: 'SAVE', discountAmount: 8, totalAfterDiscount: 72 };

        expect(buildOrderPayload(details(), 'card')).not.toHaveProperty('coupon');
        expect(buildOrderPayload(details(), 'card', coupon).coupon)
            .toEqual({ code: 'SAVE', discountAmount: 8, freeShippingAmount: 0 });
    });

    it('sends guest info and account creation for guests only', () => {
        const guest = buildOrderPayload(details({ createAccount: true }), 'card');
        const user = buildOrderPayload(details({ isUserlogin: true, createAccount: true }), 'card');

        expect(guest.guestInfo).toEqual({ name: 'Ana Roy', email: 'ana@example.com', phone: '555' });
        expect(guest.createAccount).toBe(true);
        expect(user).not.toHaveProperty('guestInfo');
        expect(user).not.toHaveProperty('createAccount');
    });

    it('sends newsletter only when ticked', () => {
        expect(buildOrderPayload(details(), 'card')).not.toHaveProperty('newsletter');
        expect(buildOrderPayload(details({ newsletter: true }), 'card').newsletter).toBe(true);
    });
});

describe('toKlarnaPaymentData', () => {
    it('includes billing, shipping and the return URL', () => {
        const data = toKlarnaPaymentData(billing, shipping, 'https://x.test/back');

        expect(data.return_url).toBe('https://x.test/back');
        expect(data.payment_method).toMatchObject({ billing_details: { name: 'Ana Roy' } });
        expect(data.shipping).toMatchObject({ name: 'Bo Li', address: { line1: '2 Side', country: 'CA' } });
    });

    it('leaves out shipping without a street address', () => {
        expect(toKlarnaPaymentData(billing, { ...shipping, address1: ' ' }, 'u')).not.toHaveProperty('shipping');
    });

    it.each([['us', 'US'], ['Canada', 'CA'], ['', 'CA']])('turns country "%s" into %s', (country, code) => {
        const data = toKlarnaPaymentData({ ...billing, country }, shipping, 'u');

        expect(data.payment_method).toMatchObject({ billing_details: { address: { country: code } } });
    });
});

describe('cartFingerprint', () => {
    it('changes with quantity, price and option but not the name', () => {
        const original = cartFingerprint([item]);

        expect(cartFingerprint([{ ...item, name: 'Renamed' }])).toBe(original);
        for (const change of [{ qty: 3 }, { price: 41 }, { option: 'Large' }]) {
            expect(cartFingerprint([{ ...item, ...change }])).not.toBe(original);
        }
    });
});

describe('pendingKlarnaCheckout', () => {
    beforeEach(() => sessionStorage.clear());

    it('saves, loads and clears the waiting checkout', () => {
        const pending: PendingKlarnaCheckout = {
            key: 'k', order: { _id: '1' }, clientSecret: 's', cart: 'c',
            billingAddress: billing, shippingAddress: shipping, createAccount: false, newsletter: false,
        };

        expect(pendingKlarnaCheckout.load()).toBeNull();
        pendingKlarnaCheckout.save(pending);
        expect(pendingKlarnaCheckout.load()).toEqual(pending);
        pendingKlarnaCheckout.clear();
        expect(pendingKlarnaCheckout.load()).toBeNull();
    });
});

describe('missing address values', () => {
    const empty = {} as typeof billing & typeof shipping;

    it('sends empty strings and zero tax', () => {
        const payload = buildOrderPayload(details({ taxAmount: null, billingAddress: empty, shippingAddress: empty }), 'card');

        expect(payload.taxAmount).toBe(0);
        expect(payload.shippingAddress).toMatchObject({ name: '', address: '', zip: '', email: '', phone: '' });
    });

    it('leaves them out of the Klarna details', () => {
        const data = toKlarnaPaymentData(empty, empty, 'u');

        expect(data.payment_method).toMatchObject({ billing_details: { name: undefined, address: { line1: '', country: 'CA' } } });
        expect(data).not.toHaveProperty('shipping');
    });

    it('ships to the billing name when the shipping name is empty', () => {
        const data = toKlarnaPaymentData(billing, { ...shipping, firstName: '', lastName: '' }, 'u');

        expect(data.shipping?.name).toBe('Ana Roy');
    });
});
