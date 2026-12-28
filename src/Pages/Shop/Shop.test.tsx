import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import Shop from './Shop';
import { getAllProducts, getProductCategories } from '../../Services/ProductRelatedServices';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../Services/ProductRelatedServices', () => ({ getAllProducts: vi.fn(), getProductCategories: vi.fn() }));

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAllProducts).mockResolvedValue({
        success: true,
        data: [{ _id: 'p1', productName: 'Serum', status: 'active', price: 30, productImages: [] }],
    });
    vi.mocked(getProductCategories).mockResolvedValue({
        success: true,
        data: [{ _id: 'c1', name: 'Skin', slug: 'skin', count: 1, children: [] }],
    });
});
afterEach(cleanup);

const setup = async (route = '/shop') => {
    const view = renderWithProviders(<Shop />, { route });
    await act(async () => {});
    return view;
};

describe('Shop page', () => {
    it('loads 15 products per page and the product categories', async () => {
        await setup();
        expect(getAllProducts).toHaveBeenCalledWith(1, 15, 'menu_order', undefined);
        expect(getProductCategories).toHaveBeenCalled();
        expect(screen.getByText('Serum')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'All Products' })).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Skin' })).toBeTruthy();
    });

    it('uses the "image not found" picture as fallback', async () => {
        await setup();
        expect(screen.getByAltText('Serum').getAttribute('src')).toContain('productImageNotFound');
    });

    it('adds a product to the cart', async () => {
        const { store } = await setup();
        fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
        expect(store.getState().cart.items).toMatchObject([{ id: 'p1', price: 30, qty: 1 }]);
    });

    it('opens a product as coming from the shop', async () => {
        await setup();
        fireEvent.click(screen.getByText('Serum'));
        expect(screen.getByTestId('location').textContent).toBe('/product/p1');
    });

    it('filters by the category in the URL', async () => {
        await setup('/shop?category=c1');
        expect(getAllProducts).toHaveBeenCalledWith(1, 15, 'menu_order', 'c1');
    });

    it('shows the service error', async () => {
        vi.mocked(getAllProducts).mockResolvedValue({ success: false, message: 'Failed to fetch products' });
        await setup();
        expect(document.querySelector('.woocommerce-info')?.textContent).toBe('Failed to fetch products');
    });
});
