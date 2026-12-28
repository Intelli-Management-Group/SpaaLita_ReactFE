import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import ProductCatalog from './ProductCatalog';
import type { ApiResponse } from '../../Services/api';
import { CART_MESSAGE_TIMEOUT } from '../../utils/constants';
import { renderWithProviders } from '../../test/utils';

const item = (_id: string, extra: object = {}) =>
    ({ _id, productName: `Product ${_id}`, status: 'active', price: 10, productImages: [`/${_id}.jpg`], ...extra });

const ok = (data: unknown[] | undefined, pagination?: object): ApiResponse => ({ success: true, data, pagination });

const fetchItems = vi.fn<(page: number, limit: number, sort: string, category?: string) => Promise<ApiResponse>>();
const fetchCategories = vi.fn();

beforeEach(() => {
    fetchItems.mockReset().mockResolvedValue(ok([item('a'), item('b')]));
    fetchCategories.mockReset().mockResolvedValue({
        success: true,
        data: [{ _id: 'c1', name: 'Oils', slug: 'oils', count: 1, children: [] }],
    });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const flush = () => act(async () => {});

const setup = async (route = '/shop', source: 'shop' | 'giftCard' = 'shop') => {
    const view = renderWithProviders(
        <ProductCatalog
            source={source}
            fetchItems={fetchItems}
            fetchCategories={fetchCategories}
            allCategoriesLabel="All Products"
            itemPerPage={2}
            fallbackImage="/fallback.jpg"
        />,
        { route },
    );
    await flush();
    return view;
};

const names = () => Array.from(document.querySelectorAll('.product-title'), el => el.textContent);
const count = () => document.querySelector('.woocommerce-result-count')?.textContent;
const addButtons = () => screen.getAllByRole('button', { name: 'Add to cart' });
const sortBy = async (value: string) => {
    fireEvent.change(screen.getByRole('combobox'), { target: { value } });
    await flush();
};
const goToPage = async (label: string) => {
    fireEvent.click(screen.getByText(label, { selector: '.pagination-page' }));
    await flush();
};

describe('ProductCatalog', () => {
    it('shows neither results nor the empty message while loading', () => {
        fetchItems.mockReturnValue(new Promise(() => {}));
        renderWithProviders(
            <ProductCatalog source="shop" fetchItems={fetchItems} fetchCategories={fetchCategories}
                allCategoriesLabel="All" itemPerPage={2} fallbackImage="/f.jpg" />,
        );
        expect(document.querySelector('.woocommerce-info')).toBeNull();
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(names()).toEqual([]);
    });

    it('requests page 1 in recommended order and lists only active items', async () => {
        fetchItems.mockResolvedValue(ok([item('a'), item('b', { status: 'inactive' })]));
        await setup();
        expect(fetchItems).toHaveBeenCalledWith(1, 2, 'menu_order', undefined);
        expect(names()).toEqual(['Product a']);
    });

    it('passes the category from the URL', async () => {
        await setup('/shop?category=c1');
        expect(fetchItems).toHaveBeenCalledWith(1, 2, 'menu_order', 'c1');
    });

    it.each([
        [{ total: 1, page: 1, limit: 2, pages: 1 }, 'Showing the single result'],
        [{ total: 2, page: 1, limit: 2, pages: 1 }, 'Showing all 2 results'],
        [{ total: 5, page: 1, limit: 2, pages: 3 }, 'Showing 1–2 of 5 results'],
        [{ total: 5, page: 3, limit: 2, pages: 3 }, 'Showing 5–5 of 5 results'],
    ])('describes the result count for %o', async (pagination, text) => {
        fetchItems.mockResolvedValue(ok([item('a')], pagination));
        await setup();
        expect(count()).toBe(text);
    });

    it('counts the items when the response has no pagination', async () => {
        await setup();
        expect(count()).toBe('Showing all 2 results');
        expect(document.querySelector('.pagination-container')).toBeNull();
    });

    it.each([[[]], [undefined]])('shows the empty state for data %o', async data => {
        fetchItems.mockResolvedValue(ok(data));
        await setup();
        expect(document.querySelector('.woocommerce-info')?.textContent).toBe('No products were found matching your selection.');
        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it.each([
        ['Server is down', 'Server is down'],
        [undefined, 'Failed to load products'],
    ])('shows a failed response (%s)', async (message, expected) => {
        fetchItems.mockResolvedValue({ success: false, message });
        await setup();
        expect(document.querySelector('.woocommerce-info')?.textContent).toBe(expected);
    });

    it('shows "no products" rather than an error when the request throws', async () => {
        // Suspected bug: a rejected fetch is only logged, so the customer is told there is nothing to buy
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        fetchItems.mockRejectedValue(new Error('offline'));
        await setup();
        expect(log).toHaveBeenCalled();
        expect(document.querySelector('.woocommerce-info')?.textContent).toBe('No products were found matching your selection.');
    });

    it('clears an error after a later successful load', async () => {
        fetchItems.mockResolvedValueOnce({ success: false, message: 'Nope' });
        await setup();
        fireEvent.click(screen.getByRole('link', { name: 'Oils' }));
        await flush();
        expect(document.querySelector('.woocommerce-info')).toBeNull();
        expect(names()).toEqual(['Product a', 'Product b']);
    });

    it('shows regular, sale and imported prices', async () => {
        fetchItems.mockResolvedValue(ok([
            item('a', { regular_price: 20, sale_price: 15 }),
            item('b', { regular_price: '', price: '7.5' }),
        ]));
        await setup();
        expect(Array.from(document.querySelectorAll('.price'), el => el.textContent)).toEqual(['$15.00$20.00', '$7.50']);
        expect(document.querySelector('.sale-price')?.textContent).toBe('$15.00');
    });

    it('uses the fallback image when a product has none', async () => {
        fetchItems.mockResolvedValue(ok([item('a', { productImages: [] }), item('b')]));
        await setup();
        expect(screen.getByAltText('Product a').getAttribute('src')).toBe('/fallback.jpg');
        expect(screen.getByAltText('Product b').getAttribute('src')).toBe('/b.jpg');
    });

    it('adds the sale price to the cart and shows a message that times out', async () => {
        fetchItems.mockResolvedValue(ok([item('a', { regular_price: 20, sale_price: 15 })]));
        const { store } = await setup();
        vi.useFakeTimers();

        fireEvent.click(addButtons()[0]);
        fireEvent.click(addButtons()[0]);
        expect(store.getState().cart.items).toEqual([{ id: 'a', name: 'Product a', price: 15, image: '/a.jpg', qty: 2 }]);
        expect(screen.getByRole('alert').textContent).toContain('"Product a" has been added');

        act(() => {
            vi.advanceTimersByTime(CART_MESSAGE_TIMEOUT);
        });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('lets an earlier timer hide the message of a later add', async () => {
        // Suspected bug: timeouts are never cleared, so the second message disappears early
        await setup();
        vi.useFakeTimers();
        fireEvent.click(addButtons()[0]);
        act(() => {
            vi.advanceTimersByTime(CART_MESSAGE_TIMEOUT - 1000);
        });
        fireEvent.click(addButtons()[1]);
        expect(screen.getByRole('alert').textContent).toContain('Product b');
        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it.each([['image'], ['title']])('opens the product from its %s, with the list in router state', async part => {
        await setup();
        fireEvent.click(part === 'image' ? screen.getByAltText('Product b') : screen.getByText('Product b'));
        expect(screen.getByTestId('location').textContent).toBe('/product/b');
    });

    it('refetches with the chosen sort and offers every option', async () => {
        await setup();
        expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(
            ['Recommended', 'Popularity', 'Latest', 'Price: low to high', 'Price: high to low'],
        );
        await sortBy('date');
        expect(fetchItems).toHaveBeenLastCalledWith(1, 2, 'date', undefined);
    });

    it('does not submit the sort form', async () => {
        await setup();
        expect(fireEvent.submit(screen.getByRole('combobox').closest('form')!)).toBe(false);
    });

    it('re-sorts by list price, not by the sale price shown', async () => {
        // Suspected bug: the client sort overrides the server order and ignores sale_price
        fetchItems.mockResolvedValue(ok([
            item('cheap-on-sale', { price: 50, sale_price: 5 }),
            item('mid', { price: 10 }),
        ]));
        await setup();
        await sortBy('price');
        expect(names()).toEqual(['Product mid', 'Product cheap-on-sale']);
        await sortBy('price-desc');
        expect(names()).toEqual(['Product cheap-on-sale', 'Product mid']);
    });

    it('pages through results and returns to page 1 when sorting or filtering', async () => {
        fetchItems.mockImplementation(async page => ok([item(`p${page}`)], { total: 6, page, limit: 2, pages: 3 }));
        await setup();

        await goToPage('2');
        expect(fetchItems).toHaveBeenLastCalledWith(2, 2, 'menu_order', undefined);
        expect(names()).toEqual(['Product p2']);

        await sortBy('price');
        expect(fetchItems).toHaveBeenLastCalledWith(1, 2, 'price', undefined);

        await goToPage('3');
        fireEvent.click(screen.getByRole('link', { name: 'Oils' }));
        await flush();
        expect(fetchItems).toHaveBeenLastCalledWith(1, 2, 'price', 'c1');
    });

    it('ignores a slow response superseded by a newer one', async () => {
        let resolveSlow!: (value: ApiResponse) => void;
        fetchItems.mockReturnValueOnce(new Promise(r => { resolveSlow = r; }));
        await setup();
        fireEvent.click(screen.getByRole('link', { name: 'Oils' }));
        await flush();
        await act(async () => resolveSlow(ok([item('stale')])));
        expect(names()).toEqual(['Product a', 'Product b']);
    });

    it.each([['shop', true], ['giftCard', false]] as const)('indents the sidebar for %s: %s', async (source, indented) => {
        await setup('/shop', source);
        expect(document.querySelector('.catalog-categories--indented') !== null).toBe(indented);
    });
});
