import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import OrderDetails from './OrderDetails';

afterEach(cleanup);

const address = {
    name: 'Jane Doe', address: '1 Main St', city: 'Victoria', state: 'BC',
    zip: 'V9B', country: 'CA', phone: '250', email: 'j@x.ca',
};
const order = {
    _id: 'o1', status: 'processing', totalAmount: 45.5, shippingAmount: 0,
    shippingAddress: address, billingAddress: { ...address, name: 'Bill Payer' },
    items: [
        { _id: 'i1', productName: 'Lotion', price: 10, qty: 2 },
        { _id: 'i2', name: 'Serum', price: 25.5, qty: 1 },
    ],
};
const open = (value?: object) => renderWithProviders(<OrderDetails />, {
    route: { pathname: '/my-account/orders/o1', state: value && { order: value } },
});

describe('OrderDetails', () => {
    it('shows a fallback without order data and goes back to the list', () => {
        open();

        expect(screen.getByText('No order data found.')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Back to Orders' }));
        expect(screen.getByTestId('location').textContent).toBe('/my-account/orders');
    });

    it('shows the summary, addresses and line totals', () => {
        const { container } = open(order);

        expect(screen.getByText('Order #o1')).toBeTruthy();
        expect(screen.getByText('Status: processing')).toBeTruthy();
        expect(screen.getByText('Total: $45.50 for 2 items')).toBeTruthy();
        expect(container.querySelector('.shipping-address')?.textContent).toContain('Jane Doe1 Main St, Victoria, BC V9BCA250 | j@x.ca');
        expect(container.querySelector('.billing-address')?.textContent).toContain('Bill Payer');
        const rows = [...container.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent));
        expect(rows).toEqual([
            ['Lotion', '$10.00', '2', '$20.00'],
            ['Serum', '$25.50', '1', '$25.50'],
        ]);
    });

    it('uses the singular for one item', () => {
        open({ ...order, items: [order.items[0]] });
        expect(screen.getByText('Total: $45.50 for 1 item')).toBeTruthy();
    });

    it.each([null, ''])('tolerates a missing address (%j)', (empty) => {
        const { container } = open({ ...order, shippingAddress: empty, billingAddress: empty });

        expect(container.querySelector('.shipping-address p')?.textContent).toBe(', ,   | ');
        expect(container.querySelector('.billing-address p')?.textContent).toBe(', ,   | ');
    });

    it('hides the shipping line when nothing was charged', () => {
        open(order);
        expect(screen.queryByText(/^Shipping:/)).toBeNull();
    });

    it.each([
        ['the full amount', 15, undefined, 'Shipping: $15.00'],
        ['the amount left after a partial waiver', 15, { freeShippingAmount: 5 }, 'Shipping: $10.00'],
        ['Free when fully waived', 15, { freeShippingAmount: 15 }, 'Shipping: Free'],
    ])('shows %s', (_label, shippingAmount, coupon, text) => {
        open({ ...order, shippingAmount, coupon });
        expect(screen.getByText(text)).toBeTruthy();
    });
});

describe('OrderDetails: tax', () => {
    it('shows the tax only when some was charged', () => {
        open({ ...order, taxAmount: 5.85 });
        expect(screen.getByText('Tax: $5.85')).toBeTruthy();
        cleanup();

        open({ ...order, taxAmount: 0 });
        expect(screen.queryByText(/^Tax:/)).toBeNull();
    });
});
