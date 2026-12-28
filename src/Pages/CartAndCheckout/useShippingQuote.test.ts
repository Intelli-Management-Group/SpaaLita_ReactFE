import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getShippingQuote } from '../../Services/ProductRelatedServices';
import type { CartItem } from '../../store/cartSlice';
import { useShippingQuote } from './useShippingQuote';

vi.mock('../../Services/ProductRelatedServices', () => ({ getShippingQuote: vi.fn() }));

const request = vi.mocked(getShippingQuote);
const item = (id: string, extra: Partial<CartItem> = {}): CartItem => ({ id, name: id, price: 10, qty: 1, image: '', ...extra });
const quote = (amountDue: number) => ({ success: true, data: { shippingAmount: amountDue, freeShippingAmount: 0, amountDue } });

const use = (items: CartItem[], coupon?: string) =>
    renderHook(props => useShippingQuote(props.items, props.coupon), { initialProps: { items, coupon } });

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue(quote(25));
});
afterEach(cleanup);

describe('useShippingQuote', () => {
    it('does not ask for a quote for an empty cart', () => {
        const { result } = use([]);

        expect(request).not.toHaveBeenCalled();
        expect(result.current.quote).toBeNull();
    });

    it('quotes by product id, with the coupon', async () => {
        const { result } = use([item('line-1', { productId: 'p1' }), item('p2')], 'SAVE');

        await waitFor(() => expect(result.current.quote?.amountDue).toBe(25));
        expect(request).toHaveBeenCalledWith(['p1', 'p2'], 'SAVE');
    });

    it('does not ask again when only the quantity changes', async () => {
        const { result, rerender } = use([item('p1')]);
        await waitFor(() => expect(result.current.quote).not.toBeNull());

        rerender({ items: [item('p1', { qty: 5 })], coupon: undefined });

        expect(request).toHaveBeenCalledOnce();
    });

    it('drops the old quote and asks again when the cart changes', async () => {
        const { result, rerender } = use([item('p1')]);
        await waitFor(() => expect(result.current.quote).not.toBeNull());
        request.mockResolvedValue(quote(0));

        rerender({ items: [item('giftcard')], coupon: undefined });

        expect(result.current.quote).toBeNull();
        await waitFor(() => expect(result.current.quote?.amountDue).toBe(0));
    });

    it('ignores a late answer for an earlier cart', async () => {
        let answerFirst: (value: ReturnType<typeof quote>) => void = () => {};
        request.mockReturnValueOnce(new Promise(resolve => { answerFirst = resolve; }));
        const { result, rerender } = use([item('p1')]);

        rerender({ items: [item('p2')], coupon: undefined });
        await waitFor(() => expect(result.current.quote?.amountDue).toBe(25));
        await act(async () => answerFirst(quote(99)));

        expect(result.current.quote?.amountDue).toBe(25);
    });

    it.each([
        ['the message from the server', () => request.mockResolvedValue({ success: false, message: 'Server down' }), 'Server down'],
        ['a default message', () => request.mockResolvedValue({ success: false }), 'Unable to calculate shipping.'],
        ['a thrown error', () => request.mockRejectedValue(new Error('Network Error')), 'Network Error'],
    ])('reports %s', async (_name, fail, message) => {
        fail();
        const { result } = use([item('p1')]);

        await waitFor(() => expect(result.current.error).toBe(message));
        expect(result.current.quote).toBeNull();
    });

    it('can retry after a failure', async () => {
        request.mockResolvedValueOnce({ success: false, message: 'Server down' });
        const { result } = use([item('p1')]);
        await waitFor(() => expect(result.current.error).toBe('Server down'));

        act(() => result.current.refreshShipping());

        await waitFor(() => expect(result.current.quote?.amountDue).toBe(25));
        expect(result.current.error).toBeNull();
    });
});

describe('useShippingQuote: failures without a message', () => {
    it('ignores a late failure for an earlier cart', async () => {
        let rejectFirst: (error: Error) => void = () => {};
        request.mockReturnValueOnce(new Promise((_resolve, reject) => { rejectFirst = reject; }));
        const { result, rerender } = use([item('p1')]);

        rerender({ items: [item('p2')], coupon: undefined });
        await waitFor(() => expect(result.current.quote?.amountDue).toBe(25));
        await act(async () => rejectFirst(new Error('late')));

        expect(result.current.error).toBeNull();
    });

    it('uses a default message for a thrown value that is not an Error', async () => {
        request.mockRejectedValue('boom');
        const { result } = use([item('p1')]);

        await waitFor(() => expect(result.current.error).toBe('Unable to calculate shipping.'));
    });
});
