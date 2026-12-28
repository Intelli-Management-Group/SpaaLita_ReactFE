import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import { pendingKlarnaCheckout } from './checkoutData';
import OrderReceived from './OrderReceived';

const retrieve = vi.hoisted(() => ({ current: vi.fn() }));

vi.mock('@stripe/stripe-js', () => ({
    loadStripe: () => Promise.resolve({
        retrievePaymentIntent: (secret: string) => retrieve.current(secret),
    }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const order = {
    _id: 'o1',
    createdAt: '2026-03-15T12:00:00Z',
    guestInfo: { email: 'guest@example.com' },
    totalAmount: 25,
    shippingAmount: 12,
    paymentMethod: 'klarna',
    items: [
        { _id: 'i1', name: 'Oil', price: 10, qty: 2 },
        { _id: 'i2', name: 'Soap', price: 5, qty: 1 },
    ],
    billingAddress: { firstName: 'Ada', lastName: 'Lovelace', city: 'Toronto', state: 'ON', country: 'CA', phone: '555', email: 'ada@example.com' },
    shippingAddress: { firstName: 'Alan', lastName: 'Turing', city: 'Ottawa', state: 'ON', country: 'CA' },
};

const items = [{ id: 'a', name: 'Oil', price: 10, qty: 2, image: '' }];

const show = ({ state, search = '' }: { state?: unknown; search?: string } = {}) =>
    renderWithProviders(<OrderReceived />, {
        route: { pathname: '/checkout/order-received/o1', search, state },
        path: '/checkout/order-received/:orderId',
        state: { cart: { items, appliedCoupon: 'SAVE', discountAmount: 5 } },
    });

const returnFromKlarna = () => show({ search: '?payment_intent_client_secret=pi_secret' });
const text = (selector: string) => document.querySelector(selector)?.textContent;
const location = () => screen.getByTestId('location').textContent;
const summary = (label: string) =>
    Array.from(document.querySelectorAll('strong')).find(node => node.textContent === label)?.nextElementSibling?.textContent;
const save = (id = 'o1') => pendingKlarnaCheckout.save({
    key: 'k', order: { ...order, _id: id }, clientSecret: 'pi_secret', cart: 'c',
    billingAddress: {} as any, shippingAddress: {} as any, createAccount: false, newsletter: false,
});

beforeEach(() => {
    retrieve.current = vi.fn().mockResolvedValue({ paymentIntent: { status: 'succeeded' } });
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    sessionStorage.clear();
});

afterEach(cleanup);

describe('OrderReceived: order details', () => {
    it('says the order was not found without one', () => {
        show();

        expect(screen.getByText('Order not found')).toBeTruthy();
        expect(retrieve.current).not.toHaveBeenCalled();
    });

    it('shows the summary, lines, totals and addresses', () => {
        show({ state: order });

        expect(summary('Order ID')).toBe('o1');
        expect(summary('Date')).toBe('March 15, 2026');
        expect(summary('Email')).toBe('guest@example.com');
        expect(summary('Total')).toBe('$25');
        expect(summary('Payment Method')).toBe('Klarna');
        expect(Array.from(document.querySelectorAll('tbody td.text-end'), cell => cell.textContent)).toEqual(['$20.00', '$5.00']);
        expect(text('.cart-subtotal td')).toBe('$25.00');
        expect(text('.cart-shipping td')).toBe('$12.00');
        expect(document.querySelector('.cart-discount')).toBeNull();
        expect(text('.order-total td')).toBe('$37.00');
        expect(screen.getByText('Ada Lovelace')).toBeTruthy();
        expect(screen.getByText('Alan Turing')).toBeTruthy();
    });

    it('shows the account email and card for an order without a payment method', () => {
        show({ state: { ...order, user: { email: 'user@example.com' }, paymentMethod: undefined } });

        expect(summary('Email')).toBe('user@example.com');
        expect(summary('Payment Method')).toBe('Credit Card / Debit Card');
    });

    it('takes off the discount', () => {
        show({ state: { ...order, coupon: { discountAmount: 5 } } });

        expect(text('.cart-discount td')).toBe(' - 5.00');
        expect(text('.order-total td')).toBe('$32.00');
    });

    it('shows Free when a coupon waived shipping', () => {
        show({ state: { ...order, coupon: { freeShippingAmount: 12 } } });

        expect(text('.cart-shipping td')).toBe('Free');
        expect(text('.order-total td')).toBe('$25.00');
    });

    it.each([0, undefined])('has no shipping line when shipping is %s (gift cards)', shippingAmount => {
        show({ state: { ...order, shippingAmount } });

        expect(document.querySelector('.cart-shipping')).toBeNull();
        expect(text('.order-total td')).toBe('$25.00');
    });

    // Suspected bug: lines treat a missing qty as 1, the subtotal does not
    it('currently shows NaN totals for a line without a quantity', () => {
        show({ state: { ...order, items: [{ _id: 'i1', name: 'Oil', price: 10 }] } });

        expect(text('tbody td.text-end')).toBe('$10.00');
        expect(text('.cart-subtotal td')).toBe('$NaN');
    });

    // Unlike the cart and checkout, a discount above the subtotal eats into shipping
    it('currently subtracts an oversized discount from shipping too', () => {
        show({ state: { ...order, coupon: { discountAmount: 30 } } });

        expect(text('.order-total td')).toBe('$7.00');
    });

    it('continues shopping', () => {
        show({ state: order });

        fireEvent.click(screen.getByText('Continue Shopping'));

        expect(location()).toBe('/shop');
    });

    it('does not check the payment when it already has the order', () => {
        show({ state: order, search: '?payment_intent_client_secret=pi_secret' });

        expect(summary('Order ID')).toBe('o1');
        expect(retrieve.current).not.toHaveBeenCalled();
    });
});

describe('OrderReceived: return from Klarna', () => {
    it('shows that it is confirming', () => {
        retrieve.current.mockReturnValue(new Promise(() => {}));

        returnFromKlarna();

        expect(screen.getByText('Confirming your Klarna payment...')).toBeTruthy();
    });

    it.each(['succeeded', 'processing', 'requires_capture'])('empties the cart and shows the order when %s', async status => {
        retrieve.current.mockResolvedValue({ paymentIntent: { status } });
        save();

        const { store } = returnFromKlarna();

        await waitFor(() => expect(summary('Order ID')).toBe('o1'));
        expect(retrieve.current).toHaveBeenCalledWith('pi_secret');
        expect(store.getState().cart.items).toEqual([]);
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
        expect(pendingKlarnaCheckout.load()).toBeNull();
        expect(toast.success).toHaveBeenCalledOnce();
        // the secret is gone from the address bar
        expect(location()).toBe('/checkout/order-received/o1');
    });

    it.each([
        ['nothing saved', () => {}],
        ['another order saved', () => save('other')],
    ])('confirms with only the order id when this tab has %s', async (_name, prepare) => {
        prepare();

        const { store } = returnFromKlarna();

        expect(await screen.findByText('Order ID: o1')).toBeTruthy();
        expect(screen.getByText(/Your order has been received/)).toBeTruthy();
        expect(store.getState().cart.items).toEqual([]);
        await waitFor(() => expect(location()).toBe('/checkout/order-received/o1'));
    });

    const notCompleted = 'Your Klarna payment was not completed. Please try again or choose another payment method.';

    it.each([
        ['payment_method_customer_decline', 'The Klarna payment was cancelled.'],
        ['payment_method_provider_decline', 'Klarna declined the payment. Please choose another payment method.'],
        ['payment_intent_payment_attempt_expired', 'The Klarna session expired before the payment was completed.'],
        ['something_else', notCompleted],
        [undefined, notCompleted],
    ])('returns to the checkout with the cart after %s', async (code, message) => {
        retrieve.current.mockResolvedValue({
            paymentIntent: { status: 'requires_payment_method', last_payment_error: code ? { code } : undefined },
        });
        save();

        const { store } = returnFromKlarna();

        await waitFor(() => expect(location()).toBe('/checkout'));
        expect(toast.error).toHaveBeenCalledWith(message);
        expect(store.getState().cart.items).toEqual(items);
        expect(pendingKlarnaCheckout.load()).not.toBeNull();
    });

    it.each([
        ['Stripe fails', () => retrieve.current.mockRejectedValue(new Error('offline'))],
        ['Stripe returns no payment', () => retrieve.current.mockResolvedValue({ error: {} })],
    ])('warns against paying again when %s', async (_name, fail) => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        fail();

        const { store } = returnFromKlarna();

        await waitFor(() => expect(location()).toBe('/checkout'));
        expect(toast.error).toHaveBeenCalledWith(
            'We could not confirm your Klarna payment. If you completed it, please contact us before paying again.',
        );
        expect(store.getState().cart.items).toEqual(items);
    });

    it('does nothing if the customer leaves before the answer', async () => {
        let answer: (value: unknown) => void = () => {};
        retrieve.current.mockReturnValue(new Promise(resolve => { answer = resolve; }));
        const { store, unmount } = returnFromKlarna();
        await waitFor(() => expect(retrieve.current).toHaveBeenCalled());

        unmount();
        await act(async () => answer({ paymentIntent: { status: 'succeeded' } }));

        expect(store.getState().cart.items).toEqual(items);
        expect(toast.success).not.toHaveBeenCalled();
    });
});

describe('OrderReceived: tax', () => {
    it.each([
        [13, 'Tax (13%)$3.25'],
        [null, 'Tax$3.25'],
    ])('shows the tax charged (rate %s)', (taxRate, row) => {
        show({ state: { ...order, taxAmount: 3.25, taxRate } });

        expect(text('.tax-total')).toBe(row);
    });
});
