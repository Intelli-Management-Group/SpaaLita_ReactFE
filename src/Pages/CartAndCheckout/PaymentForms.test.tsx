import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { FC } from 'react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { orderPlaced } from '../../Services/UserServices';
import type { CartItem } from '../../store/cartSlice';
import { renderWithProviders } from '../../test/utils';
import { pendingKlarnaCheckout, type BillingDetails, type ShippingDetails } from './checkoutData';
import { CardPaymentForm, KlarnaPaymentForm, type PaymentFormProps, type SubmitPayment } from './PaymentForms';

const stripeMock = vi.hoisted(() => ({
    stripe: null as any,
    elements: null as any,
}));

vi.mock('@stripe/react-stripe-js', () => ({
    useStripe: () => stripeMock.stripe,
    useElements: () => stripeMock.elements,
    // Typing "complete" finishes the card; "error:<message>" is an invalid card
    CardElement: ({ onChange }: { onChange: (event: any) => void }) => (
        <input
            data-testid="card"
            onChange={e => onChange({
                complete: e.target.value === 'complete',
                error: e.target.value.startsWith('error:') ? { message: e.target.value.slice(6) } : undefined,
            })}
        />
    ),
}));
vi.mock('../../Services/UserServices', () => ({ orderPlaced: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const placeOrder = vi.mocked(orderPlaced);
const confirmCard = vi.fn();
const confirmKlarna = vi.fn();
const refreshShipping = vi.fn();

const PRODUCT = 'a'.repeat(24);
const items: CartItem[] = [
    { id: 'line-1', productId: PRODUCT, name: 'Oil', price: 10, qty: 2, image: 'oil.png' },
    { id: 'line-2', name: 'Soap', price: 5, qty: 1, image: 'soap.png' },
];
const billing: BillingDetails = {
    firstName: 'Ada', lastName: 'Lovelace', address1: '1 Main St', address2: '', country: 'CA',
    state: 'ON', city: 'Toronto', postcode: 'M1M 1M1', phone: '555', email: 'ada@example.com',
};
const shipping: ShippingDetails = {
    firstName: 'Ada', lastName: 'Lovelace', address1: '1 Main St', address2: '', country: 'CA',
    state: 'ON', city: 'Toronto', postcode: 'M1M 1M1', giftCard: 'gift@example.com',
};
const details: Omit<PaymentFormProps, 'submitRef' | 'refreshShipping'> = {
    subtotal: 25, shippingAmount: 12, taxAmount: 0, items, shippingAddress: shipping, billingAddress: billing,
    isUserlogin: false, createAccount: false, newsletter: false,
};
const order = { _id: 'order 1', total: 37 };
const created = { success: true, data: order, clientSecret: 'secret_1' };

interface ShowOptions {
    Form?: FC<PaymentFormProps>;
    props?: Partial<PaymentFormProps>;
    cart?: object;
    path?: string;
}

const show = ({ Form = CardPaymentForm, props = {}, cart = {}, path }: ShowOptions = {}) => {
    const submitRef: { current: SubmitPayment | null } = { current: null };
    const element = (extra: Partial<PaymentFormProps>) => (
        <form>
            <input aria-label="required field" required defaultValue="x" />
            <Form {...details} {...props} {...extra} submitRef={submitRef} refreshShipping={refreshShipping} />
        </form>
    );
    const view = renderWithProviders(element({}), {
        route: '/checkout', path, state: { cart: { items, ...cart } },
    });

    return { ...view, submitRef };
};

const payButton = () => screen.getByRole('button') as HTMLButtonElement;
const typeCard = (value = 'complete') => fireEvent.change(screen.getByTestId('card'), { target: { value } });
const click = () => act(async () => { fireEvent.click(payButton()); });
const payByCard = async () => {
    typeCard();
    await click();
};
const shows = (message: string) => expect(screen.getByText(message)).toBeTruthy();
const location = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    stripeMock.stripe = { confirmCardPayment: confirmCard, confirmKlarnaPayment: confirmKlarna };
    stripeMock.elements = { getElement: () => ({ card: true }) };
    placeOrder.mockReset();
    placeOrder.mockResolvedValue(created);
    confirmCard.mockReset();
    confirmCard.mockResolvedValue({ paymentIntent: { status: 'succeeded' } });
    confirmKlarna.mockReset();
    confirmKlarna.mockResolvedValue({});
    refreshShipping.mockReset();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
    sessionStorage.clear();
});

afterEach(cleanup);

describe('CardPaymentForm', () => {
    it('cannot pay before Stripe has loaded', async () => {
        stripeMock.stripe = null;
        const { submitRef } = show();

        expect(payButton().disabled).toBe(true);
        await act(async () => submitRef.current?.());
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it.each([
        ['Elements is missing', null],
        ['the card field is missing', { getElement: () => null }],
    ])('does nothing when %s', async (_name, elements) => {
        stripeMock.elements = elements;
        show();

        await payByCard();

        expect(placeOrder).not.toHaveBeenCalled();
        expect(payButton().disabled).toBe(false);
    });

    it.each([
        ['', 'Please enter your card details.'],
        ['error:Your card number is incomplete.', 'Your card number is incomplete.'],
    ])('creates no order for an unfinished card (%s)', async (value, message) => {
        show();

        if (value) typeCard(value);
        await click();

        shows(message);
        expect(toast.error).toHaveBeenCalledWith(message);
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('does not pay when the checkout form is invalid', async () => {
        show();
        fireEvent.change(screen.getByLabelText('required field'), { target: { value: '' } });

        await payByCard();

        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('creates no order while shipping is unknown, and asks for the quote again', async () => {
        show({ props: { shippingAmount: null } });

        await payByCard();

        shows('Shipping is still being calculated. Please try again in a moment.');
        expect(refreshShipping).toHaveBeenCalledOnce();
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('accepts a shipping amount of 0 (gift cards)', async () => {
        show({ props: { shippingAmount: 0 } });

        await payByCard();

        expect(placeOrder.mock.calls[0][0]).toMatchObject({ shippingAmount: 0 });
    });

    it('creates the order, charges the card, empties the cart and opens the confirmation', async () => {
        pendingKlarnaCheckout.save({ key: 'old' } as any);
        const { store } = show({
            path: '/checkout',
            props: { newsletter: true, createAccount: true },
            cart: { appliedCoupon: 'SAVE', discountAmount: 5, totalAfterDiscount: 20 },
        });

        await payByCard();

        expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({
            totalAmount: 25,
            shippingAmount: 12,
            paymentMethod: 'card',
            newsletter: true,
            createAccount: true,
            coupon: { code: 'SAVE', discountAmount: 5, freeShippingAmount: 0 },
            guestInfo: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '555' },
            items: [
                { productId: PRODUCT, name: 'Oil', price: 10, qty: 2, image: 'oil.png' },
                { name: 'Soap', price: 5, qty: 1, image: 'soap.png' },
            ],
        }));
        expect(confirmCard).toHaveBeenCalledWith('secret_1', {
            payment_method: {
                card: { card: true },
                billing_details: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '555' },
            },
        });
        expect(store.getState().cart.items).toEqual([]);
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
        expect(pendingKlarnaCheckout.load()).toBeNull();
        expect(toast.success).toHaveBeenCalled();
        expect(location()).toBe('/checkout/order-received/order 1');
    });

    it('sends no guest details for a logged-in customer', async () => {
        show({ props: { isUserlogin: true, createAccount: true } });

        await payByCard();

        const payload = placeOrder.mock.calls[0][0] as any;
        expect(payload.guestInfo).toBeUndefined();
        expect(payload.createAccount).toBeUndefined();
    });

    it('cannot be paid twice after success', async () => {
        const { submitRef } = show();

        await payByCard();

        expect(payButton().textContent).toBe('Payment Successful');
        expect(payButton().disabled).toBe(true);
        shows('Payment successful!');
        await act(async () => submitRef.current?.());
        expect(confirmCard).toHaveBeenCalledOnce();
    });

    it('ignores a second submit while paying', async () => {
        placeOrder.mockReturnValue(new Promise(() => {}));
        const { submitRef } = show();

        await payByCard();
        await act(async () => submitRef.current?.());

        expect(payButton().textContent).toBe('Processing...');
        expect(payButton().disabled).toBe(true);
        expect(placeOrder).toHaveBeenCalledOnce();
    });

    it.each([
        ['the decline message', { error: { message: 'Card declined' } }, 'Card declined'],
        ['a default for a decline', { error: {} }, 'Payment failed'],
        ['an unfinished status', { paymentIntent: { status: 'requires_action' } }, 'Payment requires_action'],
        ['a missing result', {}, 'Payment failed'],
        // Suspected inconsistency: OrderReceived counts "processing" as paid, the card form does not
        ['a processing payment as a failure', { paymentIntent: { status: 'processing' } }, 'Payment processing'],
    ])('keeps the cart and shows %s', async (_name, result, message) => {
        confirmCard.mockResolvedValue(result);
        const { store } = show();

        await payByCard();

        shows(message);
        expect(store.getState().cart.items).toHaveLength(2);
        expect(payButton().disabled).toBe(false);
    });

    it('pays the same order when retrying after a decline', async () => {
        confirmCard.mockResolvedValueOnce({ error: { message: 'Card declined' } });
        show();

        await payByCard();
        await click();

        expect(placeOrder).toHaveBeenCalledOnce();
        expect(confirmCard.mock.calls.map(call => call[0])).toEqual(['secret_1', 'secret_1']);
        expect(screen.queryByText('Card declined')).toBeNull();
    });

    it('recovers from a thrown error without a message', async () => {
        confirmCard.mockRejectedValue({});
        show();

        await payByCard();

        expect(toast.error).toHaveBeenCalledWith('Failed to place order');
        expect(payButton().disabled).toBe(false);
    });

    it('unregisters its submit function when it closes', () => {
        const { submitRef, unmount } = show();
        expect(submitRef.current).toBeTypeOf('function');

        unmount();

        expect(submitRef.current).toBeNull();
    });
});

describe('order refused by the backend', () => {
    const refuse = async (response: object | undefined, cart: object = {}) => {
        placeOrder.mockResolvedValue(response as any);
        const view = show({ cart });
        await payByCard();
        expect(confirmCard).not.toHaveBeenCalled();
        return view;
    };
    const coupon = { appliedCoupon: 'SAVE', discountAmount: 5, totalAfterDiscount: 20 };

    it.each([
        ['the server message', { success: false, message: 'Out of stock' }, 'Out of stock'],
        ['a default message', { success: false }, 'Order creation failed'],
        ['a missing client secret', { success: true, data: order }, 'Order creation failed'],
        ['no response', undefined, 'Order creation failed'],
    ])('shows %s', async (_name, response, message) => {
        await refuse(response);

        shows(message);
    });

    it('CART_CHANGED: takes the new prices and coupon and re-quotes shipping', async () => {
        const { store } = await refuse({
            success: false,
            code: 'CART_CHANGED',
            message: 'Prices changed',
            cart: {
                items: [{ productId: PRODUCT, name: 'Oil XL', price: 14, qty: 2 }],
                subtotal: 33,
                coupon: { couponCode: 'SAVE', discountAmount: 3, freeShippingAmount: 0, totalAfterDiscount: 30 },
                totalAmount: 30,
            },
        }, coupon);

        shows('Prices changed');
        expect(store.getState().cart.items[0]).toMatchObject({ price: 14, name: 'Oil XL' });
        expect(store.getState().cart).toMatchObject({ discountAmount: 3, totalAfterDiscount: 30 });
        expect(refreshShipping).toHaveBeenCalledOnce();
    });

    it('CART_CHANGED without a cart leaves the cart alone', async () => {
        const { store } = await refuse({ success: false, code: 'CART_CHANGED', message: 'Changed' });

        expect(store.getState().cart.items).toEqual(items);
        expect(refreshShipping).toHaveBeenCalledOnce();
    });

    it('COUPON_INVALID: removes the coupon and says so', async () => {
        const { store } = await refuse({ success: false, code: 'COUPON_INVALID', message: 'Coupon expired' }, coupon);

        shows('Coupon expired. The coupon has been removed: please check the new total and place your order again.');
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
    });

    it.each([
        ['product id', { productId: 'line-2' }],
        ['position', { itemIndex: 1 }],
    ])('ITEM_UNAVAILABLE: removes the item found by %s', async (_name, found) => {
        const { store } = await refuse({ success: false, code: 'ITEM_UNAVAILABLE', ...found });

        shows('Soap is no longer available and has been removed from your cart. Please check your order and try again.');
        expect(store.getState().cart.items.map(item => item.id)).toEqual(['line-1']);
    });

    // Suspected bug: the backend knows products by productId, but the lookup compares
    // it with the line id, so only the itemIndex fallback finds this item.
    it('ITEM_UNAVAILABLE: currently does not match a line by its productId', async () => {
        const { store } = await refuse({ success: false, code: 'ITEM_UNAVAILABLE', productId: PRODUCT, message: 'Unavailable' });

        shows('Unavailable');
        expect(store.getState().cart.items).toHaveLength(2);
    });
});

describe('KlarnaPaymentForm', () => {
    const klarna = (options: ShowOptions = {}) => show({ Form: KlarnaPaymentForm, ...options });
    const pageShow = (persisted: boolean) =>
        act(() => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted })); });

    it('cannot pay before Stripe has loaded', async () => {
        stripeMock.stripe = null;
        const { submitRef } = klarna();

        expect(payButton().disabled).toBe(true);
        await act(async () => submitRef.current?.());
        expect(placeOrder).not.toHaveBeenCalled();
    });

    it('saves the checkout and sends the customer to Klarna', async () => {
        const { store, submitRef } = klarna({ props: { newsletter: true }, cart: { appliedCoupon: 'SAVE', discountAmount: 5 } });

        await click();

        expect(placeOrder.mock.calls[0][0]).toMatchObject({ paymentMethod: 'klarna' });
        expect(confirmKlarna).toHaveBeenCalledWith('secret_1', expect.objectContaining({
            return_url: `${window.location.origin}/checkout/order-received/order%201`,
        }));
        expect(pendingKlarnaCheckout.load()).toMatchObject({
            order, clientSecret: 'secret_1', billingAddress: billing, shippingAddress: shipping,
            newsletter: true, createAccount: false, coupon: { couponCode: 'SAVE', discountAmount: 5 },
        });
        // The cart is kept until the payment is confirmed
        expect(store.getState().cart.items).toHaveLength(2);
        expect(payButton().textContent).toBe('Redirecting to Klarna...');
        expect(payButton().disabled).toBe(true);
        await act(async () => submitRef.current?.());
        expect(confirmKlarna).toHaveBeenCalledOnce();
    });

    it('can be used again when the page is restored with the Back button', async () => {
        klarna();
        await click();

        pageShow(false);
        expect(payButton().disabled).toBe(true);
        pageShow(true);

        expect(payButton().disabled).toBe(false);
        expect(payButton().textContent).toBe('Pay with Klarna');
    });

    it.each([
        [{ message: 'Klarna unavailable' }, 'Klarna unavailable'],
        [{}, 'Klarna payment failed'],
    ])('shows a Stripe error and pays the same order on retry (%j)', async (error, message) => {
        confirmKlarna.mockResolvedValueOnce({ error });
        klarna();

        await click();
        shows(message);
        expect(payButton().disabled).toBe(false);
        await click();

        expect(placeOrder).toHaveBeenCalledOnce();
        expect(confirmKlarna).toHaveBeenCalledTimes(2);
    });

    it('pays the order of an earlier attempt in this tab after a reload', async () => {
        confirmKlarna.mockResolvedValueOnce({ error: {} });
        klarna();
        await click();
        cleanup();

        klarna();
        await click();

        expect(placeOrder).toHaveBeenCalledOnce();
        expect(confirmKlarna.mock.calls[1][0]).toBe('secret_1');
    });

    it('creates a new order when the details changed since the earlier attempt', async () => {
        klarna();
        await click();
        cleanup();

        klarna({ props: { shippingAmount: 20 } });
        await click();

        expect(placeOrder).toHaveBeenCalledTimes(2);
    });

    it('saves nothing when the order is refused', async () => {
        placeOrder.mockResolvedValue({ success: false, message: 'Nope' });
        klarna();

        await click();

        shows('Nope');
        expect(confirmKlarna).not.toHaveBeenCalled();
        await waitFor(() => expect(payButton().disabled).toBe(false));
        expect(pendingKlarnaCheckout.load()).toBeNull();
    });
});

describe('PaymentForms: tax', () => {
    it('creates no order while tax is still being calculated', async () => {
        show({ props: { taxAmount: null } });

        await payByCard();

        shows('Tax is still being calculated. Please try again in a moment.');
        expect(placeOrder).not.toHaveBeenCalled();
    });
});
