import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import PaymentMethods from './PaymentMethods';

afterEach(cleanup);

describe('PaymentMethods', () => {
    it('shows that nothing is saved', () => {
        renderWithProviders(<PaymentMethods />);
        expect(document.querySelector('[role="status"]')!.textContent).toContain('No payment methods saved yet.');
    });

    // There is no add-card screen: the button only opens the shop
    it('"Add payment method" opens the shop', () => {
        renderWithProviders(<PaymentMethods />);
        fireEvent.click(screen.getByRole('button', { name: 'Add payment method' }));
        expect(screen.getByTestId('location').textContent).toBe('/shop');
    });
});
