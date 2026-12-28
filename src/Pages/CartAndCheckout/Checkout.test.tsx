import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyCoupon, getShippingQuote, getTaxQuote } from '../../Services/ProductRelatedServices';
import { orderPlaced, userLogin } from '../../Services/UserServices';
import type { CartItem } from '../../store/cartSlice';
import { renderWithProviders } from '../../test/utils';
import Checkout from './Checkout';
import { cartFingerprint, pendingKlarnaCheckout } from './checkoutData';

const confirmCard = vi.hoisted(() => ({ current: vi.fn() }));
const confirmKlarna = vi.hoisted(() => ({ current: vi.fn() }));

vi.mock('@stripe/react-stripe-js', () => {
    const stripe = {
        confirmCardPayment: (...args: unknown[]) => confirmCard.current(...args),
        confirmKlarnaPayment: (...args: unknown[]) => confirmKlarna.current(...args),
    };

    return {
        Elements: ({ children }: { children: React.ReactNode }) => children,
        useStripe: () => stripe,
        useElements: () => ({ getElement: () => ({}) }),
        CardElement: ({ onChange }: { onChange: (event: any) => void }) => (
            <button type="button" onClick={() => onChange({ complete: true })}>fill card</button>
        ),
    };
});
vi.mock('../../utils/payment', () => ({ stripePromise: Promise.resolve(null) }));
vi.mock('../../Services/ProductRelatedServices', () => ({ applyCoupon: vi.fn(), getShippingQuote: vi.fn(), getTaxQuote: vi.fn() }));
vi.mock('../../Services/UserServices', () => ({ orderPlaced: vi.fn(), userLogin: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const apply = vi.mocked(applyCoupon);
const quoteRequest = vi.mocked(getShippingQuote);
const taxRequest = vi.mocked(getTaxQuote);
const placeOrder = vi.mocked(orderPlaced);
const signIn = vi.mocked(userLogin);

const items: CartItem[] = [{ id: 'a', name: 'Oil', price: 10, qty: 2, image: 'oil.png' }];
const tax = (taxAmount: number) => ({ success: true, data: { taxAmount, taxRate: taxAmount ? 13 : null, taxProvince: taxAmount ? 'ON' : null, taxes: taxAmount ? [{ name: 'HST', rate: 13, amount: taxAmount }] : [] } });
const quote = (amountDue: number) => ({ success: true, data: { shippingAmount: amountDue, freeShippingAmount: 0, amountDue } });
const user = {
    id: 'u1',
    billing: { firstName: 'Grace', lastName: 'Hopper', city: 'Ottawa', email: 'grace@example.com' },
    shipping: { firstName: 'Grace', address1: '2 Side St' },
};

const show = ({ cart = {}, auth = {} }: { cart?: object; auth?: object } = {}) =>
    renderWithProviders(<Checkout />, { route: '/checkout', path: '/checkout', state: { cart: { items, ...cart }, auth } });

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const type = (id: string, value: string) => fireEvent.change(field(id), { target: { value } });
const click = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const text = (selector: string) => document.querySelector(selector)?.textContent;
const total = () => text('.order-total td');
const location = () => screen.getByTestId('location').textContent;
const quoted = () => waitFor(() => expect(text('.cart-shipping td')).toBe('$25.00'));
const submit = () => act(async () => { fireEvent.submit(document.querySelector('form[name="checkout"]')!); });

const fillForm = () => {
    for (const prefix of ['billing', 'shipping']) {
        type(`${prefix}_first_name`, 'Ada');
        type(`${prefix}_last_name`, 'Lovelace');
        type(`${prefix}_address_1`, '1 Main St');
        type(`${prefix}_address_2`, 'Unit 2');
        type(`${prefix}_state`, 'ON');
        type(`${prefix}_city`, 'Toronto');
        type(`${prefix}_postcode`, 'M1M 1M1');
    }
    type('billing_phone', '555');
    type('billing_email', 'ada@example.com');
    type('shipping_giftcard', 'gift@example.com');
};

beforeEach(() => {
    apply.mockReset();
    apply.mockResolvedValue({ success: true, data: { couponCode: 'SAVE', discountAmount: 5, totalAfterDiscount: 15 } });
    quoteRequest.mockReset();
    quoteRequest.mockResolvedValue(quote(25));
    taxRequest.mockReset();
    taxRequest.mockResolvedValue(tax(0));
    placeOrder.mockReset();
    placeOrder.mockResolvedValue({ success: true, data: { _id: 'o1' }, clientSecret: 'secret' });
    signIn.mockReset();
    signIn.mockResolvedValue({ success: true, data: { token: 't', user } });
    confirmCard.current = vi.fn().mockResolvedValue({ paymentIntent: { status: 'succeeded' } });
    confirmKlarna.current = vi.fn().mockResolvedValue({ error: { message: 'Cancelled' } });
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.info).mockClear();
    sessionStorage.clear();
});

afterEach(cleanup);

describe('Checkout: order summary', () => {
    it('lists the items and totals with shipping', async () => {
        show({ cart: { appliedCoupon: 'SAVE', discountAmount: 5 } });

        await quoted();
        expect(text('.cart_item .product-name')).toContain('Oil');
        expect(text('.product-quantity')).toContain('2');
        expect(text('.cart_item .product-total')).toBe('$20.00');
        expect(text('.cart-subtotal td')).toBe('$20.00');
        expect(text('.cart-discount td')).toBe(' - 5.00');
        expect(total()).toBe('$40.00');
    });

    it('charges no shipping for a gift card only cart', async () => {
        quoteRequest.mockResolvedValue(quote(0));
        show();

        await waitFor(() => expect(document.querySelector('.cart-shipping')).toBeNull());
        expect(total()).toBe('$20.00');
    });

    it('goes to the privacy policy', () => {
        show();

        fireEvent.click(screen.getByRole('button', { name: 'privacy policy' }));

        expect(location()).toBe('/?page_id=3');
    });
});

describe('Checkout: customer details', () => {
    it('offers guests a login and an account', () => {
        show();

        expect(screen.getByText('Returning customer?')).toBeTruthy();
        expect(field('createaccount')).toBeTruthy();
        expect(field('username')).toBeNull();
    });

    it('offers a logged-in customer neither, and fills in the saved addresses', () => {
        show({ auth: { isLoggedIn: true, user } });

        expect(screen.queryByText('Returning customer?')).toBeNull();
        expect(field('createaccount')).toBeNull();
        expect(field('billing_first_name').value).toBe('Grace');
        expect(field('billing_city').value).toBe('Ottawa');
        expect(field('billing_email').value).toBe('grace@example.com');
        expect(field('shipping_address_1').value).toBe('2 Side St');
    });

    it.each([
        'billing_first_name', 'billing_last_name', 'billing_address_1', 'billing_state', 'billing_city',
        'billing_postcode', 'billing_phone', 'billing_email', 'shipping_first_name', 'shipping_last_name',
        'shipping_address_1', 'shipping_state', 'shipping_city', 'shipping_postcode',
        // Suspected bug: required even when no gift card is in the cart
        'shipping_giftcard',
    ])('does not place an order without %s', async id => {
        show();
        await quoted();
        fillForm();
        type(id, '');
        await click('fill card');

        await submit();

        expect(field(id).required).toBe(true);
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('does not accept a malformed email', async () => {
        show();
        await quoted();
        fillForm();
        type('billing_email', 'nope');
        await click('fill card');

        await submit();

        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('copies billing to shipping once', () => {
        show();
        fillForm();
        type('billing_city', 'Hamilton');
        type('shipping_city', 'Elsewhere');

        fireEvent.click(field('copy-billing-to-shipping-address'));

        expect(field('shipping_city').value).toBe('Hamilton');
        expect(field('shipping_address_2').value).toBe('Unit 2');
        type('billing_city', 'London');
        expect(field('shipping_city').value).toBe('Hamilton');
        fireEvent.click(field('copy-billing-to-shipping-address'));
        expect(field('shipping_city').value).toBe('Hamilton');
    });

    // Suspected bug: copying the address wipes the gift card email already typed
    it('currently clears the gift card email when copying the address', () => {
        show();
        type('shipping_giftcard', 'gift@example.com');

        fireEvent.click(field('copy-billing-to-shipping-address'));

        expect(field('shipping_giftcard').value).toBe('');
    });
});

describe('Checkout: login', () => {
    const login = async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Click here to login' }));
        type('username', 'grace@example.com');
        type('password', 'pw');
        fireEvent.click(field('rememberme'));
        expect(field('rememberme').checked).toBe(true);
        await click('Login');
    };

    it('logs in and fills in the saved addresses', async () => {
        const { store } = show();

        await login();

        expect(signIn).toHaveBeenCalledWith({ email: 'grace@example.com', password: 'pw' });
        expect(store.getState().auth).toMatchObject({ isLoggedIn: true, token: 't' });
        expect(field('billing_first_name').value).toBe('Grace');
        expect(toast.success).toHaveBeenCalledWith('Logged in successfully!');
    });

    it.each([
        ['the server message', () => signIn.mockResolvedValue({ success: false, message: 'Wrong password' }), 'Wrong password'],
        ['a default for a refusal', () => signIn.mockResolvedValue({ success: false }), 'Login failed. Try again.'],
        ['the body of a thrown error', () => signIn.mockRejectedValue({ response: { data: { message: 'Locked' } } }), 'Locked'],
        ['a default for a thrown error', () => signIn.mockRejectedValue(new Error('x')), 'Login failed. Try again.'],
    ])('stays a guest and shows %s', async (_name, fail, message) => {
        fail();
        const { store } = show();

        await login();

        expect(toast.error).toHaveBeenCalledWith(message);
        expect(store.getState().auth.isLoggedIn).toBe(false);
    });

    it('can be closed, and links to the lost password page', () => {
        show();
        const toggle = screen.getByRole('button', { name: 'Click here to login' });

        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(field('username')).toBeNull();
        fireEvent.click(toggle);
        fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));

        expect(location()).toBe('/my-account/lost-password');
    });
});

describe('Checkout: coupon', () => {
    const open = (name = 'Click here to enter your code') => fireEvent.click(screen.getByRole('button', { name }));
    const couponForm = () => document.querySelector('.checkout_coupon')!;

    it('applies a code by button and re-quotes shipping with it', async () => {
        const { store } = show();
        open();
        type('coupon_code', ' SAVE ');

        await click('Apply coupon');

        expect(apply).toHaveBeenCalledWith(expect.objectContaining({ couponCode: 'SAVE' }));
        expect(store.getState().cart).toMatchObject({ appliedCoupon: 'SAVE', discountAmount: 5 });
        expect(toast.success).toHaveBeenCalledWith('Coupon applied successfully!');
        expect(screen.getByRole('button', { name: 'Your applied coupon: SAVE' })).toBeTruthy();
        await waitFor(() => expect(quoteRequest).toHaveBeenLastCalledWith(['a'], 'SAVE'));
    });

    it('asks for a code when submitted empty with Enter', async () => {
        show();
        open();

        await act(async () => { fireEvent.submit(couponForm()); });

        expect(toast.info).toHaveBeenCalledWith('Please enter a coupon code');
        expect(apply).not.toHaveBeenCalled();
    });

    it('shows that it is applying', async () => {
        apply.mockReturnValue(new Promise(() => {}));
        show();
        open();
        type('coupon_code', 'SAVE');

        await act(async () => { fireEvent.submit(couponForm()); });

        const button = screen.getByRole('button', { name: 'Apply coupon' }) as HTMLButtonElement;
        expect(button.textContent).toBe('Applying...');
        expect(button.disabled).toBe(true);
    });

    it.each([
        ['the server message', () => apply.mockResolvedValue({ success: false, message: 'Expired' }), 'Expired'],
        ['a default for a refusal', () => apply.mockResolvedValue({ success: false }), 'Failed to apply coupon'],
        ['the body of a thrown error', () => apply.mockRejectedValue({ response: { data: { message: 'Bad' } } }), 'Bad'],
        ['a thrown error message', () => apply.mockRejectedValue(new Error('Network Error')), 'Network Error'],
        ['a default for an empty error', () => apply.mockRejectedValue({}), 'Error applying coupon'],
    ])('reports %s', async (_name, fail, message) => {
        fail();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { store } = show();
        open();
        type('coupon_code', 'NOPE');

        await click('Apply coupon');

        expect(toast.error).toHaveBeenCalledWith(message);
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
    });

    it('removes the applied coupon and empties the field', () => {
        const { store } = show({ cart: { appliedCoupon: 'SAVE', discountAmount: 5 } });
        open('Your applied coupon: SAVE');
        expect(field('coupon_code').value).toBe('SAVE');

        fireEvent.click(screen.getByRole('button', { name: 'Remove coupon' }));

        expect(store.getState().cart.appliedCoupon).toBeUndefined();
        expect(field('coupon_code').value).toBe('');
    });
});

describe('Checkout: placing the order', () => {
    const readyToPay = async () => {
        await quoted();
        fillForm();
        await click('fill card');
    };

    it('"Place order" pays by card with what was entered', async () => {
        const { store } = show();
        await readyToPay();
        fireEvent.click(field('createaccount'));
        fireEvent.click(field('newsletter_checkbox'));

        await submit();

        expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({
            totalAmount: 20,
            shippingAmount: 25,
            paymentMethod: 'card',
            createAccount: true,
            newsletter: true,
            billingAddress: expect.objectContaining({ name: 'Ada Lovelace', address: '1 Main St, Unit 2', zip: 'M1M 1M1' }),
            shippingAddress: expect.objectContaining({ giftCard: 'gift@example.com', state: 'ON' }),
        }));
        expect(store.getState().cart.items).toEqual([]);
        expect(location()).toBe('/checkout/order-received/o1');
    });

    it('adds the tax to the total and sends it with the order', async () => {
        taxRequest.mockResolvedValue(tax(5.85));
        show();
        await readyToPay();

        await waitFor(() => expect(total()).toBe('$50.85'));
        expect(text('.tax-total td')).toBe('$5.85');
        await submit();
        expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ taxAmount: 5.85 }));
    });

    it('shows GST and PST on their own lines', async () => {
        taxRequest.mockResolvedValue({ success: true, data: {
            taxAmount: 2.4, taxRate: 12, taxProvince: 'BC',
            taxes: [{ name: 'GST', rate: 5, amount: 1 }, { name: 'PST', rate: 7, amount: 1.4 }],
        } });
        show();

        await waitFor(() => expect([...document.querySelectorAll('.tax-total')].map(row => row.textContent))
            .toEqual(['GST (5%)$1.00', 'PST (7%)$1.40']));
    });

    it('shows the new prices after CART_CHANGED and sends them next time', async () => {
        placeOrder.mockResolvedValueOnce({
            success: false,
            code: 'CART_CHANGED',
            message: 'Prices changed',
            cart: { items: [{ productId: 'a', name: 'Oil', price: 12, qty: 2 }], subtotal: 24, coupon: null, totalAmount: 24 },
        });
        quoteRequest.mockResolvedValueOnce(quote(25)).mockResolvedValue(quote(30));
        show();
        await readyToPay();

        await submit();

        await waitFor(() => expect(total()).toBe('$54.00'));
        expect(screen.getByText('Prices changed')).toBeTruthy();
        await submit();
        expect(placeOrder).toHaveBeenLastCalledWith(expect.objectContaining({ totalAmount: 24, shippingAmount: 30 }));
    });

    // Suspected bug: the unpaid order is remembered by the payment form, which is
    // unmounted when the payment method changes, so a duplicate order is created.
    it('currently creates a second order after switching payment method and back', async () => {
        confirmCard.current.mockResolvedValue({ error: { message: 'Declined' } });
        show();
        await readyToPay();
        await submit();

        fireEvent.click(field('payment_method_stripe_klarna'));
        fireEvent.click(field('payment_method_stripe'));
        await click('fill card');
        await submit();

        expect(placeOrder).toHaveBeenCalledTimes(2);
        expect(placeOrder.mock.calls[1][0]).toEqual(placeOrder.mock.calls[0][0]);
    });

    // There is no empty-cart state: no quote is requested, so the message never clears
    it('currently says shipping is still calculating when the cart is empty', async () => {
        show({ cart: { items: [] } });
        fillForm();
        await click('fill card');

        await submit();

        expect(screen.getByText('Shipping is still being calculated. Please try again in a moment.')).toBeTruthy();
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('"Place order" uses Klarna once it is selected', async () => {
        show();
        await quoted();
        fillForm();
        await act(async () => {}); // the tax quote for the chosen province
        fireEvent.click(field('payment_method_stripe_klarna'));
        expect(screen.queryByText('fill card')).toBeNull();

        await submit();

        expect(placeOrder.mock.calls[0][0]).toMatchObject({ paymentMethod: 'klarna' });
        expect(confirmKlarna.current).toHaveBeenCalledOnce();
    });
});

describe('Checkout: returning from an unpaid Klarna payment', () => {
    const coupon = { couponCode: 'SAVE', discountAmount: 5, freeShippingAmount: 0, totalAfterDiscount: 15 };

    const leaveForKlarna = async (auth: object = {}) => {
        const view = show({ cart: { appliedCoupon: 'SAVE', discountAmount: 5, totalAfterDiscount: 15 }, auth });
        await quoted();
        fillForm();
        await act(async () => {}); // the tax quote for the chosen province
        const createAccount = field('createaccount');
        if (createAccount) fireEvent.click(createAccount);
        fireEvent.click(field('newsletter_checkbox'));
        fireEvent.click(field('payment_method_stripe_klarna'));
        await submit();
        view.unmount();
    };

    it('is filled in again and pays the same order', async () => {
        await leaveForKlarna();

        // the reload loses the coupon
        const { store } = show();

        expect(field('billing_first_name').value).toBe('Ada');
        expect(field('shipping_giftcard').value).toBe('gift@example.com');
        expect(field('createaccount').checked).toBe(true);
        expect(field('newsletter_checkbox').checked).toBe(true);
        expect(field('payment_method_stripe_klarna').checked).toBe(true);
        expect(store.getState().cart).toMatchObject({ appliedCoupon: 'SAVE', discountAmount: 5 });
        await quoted();
        await submit();
        expect(placeOrder).toHaveBeenCalledOnce();
        expect(confirmKlarna.current).toHaveBeenCalledTimes(2);
    });

    it('keeps the entered details over the saved ones of a logged-in customer', async () => {
        await leaveForKlarna({ isLoggedIn: true, user });

        show({ auth: { isLoggedIn: true, user } });

        expect(field('billing_first_name').value).toBe('Ada');
    });

    it('starts empty when the cart changed', () => {
        pendingKlarnaCheckout.save({
            key: 'k', order: {}, clientSecret: 's', cart: cartFingerprint([{ ...items[0], qty: 9 }]),
            billingAddress: { firstName: 'Old' } as any, shippingAddress: {} as any,
            createAccount: true, newsletter: true, coupon,
        });

        const { store } = show();

        expect(field('billing_first_name').value).toBe('');
        expect(field('payment_method_stripe').checked).toBe(true);
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
    });
});

describe('Checkout: tax failure and coupon in flight', () => {
    it('shows a tax error and still lets the order be placed, leaving tax to the server', async () => {
        taxRequest.mockResolvedValue({ success: false, message: 'Tax service down' });
        show();
        await quoted();
        expect(text('.tax-total [role="alert"]')).toBe('Tax service down');

        fillForm();
        await click('fill card');
        await submit();

        expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ taxAmount: 0 }));
    });

    it('labels the remove button while a coupon request is still running', async () => {
        apply.mockReturnValue(new Promise(() => {}));
        const { store } = show();
        fireEvent.click(screen.getByRole('button', { name: 'Click here to enter your code' }));
        type('coupon_code', 'SAVE');
        await click('Apply coupon');

        act(() => { store.dispatch({ type: 'cart/applyCouponToCart', payload: { couponCode: 'SAVE', discountAmount: 5 } }); });

        expect(screen.getByRole('button', { name: 'Remove coupon' }).textContent).toBe('Removing...');
    });
});
