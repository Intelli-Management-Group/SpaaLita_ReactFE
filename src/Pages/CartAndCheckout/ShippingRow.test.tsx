import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ShippingRow from './ShippingRow';

const show = (quote: Parameters<typeof ShippingRow>[0]['quote'], error: string | null = null, onRetry = () => {}) =>
    render(<table><tbody><ShippingRow quote={quote} error={error} onRetry={onRetry} /></tbody></table>);

afterEach(cleanup);

describe('ShippingRow', () => {
    it('is hidden when nothing is shipped (e.g. only gift cards)', () => {
        show({ shippingAmount: 0, freeShippingAmount: 0, amountDue: 0 });

        expect(screen.queryByText('Shipping')).toBeNull();
    });

    it('shows the amount due', () => {
        show({ shippingAmount: 25, freeShippingAmount: 0, amountDue: 25 });

        expect(screen.getByText('$25.00')).toBeTruthy();
    });

    it('shows Free when a coupon waives shipping', () => {
        show({ shippingAmount: 25, freeShippingAmount: 25, amountDue: 0 });

        expect(screen.getByText('Free')).toBeTruthy();
    });

    it('shows that it is calculating', () => {
        show(null);

        expect(screen.getByText('Calculating…')).toBeTruthy();
    });

    it('shows an error with a retry button', () => {
        const retry = vi.fn();
        show(null, 'No connection', retry);

        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

        expect(screen.getByRole('alert').textContent).toBe('No connection');
        expect(retry).toHaveBeenCalledOnce();
    });
});
