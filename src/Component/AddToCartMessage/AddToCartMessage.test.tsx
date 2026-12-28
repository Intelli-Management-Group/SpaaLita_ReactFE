import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import AddToCartMessage from './AddToCartMessage';
import { renderWithProviders } from '../../test/utils';

afterEach(cleanup);

const location = () => screen.getByTestId('location').textContent;

describe('AddToCartMessage', () => {
    it('announces the added item as an alert', () => {
        renderWithProviders(<AddToCartMessage itemTitle="Lavender Oil" />);
        expect(screen.getByRole('alert').textContent).toContain('"Lavender Oil" has been added to your cart.');
    });

    it('navigates to the cart by default', () => {
        renderWithProviders(<AddToCartMessage itemTitle="Oil" />);
        fireEvent.click(screen.getByRole('button', { name: 'View cart' }));
        expect(location()).toBe('/cart');
    });

    it('calls onViewCart instead of navigating when given', () => {
        const onViewCart = vi.fn();
        renderWithProviders(<AddToCartMessage itemTitle="Oil" onViewCart={onViewCart} />);
        fireEvent.click(screen.getByRole('button', { name: 'View cart' }));
        expect(onViewCart).toHaveBeenCalledTimes(1);
        expect(location()).toBe('/');
    });
});
