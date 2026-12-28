import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTaxQuote } from '../../Services/ProductRelatedServices';
import type { CartItem } from '../../store/cartSlice';
import { useTaxQuote } from './useTaxQuote';

vi.mock('../../Services/ProductRelatedServices', () => ({ getTaxQuote: vi.fn() }));

const request = vi.mocked(getTaxQuote);
const item = (id: string, extra: Partial<CartItem> = {}): CartItem => ({ id, name: id, price: 10, qty: 1, image: '', ...extra });
const quote = (taxAmount: number) => ({ success: true, data: { taxAmount, taxRate: 13, taxProvince: 'ON', taxes: [] } });
const ontario = { state: 'ON', country: 'CA' };

const use = (items: CartItem[], coupon?: string) =>
    renderHook(props => useTaxQuote(props.items, props.coupon, props.address, props.address), {
        initialProps: { items, coupon, address: ontario },
    });

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue(quote(13));
});
afterEach(cleanup);

describe('useTaxQuote', () => {
    it('does not ask for a quote for an empty cart', () => {
        const { result } = use([]);

        expect(request).not.toHaveBeenCalled();
        expect(result.current).toMatchObject({ quote: null, error: null });
    });

    it('sends the lines, option, coupon and provinces', async () => {
        const { result } = use([item('line-1', { productId: 'p1', option: 'Large', qty: 2 }), item('p2')], 'SAVE');

        await waitFor(() => expect(result.current.quote?.taxAmount).toBe(13));
        expect(request).toHaveBeenCalledWith({
            items: [{ productId: 'p1', qty: 2, option: 'Large' }, { productId: 'p2', qty: 1 }],
            coupon: { code: 'SAVE' },
            shippingAddress: ontario,
            billingAddress: ontario,
        });
    });

    it('drops the old quote and asks again for another province', async () => {
        const { result, rerender } = use([item('p1')]);
        await waitFor(() => expect(result.current.quote).not.toBeNull());
        request.mockResolvedValue(quote(5));

        rerender({ items: [item('p1')], coupon: undefined, address: { state: 'AB', country: 'CA' } });

        expect(result.current.quote).toBeNull();
        await waitFor(() => expect(result.current.quote?.taxAmount).toBe(5));
    });

    it.each([
        ['answer', (settle: { resolve: (v: any) => void }) => settle.resolve(quote(99))],
        ['failure', (settle: { reject: (e: Error) => void }) => settle.reject(new Error('late'))],
    ])('ignores a late %s for an earlier cart', async (_name, finish) => {
        const settle = {} as { resolve: (v: any) => void; reject: (e: Error) => void };
        request.mockReturnValueOnce(new Promise((resolve, reject) => Object.assign(settle, { resolve, reject })));
        const { result, rerender } = use([item('p1')]);

        rerender({ items: [item('p2')], coupon: undefined, address: ontario });
        await waitFor(() => expect(result.current.quote?.taxAmount).toBe(13));
        await act(async () => finish(settle));

        expect(result.current.quote?.taxAmount).toBe(13);
        expect(result.current.error).toBeNull();
    });

    it.each([
        ['the message from the server', () => request.mockResolvedValue({ success: false, message: 'Server down' }), 'Server down'],
        ['a default message', () => request.mockResolvedValue({ success: false }), 'Unable to calculate tax.'],
        ['a thrown error', () => request.mockRejectedValue(new Error('Network Error')), 'Network Error'],
        ['a default for a thrown value', () => request.mockRejectedValue('boom'), 'Unable to calculate tax.'],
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

        act(() => result.current.refreshTax());

        await waitFor(() => expect(result.current.quote?.taxAmount).toBe(13));
        expect(result.current.error).toBeNull();
    });
});
