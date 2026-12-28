import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import GiftCard from './GiftCard';
import { getAllGiftCard, getGiftCardCategories } from '../../Services/ProductRelatedServices';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../Services/ProductRelatedServices', () => ({ getAllGiftCard: vi.fn(), getGiftCardCategories: vi.fn() }));

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAllGiftCard).mockResolvedValue({
        success: true,
        data: [{ _id: 'g1', productName: 'Gift Card $100', status: 'active', price: 100 }],
    });
    vi.mocked(getGiftCardCategories).mockResolvedValue({
        success: true,
        data: [{ _id: 'c1', name: 'Birthday', slug: 'birthday', count: 1, children: [] }],
    });
});
afterEach(cleanup);

const setup = async (route = '/giftcard') => {
    const view = renderWithProviders(<GiftCard />, { route });
    await act(async () => {});
    return view;
};

describe('Gift Card page', () => {
    it('loads 15 gift cards per page and their categories, without an "all" entry', async () => {
        await setup();
        expect(getAllGiftCard).toHaveBeenCalledWith(1, 15, 'menu_order', undefined);
        expect(getGiftCardCategories).toHaveBeenCalled();
        expect(screen.getByText('Gift Card $100')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Birthday' })).toBeTruthy();
        expect(screen.queryByRole('link', { name: 'All Gift Cards' })).toBeNull();
    });

    it('uses the gift card placeholder image', async () => {
        await setup();
        expect(screen.getByAltText('Gift Card $100').getAttribute('src')).toContain('ezgif.com-gif-maker');
    });

    it('adds a gift card to the cart', async () => {
        const { store } = await setup();
        fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
        expect(store.getState().cart.items).toMatchObject([{ id: 'g1', price: 100, qty: 1 }]);
        expect(screen.getByRole('alert').textContent).toContain('Gift Card $100');
    });

    it('filters by the category in the URL', async () => {
        await setup('/giftcard?category=c1');
        expect(getAllGiftCard).toHaveBeenCalledWith(1, 15, 'menu_order', 'c1');
    });

    it('shows the empty state', async () => {
        vi.mocked(getAllGiftCard).mockResolvedValue({ success: true, data: [] });
        await setup();
        expect(document.querySelector('.woocommerce-info')?.textContent).toBe('No products were found matching your selection.');
    });
});
