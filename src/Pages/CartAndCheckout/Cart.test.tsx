import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyCoupon, getShippingQuote } from '../../Services/ProductRelatedServices';
import { removeCoupon, type CartItem } from '../../store/cartSlice';
import { renderWithProviders } from '../../test/utils';
import Cart from './Cart';

vi.mock('../../Services/ProductRelatedServices', () => ({ applyCoupon: vi.fn(), getShippingQuote: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const apply = vi.mocked(applyCoupon);
const quoteRequest = vi.mocked(getShippingQuote);

const item = (id: string, extra: Partial<CartItem> = {}): CartItem =>
    ({ id, name: `Item ${id}`, price: 10, qty: 1, image: `${id}.png`, ...extra });
const quote = (amountDue: number, shippingAmount = amountDue) =>
    ({ success: true, data: { shippingAmount, freeShippingAmount: shippingAmount - amountDue, amountDue } });
const couponData = (extra: object = {}) =>
    ({ couponCode: 'SAVE', discountAmount: 5, freeShippingAmount: 0, totalAfterDiscount: 15, ...extra });

const show = (items: CartItem[] = [item('a', { qty: 2 })], cart: object = {}) =>
    renderWithProviders(<Cart />, { route: '/cart', state: { cart: { items, ...cart } } });

const text = (selector: string) => document.querySelector(selector)?.textContent;
const total = () => text('.order-total td');
const location = () => screen.getByTestId('location').textContent;
const couponInput = () => screen.getByLabelText('Enter coupon code') as HTMLInputElement;
const applyButton = () => screen.getByRole('button', { name: 'Apply coupon' }) as HTMLButtonElement;
const enterCoupon = (code: string) => {
    fireEvent.change(couponInput(), { target: { value: code } });
    fireEvent.click(applyButton());
};
const quantity = (name: string) => screen.getByLabelText(`Quantity for ${name}`, { selector: 'input' }) as HTMLInputElement;

beforeEach(() => {
    apply.mockReset();
    apply.mockResolvedValue({ success: true, data: couponData() });
    quoteRequest.mockReset();
    quoteRequest.mockResolvedValue(quote(25));
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.info).mockClear();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('Cart: empty', () => {
    it('says the cart is empty, asks for no quote and goes back to the shop', () => {
        show([]);

        expect(screen.getByText('Your cart is currently empty.')).toBeTruthy();
        expect(quoteRequest).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Return to shop' }));
        expect(location()).toBe('/shop');
    });

    it('drops a coupon left over on an empty cart', async () => {
        const { store } = show([], { appliedCoupon: 'SAVE', discountAmount: 5 });

        await waitFor(() => expect(store.getState().cart.appliedCoupon).toBeUndefined());
        expect(store.getState().cart.discountAmount).toBe(0);
    });
});

describe('Cart: lines and totals', () => {
    it('shows each line, the subtotal, shipping and the total', async () => {
        show([item('a', { price: 12.5, qty: 2 }), item('b', { price: 3 })]);

        await waitFor(() => expect(total()).toBe('$53.00'));
        const [first, second] = document.querySelectorAll('.cart_item');
        expect(first.querySelector('.product-price')?.textContent).toBe('$12.50');
        expect(first.querySelector('.product-subtotal')?.textContent).toBe('$25.00');
        expect(second.querySelector('.product-subtotal')?.textContent).toBe('$3.00');
        expect(screen.getByAltText('Item a').getAttribute('src')).toBe('a.png');
        expect(text('.cart-subtotal td')).toBe('$28.00');
        expect(text('.cart-shipping td')).toBe('$25.00');
        expect(document.querySelector('.cart-discount')).toBeNull();
    });

    it('charges no shipping when the backend quotes 0 (gift cards only)', async () => {
        quoteRequest.mockResolvedValue(quote(0));
        show([item('gift', { price: 50, productId: 'giftcard-1' })]);

        await waitFor(() => expect(document.querySelector('.cart-shipping')).toBeNull());
        expect(quoteRequest).toHaveBeenCalledWith(['giftcard-1'], '');
        expect(total()).toBe('$50.00');
    });

    it('leaves shipping out of the total while it is calculated', () => {
        quoteRequest.mockReturnValue(new Promise(() => {}));
        show();

        expect(text('.cart-shipping td')).toBe('Calculating…');
        expect(total()).toBe('$20.00');
    });

    it('shows a quote failure and retries it', async () => {
        quoteRequest.mockResolvedValueOnce({ success: false, message: 'Server down' });
        show();

        fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

        await waitFor(() => expect(total()).toBe('$45.00'));
        expect(quoteRequest).toHaveBeenCalledTimes(2);
    });

    it('takes the discount off and shows free shipping', async () => {
        quoteRequest.mockResolvedValue(quote(0, 25));
        show(undefined, { appliedCoupon: 'SHIPFREE', discountAmount: 4 });

        await waitFor(() => expect(text('.cart-shipping td')).toBe('Free'));
        expect(text('.cart-discount td')).toBe('-4.00');
        expect(total()).toBe('$16.00');
        expect(quoteRequest).toHaveBeenCalledWith(['a'], 'SHIPFREE');
    });

    it('never lets a large discount reduce the shipping charge', async () => {
        show(undefined, { appliedCoupon: 'BIG', discountAmount: 500 });

        await waitFor(() => expect(total()).toBe('$25.00'));
    });

    it('goes to the checkout', () => {
        show();

        fireEvent.click(screen.getByRole('button', { name: 'Proceed to checkout' }));

        expect(location()).toBe('/checkout');
    });
});

describe('Cart: quantity', () => {
    it.each(['1', '5', '99'])('stores a quantity of %s and updates the totals', async value => {
        const { store } = show();

        fireEvent.change(quantity('Item a'), { target: { value } });

        expect(store.getState().cart.items[0].qty).toBe(Number(value));
        expect(text('.cart-subtotal td')).toBe(`$${(10 * Number(value)).toFixed(2)}`);
    });

    it.each(['0', '-1', '100', ''])('ignores a quantity of "%s"', value => {
        const { store } = show();

        fireEvent.change(quantity('Item a'), { target: { value } });

        expect(store.getState().cart.items[0].qty).toBe(2);
        expect(quantity('Item a').value).toBe('2');
    });

    it('does not submit (reload) the cart form', () => {
        show();

        expect(fireEvent.submit(document.querySelector('form')!)).toBe(false);
    });
});

describe('Cart: removing', () => {
    const open = (name: string) => fireEvent.click(screen.getByRole('button', { name: `Remove ${name} from cart` }));
    const dialogButton = (name: string) => within(screen.getByRole('dialog')).getByRole('button', { name });

    it('removes a line only after confirmation', async () => {
        const { store } = show([item('a'), item('b')]);

        open('Item a');
        expect(store.getState().cart.items).toHaveLength(2);
        fireEvent.click(dialogButton('Remove'));

        expect(store.getState().cart.items.map(line => line.id)).toEqual(['b']);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it.each([
        ['Cancel', () => fireEvent.click(dialogButton('Cancel'))],
        ['Escape', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
    ])('keeps the line on %s', async (_name, dismiss) => {
        const { store } = show();

        open('Item a');
        dismiss();

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(store.getState().cart.items).toHaveLength(1);
    });

    it('removing the last line empties the cart and drops the coupon', async () => {
        const { store } = show([item('a')], { appliedCoupon: 'SAVE', discountAmount: 5 });

        open('Item a');
        fireEvent.click(dialogButton('Remove'));

        expect(await screen.findByText(/Your cart is currently empty/)).toBeTruthy();
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
    });
});

describe('Cart: applying a coupon', () => {
    it('cannot apply a blank code', () => {
        show();

        expect(applyButton().disabled).toBe(true);
        fireEvent.change(couponInput(), { target: { value: '   ' } });
        expect(applyButton().disabled).toBe(true);
        expect(apply).not.toHaveBeenCalled();
    });

    it('sends the trimmed code with the cart and stores the discount', async () => {
        const { store } = show([item('line', { productId: 'p1', category: 'oils', qty: 2 })]);

        enterCoupon('  SAVE ');

        await waitFor(() => expect(store.getState().cart.appliedCoupon).toBe('SAVE'));
        expect(apply).toHaveBeenCalledWith({
            couponCode: 'SAVE',
            cartItems: [{ productId: 'p1', price: 10, qty: 2, category: 'oils' }],
            shippingAmount: 0,
        });
        expect(store.getState().cart).toMatchObject({ discountAmount: 5, totalAfterDiscount: 15 });
        expect(toast.success).toHaveBeenCalledWith('Coupon applied successfully!');
        expect(screen.getByText('SAVE').closest('.applied-coupon')).toBeTruthy();
        expect(text('.cart-discount td')).toBe('-5.00');
    });

    it('shows the server success message', async () => {
        apply.mockResolvedValue({ success: true, message: 'Nice!', data: couponData() });
        show();

        enterCoupon('SAVE');

        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Nice!'));
    });

    it('is disabled while applying', async () => {
        apply.mockReturnValue(new Promise(() => {}));
        show();

        enterCoupon('SAVE');

        expect(applyButton().textContent).toBe('Applying...');
        expect(applyButton().disabled).toBe(true);
    });

    it.each([
        ['the server message', () => apply.mockResolvedValue({ success: false, message: 'Expired' }), 'Expired'],
        ['a default for a refusal', () => apply.mockResolvedValue({ success: false }), 'Failed to apply coupon'],
        ['the response body of a thrown error', () => apply.mockRejectedValue({ response: { data: { message: 'Bad code' } } }), 'Bad code'],
        ['a thrown error message', () => apply.mockRejectedValue(new Error('Network Error')), 'Network Error'],
        ['a default for an empty error', () => apply.mockRejectedValue({}), 'Error applying coupon'],
    ])('reports %s and applies nothing', async (_name, fail, message) => {
        fail();
        const { store } = show();

        enterCoupon('NOPE');

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
        expect(applyButton().disabled).toBe(false);
    });

    it('removes an applied coupon', () => {
        const { store } = show(undefined, { appliedCoupon: 'SAVE', discountAmount: 5 });

        fireEvent.click(screen.getByRole('button', { name: 'Remove coupon' }));

        expect(store.getState().cart.appliedCoupon).toBeUndefined();
        expect(total()).toBe('$20.00');
        expect(couponInput().value).toBe('SAVE');
    });
});

describe('Cart: re-checking the coupon after cart changes', () => {
    const withCoupon = () => show(undefined, { appliedCoupon: 'SAVE', discountAmount: 2 });
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    beforeEach(() => {
        vi.useFakeTimers();
    });

    it('waits 500ms, then stores the new discount', async () => {
        const { store } = withCoupon();

        await wait(499);
        expect(apply).not.toHaveBeenCalled();
        await wait(1);

        expect(apply).toHaveBeenCalledOnce();
        expect(store.getState().cart.discountAmount).toBe(5);
    });

    it('sends only the last of quick quantity changes', async () => {
        withCoupon();

        fireEvent.change(quantity('Item a'), { target: { value: '3' } });
        await wait(300);
        fireEvent.change(quantity('Item a'), { target: { value: '4' } });
        await wait(500);

        expect(apply).toHaveBeenCalledOnce();
        expect(apply.mock.calls[0][0]).toMatchObject({ couponCode: 'SAVE', cartItems: [{ qty: 4 }] });
    });

    it.each([
        ['the server message', () => apply.mockResolvedValue({ success: false, message: 'Minimum not met' }), 'Minimum not met'],
        ['a default for a refusal', () => apply.mockResolvedValue({ success: false }), 'Coupon no longer valid'],
        ['the response body of a thrown error', () => apply.mockRejectedValue({ response: { data: { message: 'Gone' } } }), 'Gone'],
        ['a default for a thrown error', () => apply.mockRejectedValue(new Error('x')), 'Error updating coupon'],
    ])('removes the coupon with %s', async (_name, fail, message) => {
        fail();
        const { store } = withCoupon();

        await wait(500);

        expect(toast.error).toHaveBeenCalledWith(message);
        expect(store.getState().cart.appliedCoupon).toBeUndefined();
    });

    // Suspected bug: only the timer is cancelled, not a request already sent, so
    // its late answer puts back a coupon the customer has just removed.
    it('currently re-applies a removed coupon when an earlier re-check answers late', async () => {
        let answer: (value: any) => void = () => {};
        apply.mockReturnValue(new Promise(resolve => { answer = resolve; }));
        const { store } = withCoupon();
        await wait(500);

        act(() => { store.dispatch(removeCoupon()); });
        await act(async () => answer({ success: true, data: couponData() }));

        expect(store.getState().cart.appliedCoupon).toBe('SAVE');
    });
});
