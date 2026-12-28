import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getUserOrder } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import Orders from './Orders';

vi.mock('../../Services/UserServices', () => ({ getUserOrder: vi.fn() }));

const request = vi.mocked(getUserOrder);
const order = (extra: object = {}) => ({
    _id: 'abcdef123456', status: 'pending', createdAt: '2026-03-15T12:00:00Z', totalAmount: 30,
    items: [{}, {}], ...extra,
});
const open = () => renderWithProviders(<Orders />, { route: '/my-account/orders' });
const url = () => screen.getByTestId('location').textContent;
const EMPTY = 'No order has been made yet.';

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: [order()] });
});
afterEach(cleanup);

describe('Orders', () => {
    // Current behaviour (bug): there is no loading state, so "no orders" shows while the request is pending
    it('shows the empty message while still loading', () => {
        request.mockReturnValue(new Promise(() => {}));
        open();
        expect(document.querySelector('[role="status"]')!.textContent).toContain(EMPTY);
    });

    it('requests the first page of ten and lists the orders', async () => {
        const { container } = open();

        await screen.findByRole('table');
        expect(request).toHaveBeenCalledWith(1, 10);
        const cells = [...container.querySelectorAll('tbody tr > *')].map(c => c.textContent?.trim());
        expect(cells).toEqual(['#123456', 'March 15, 2026', 'Pending', '$30.00 for 2 items', 'View']);
        expect(container.querySelector('.pagination-container')).toBeNull();
    });

    it('uses the singular for one item', async () => {
        request.mockResolvedValue({ success: true, data: [order({ items: [{}] })] });
        const { container } = open();

        await screen.findByRole('table');
        expect(container.querySelector('.woocommerce-orders-table__cell-order-total')?.textContent).toBe('$30.00 for 1 item');
    });

    it.each([
        ['the order number', () => screen.getByText('#123456')],
        ['the View button', () => screen.getByRole('button', { name: 'View' })],
    ])('opens the order from %s', async (_label, target) => {
        open();
        await screen.findByRole('table');

        fireEvent.click(target());

        expect(url()).toBe('/my-account/orders/abcdef123456');
    });

    it.each([
        ['an empty list', { success: true, data: [] }],
        ['no data', { success: true }],
    ])('shows the empty state for %s and links to the shop', async (_label, response) => {
        request.mockResolvedValue(response);
        open();
        await waitFor(() => expect(request).toHaveBeenCalled());

        expect(document.querySelector('[role="status"]')!.textContent).toContain(EMPTY);
        fireEvent.click(screen.getByRole('button', { name: 'Browse products' }));
        expect(url()).toBe('/shop');
    });

    it.each([
        ['the server message', { success: false, message: 'Session expired' }, 'Session expired'],
        ['a fallback message', { success: false }, 'Failed to load orders'],
    ])('shows %s on failure', async (_label, response, text) => {
        request.mockResolvedValue(response);
        open();
        expect((await screen.findByRole('alert')).textContent).toBe(text);
    });

    it.each([
        [new Error('boom'), 'boom'],
        [{}, 'Failed to load orders'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        open();
        expect((await screen.findByRole('alert')).textContent).toBe(text);
    });

    it('fetches another page from the pagination', async () => {
        request.mockImplementation(async (page) => ({
            success: true,
            data: [order({ _id: `page-${page}-order0${page}` })],
            pagination: { total: 20, page, limit: 10, totalPages: 2 },
        }));
        open();

        fireEvent.click(await screen.findByText('2', { selector: '.pagination-page' }));

        expect(await screen.findByText('#rder02')).toBeTruthy();
        expect(request).toHaveBeenLastCalledWith(2, 10);
    });

    // Current behaviour (bug): a failed page change is silent; the old page stays without an error
    it('keeps the old orders and hides the error when another page fails', async () => {
        request.mockImplementation(async (page) => page === 1
            ? { success: true, data: [order()], pagination: { total: 20, page: 1, limit: 10, totalPages: 2 } }
            : { success: false, message: 'Page failed' });
        open();

        fireEvent.click(await screen.findByText('2', { selector: '.pagination-page' }));
        await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

        expect(screen.getByText('#123456')).toBeTruthy();
        expect(screen.queryByText('Page failed')).toBeNull();
    });
});
