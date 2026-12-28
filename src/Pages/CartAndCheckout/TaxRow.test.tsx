import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TaxRow from './TaxRow';

const show = (quote: Parameters<typeof TaxRow>[0]['quote'], error: string | null = null, onRetry = () => {}) =>
    render(<table><tbody><TaxRow quote={quote} error={error} onRetry={onRetry} /></tbody></table>);
const rows = () => [...document.querySelectorAll('.tax-total')].map(row => row.textContent);
const quote = (taxes: { name: string; rate: number; amount: number }[]) =>
    ({ taxAmount: taxes.reduce((sum, tax) => sum + tax.amount, 0), taxRate: null, taxProvince: null, taxes });

afterEach(cleanup);

describe('TaxRow', () => {
    it('shows one line per tax', () => {
        show(quote([{ name: 'GST', rate: 5, amount: 1 }, { name: 'QST', rate: 9.975, amount: 2 }]));

        expect(rows()).toEqual(['GST (5%)$1.00', 'QST (9.975%)$2.00']);
    });

    it('is hidden when nothing is taxed', () => {
        show(quote([]));

        expect(rows()).toEqual([]);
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
