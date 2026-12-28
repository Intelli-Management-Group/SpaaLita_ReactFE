import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import RelatedProducts, { type RelatedProduct } from './RelatedProducts';

afterEach(cleanup);

const oil: RelatedProduct = { id: '1', slug: '1', productName: 'Oil', price: 12.5, image: '/oil.jpg', alt: 'Oil bottle', srcSet: '/oil@2x.jpg 2x' };
const balm: RelatedProduct = { id: '2', slug: '2', productName: 'Balm', price: '9', image: '', alt: '' };

const setup = (products: RelatedProduct[]) => {
    const onProductClick = vi.fn();
    const cartClick = vi.fn();
    const view = render(<RelatedProducts products={products} onProductClick={onProductClick} cartClick={cartClick} />);
    return { ...view, onProductClick, cartClick };
};

describe('RelatedProducts', () => {
    it('renders nothing when there are no products', () => {
        expect(setup([]).container.innerHTML).toBe('');
        cleanup();
        expect(setup(undefined as unknown as RelatedProduct[]).container.innerHTML).toBe('');
    });

    it('formats numeric prices and shows string prices as they are', () => {
        const { container } = setup([oil, balm]);
        expect(Array.from(container.querySelectorAll('bdi'), el => el.textContent)).toEqual(['$12.50', '$9']);
    });

    it('uses image, alt and srcSet, with fallbacks', () => {
        setup([oil, balm]);
        const first = screen.getByAltText('Oil bottle');
        expect(first.getAttribute('src')).toBe('/oil.jpg');
        expect(first.getAttribute('srcset')).toBe('/oil@2x.jpg 2x');
        const second = screen.getByAltText('Balm');
        expect(second.getAttribute('src')).toBe('/images/not-found.png');
        expect(second.hasAttribute('srcset')).toBe(false);
    });

    it('opens a product from its image or title', () => {
        const { onProductClick, cartClick } = setup([oil]);
        fireEvent.click(screen.getByAltText('Oil bottle'));
        fireEvent.click(screen.getByText('Oil'));
        expect(onProductClick.mock.calls).toEqual([[oil], [oil]]);
        expect(cartClick).not.toHaveBeenCalled();
    });

    it('adds to cart without opening the product', () => {
        const { onProductClick, cartClick } = setup([oil, balm]);
        fireEvent.click(screen.getAllByRole('button', { name: 'Add to cart' })[1]);
        expect(cartClick).toHaveBeenCalledWith(balm);
        expect(onProductClick).not.toHaveBeenCalled();
    });
});
