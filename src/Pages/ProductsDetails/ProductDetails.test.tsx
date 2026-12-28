import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import ProductDetails from './ProductDetails';
import {
    getGiftCardById,
    getGiftCardRelatedProducts,
    getProductById,
    getRelatedProducts,
} from '../../Services/ProductRelatedServices';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../Services/ProductRelatedServices', () => ({
    getProductById: vi.fn(),
    getGiftCardById: vi.fn(),
    getRelatedProducts: vi.fn(),
    getGiftCardRelatedProducts: vi.fn(),
}));

const product = (_id: string, extra: object = {}) => ({
    _id,
    productName: `Product ${_id}`,
    sku: `SKU-${_id}`,
    price: 25,
    productImages: [`/${_id}-1.jpg`, `/${_id}-2.jpg`],
    ...extra,
});

/** Product returned by the by-id services, keyed by id */
let catalogue: Record<string, object> = {};
const byId = async (id: string) => (catalogue[id] ? { success: true, data: catalogue[id] } : { success: false });

beforeEach(() => {
    vi.clearAllMocks();
    catalogue = { a: product('a'), b: product('b'), c: product('c') };
    vi.mocked(getProductById).mockImplementation(byId);
    vi.mocked(getGiftCardById).mockImplementation(byId);
    vi.mocked(getRelatedProducts).mockResolvedValue({ success: true, data: [] });
    vi.mocked(getGiftCardRelatedProducts).mockResolvedValue({ success: true, data: [] });
    window.scrollTo = vi.fn();
    // The description is rendered as <p><div>, which React warns about
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(cleanup);

const flush = () => act(async () => {});

const open = (id = 'a', state?: object) =>
    renderWithProviders(<ProductDetails />, { route: { pathname: `/product/${id}`, state }, path: '/product/:itemName' });

const setup = async (id = 'a', state?: object) => {
    const view = open(id, state);
    await flush();
    return view;
};

const list = ['a', 'b', 'c'].map(id => product(id));
const location = () => screen.getByTestId('location').textContent;
const title = () => document.querySelector('.product_title')?.textContent;
const breadcrumb = () => screen.getByRole('navigation', { name: 'Breadcrumb' });
const qty = () => screen.getByRole<HTMLInputElement>('spinbutton');
const addButton = () => document.querySelector<HTMLButtonElement>('button[name="add-to-cart"]')!;
const previousArrow = () => screen.queryByTestId('KeyboardBackspaceIcon');
const nextArrow = () => screen.queryByTestId('ArrowRightAltIcon');
const click = async (element: Element) => {
    fireEvent.click(element);
    await flush();
};

describe('ProductDetails loading and errors', () => {
    it('shows a loading message while fetching', () => {
        vi.mocked(getProductById).mockReturnValue(new Promise(() => {}));
        open();
        expect(screen.getByText('Loading product...')).toBeTruthy();
    });

    it.each([
        ['an unsuccessful response', async () => ({ success: false })],
        ['no data', async () => ({ success: true })],
        ['a rejected request', async () => { throw new Error('offline'); }],
    ])('shows "not found" for %s and returns to the shop', async (_name, implementation) => {
        vi.mocked(getProductById).mockImplementation(implementation);
        await setup();
        expect(screen.getByText('Product not found.')).toBeTruthy();
        await click(screen.getByRole('button', { name: 'Return to shop' }));
        expect(location()).toBe('/shop');
    });

    it('returns to the gift card page for a missing gift card', async () => {
        await setup('missing', { source: 'giftCard' });
        await click(screen.getByRole('button', { name: 'Return to shop' }));
        expect(location()).toBe('/giftcard');
    });

    it('shows the product from router state immediately', () => {
        vi.mocked(getProductById).mockReturnValue(new Promise(() => {}));
        open('a', { currentProduct: product('a') });
        expect(title()).toBe('Product a');
    });

    it('keeps the product from router state if the fetch fails', async () => {
        await setup('missing', { currentProduct: product('missing') });
        expect(title()).toBe('Product missing');
    });

    it('uses the products API for a direct link and scrolls to the top', async () => {
        await setup();
        expect(getProductById).toHaveBeenCalledWith('a');
        expect(getRelatedProducts).toHaveBeenCalledWith('a');
        expect(getGiftCardById).not.toHaveBeenCalled();
        expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('uses the gift card API when opened from the gift card page', async () => {
        await setup('a', { source: 'giftCard' });
        expect(getGiftCardById).toHaveBeenCalledWith('a');
        expect(getGiftCardRelatedProducts).toHaveBeenCalledWith('a');
        expect(getProductById).not.toHaveBeenCalled();
    });
});

describe('ProductDetails content', () => {
    it('shows name, SKU, price and the default short description', async () => {
        await setup();
        expect(title()).toBe('Product a');
        expect(screen.getByText('SKU:SKU-a')).toBeTruthy();
        expect(document.querySelector('.summary .price')?.textContent).toBe('$25.00');
        expect(screen.getByText(/Purchase one of our products securely online/)).toBeTruthy();
        expect(screen.queryByRole('tablist')).toBeNull();
    });

    it('shows the sale price, and HTML descriptions', async () => {
        catalogue.a = product('a', { sale_price: 20, short_description: '<em>Short</em>', description: '<strong>Long</strong>' });
        await setup();
        expect(document.querySelector('.summary .price')?.textContent).toBe('$20.00$25.00');
        expect(document.querySelector('.woocommerce-product-details__short-description em')?.textContent).toBe('Short');
        expect(screen.getByRole('tabpanel').querySelector('strong')?.textContent).toBe('Long');
    });

    it('switches the main image from a thumbnail', async () => {
        await setup();
        const main = () => document.querySelector('.main-product-image img')!.getAttribute('src');
        expect(main()).toBe('/a-1.jpg');
        await click(document.querySelectorAll('.product-thumbnails img')[1]);
        expect(main()).toBe('/a-2.jpg');
    });

    it('shows a placeholder for a product without images', async () => {
        catalogue.a = product('a', { productImages: undefined });
        await setup();
        expect(screen.getByAltText('Product not found')).toBeTruthy();
    });

    it.each([
        ['shop', 'Shop', '/shop'],
        ['giftCard', 'Gift Card', '/giftcard'],
    ])('builds %s breadcrumbs that link to the listing and categories', async (source, label, path) => {
        catalogue.a = product('a', { categories: [{ _id: 'c 1', name: 'Main', slug: 'm' }, { _id: 'c2', name: 'Sub', slug: 's' }] });
        for (const [text, target] of [[label, path], ['Main', `${path}?category=c%201`], ['Sub', `${path}?category=c2`]]) {
            await setup('a', { source });
            const crumb = Array.from(breadcrumb().querySelectorAll('span')).find(el => el.textContent === text)!;
            await click(crumb);
            expect(location()).toBe(target);
            cleanup();
        }
    });

    it('offers the gift message only for gift cards', async () => {
        await setup();
        expect(screen.queryByPlaceholderText('Your message')).toBeNull();
        cleanup();
        await setup('a', { source: 'giftCard' });
        expect(screen.getByPlaceholderText('Your message')).toBeTruthy();
    });

    it('drops the gift message when adding to the cart', async () => {
        // Suspected bug: the recipient message is never read, so it is lost
        const { store } = await setup('a', { source: 'giftCard' });
        fireEvent.change(screen.getByPlaceholderText('Your message'), { target: { value: 'Happy birthday' } });
        await click(addButton());
        expect(JSON.stringify(store.getState().cart.items)).not.toContain('Happy birthday');
    });
});

describe('ProductDetails quantity and cart', () => {
    it.each([
        ['3', '3'],
        ['9', '5'],
        ['0', '1'],
        ['-2', '1'],
        ['', '1'],
    ])('turns a typed quantity "%s" into %s with a stock of 5', async (typed, expected) => {
        catalogue.a = product('a', { qty: 5 });
        await setup();
        fireEvent.change(qty(), { target: { value: '2' } });
        fireEvent.change(qty(), { target: { value: typed } });
        expect(qty().value).toBe(expected);
    });

    it('does not limit the quantity without stock information', async () => {
        await setup();
        fireEvent.change(qty(), { target: { value: '500' } });
        expect(qty().value).toBe('500');
    });

    it('blocks a product with zero stock only through browser form validation', async () => {
        // Suspected bug: qty 0 is clamped to 1, no "out of stock" state; only max="0" stops the submit
        catalogue.a = product('a', { qty: 0 });
        const { store } = await setup();
        expect(qty().value).toBe('1');
        expect(addButton().disabled).toBe(false);
        await click(addButton());
        expect(store.getState().cart.items).toEqual([]);
        fireEvent.submit(addButton().closest('form')!);
        expect(store.getState().cart.items).toMatchObject([{ id: 'a', qty: 1 }]);
    });

    it('adds the chosen quantity, then offers View Cart', async () => {
        const { store } = await setup();
        expect(screen.queryByText('View Cart')).toBeNull();
        fireEvent.change(qty(), { target: { value: '3' } });
        await click(addButton());
        expect(store.getState().cart.items).toEqual([
            { id: 'a', productId: 'a', name: 'Product a', price: 25, qty: 3, image: '/a-1.jpg' },
        ]);
        await click(screen.getByText('View Cart'));
        expect(location()).toBe('/cart');
    });

    it.each([
        [{ productImages: [], images: [{ src: '/img.jpg' }] }, '/img.jpg'],
        [{ productImages: [], image: { src: '/one.jpg' } }, '/one.jpg'],
        [{ productImages: [] }, 'productImageNotFound'],
    ])('picks a cart image from %o', async (images, expected) => {
        catalogue.a = product('a', images);
        const { store } = await setup();
        await click(addButton());
        expect(store.getState().cart.items[0].image).toContain(expected);
    });

    it('requires an option when there are several', async () => {
        catalogue.a = product('a', { availableOptions: ['Small', 'Large / XL'] });
        const { store } = await setup();
        fireEvent.submit(addButton().closest('form')!);
        expect(store.getState().cart.items).toEqual([]);

        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Large / XL' } });
        await click(addButton());
        expect(store.getState().cart.items).toMatchObject([
            { id: 'a::Large%20%2F%20XL', productId: 'a', option: 'Large / XL', name: 'Product a - Large / XL' },
        ]);
    });

    it('clears the chosen option', async () => {
        catalogue.a = product('a', { availableOptions: ['Small', 'Large'] });
        await setup();
        expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Small' } });
        await click(screen.getByRole('button', { name: 'Clear' }));
        expect(screen.getByRole<HTMLSelectElement>('combobox').value).toBe('');
    });

    it('shows no option list for a single option', async () => {
        catalogue.a = product('a', { availableOptions: ['Only'] });
        const { store } = await setup();
        expect(screen.queryByRole('combobox')).toBeNull();
        await click(addButton());
        expect(store.getState().cart.items[0].id).toBe('a');
    });
});

describe('ProductDetails previous / next', () => {
    it('moves through the list and resets cart state and image', async () => {
        await setup('b', { source: 'shop', allProducts: list });
        await click(document.querySelectorAll('.product-thumbnails img')[1]);
        await click(addButton());

        await click(nextArrow()!);
        expect(location()).toBe('/product/c');
        expect(title()).toBe('Product c');
        expect(screen.queryByText('View Cart')).toBeNull();
        expect(document.querySelector('.main-product-image img')!.getAttribute('src')).toBe('/c-1.jpg');
        expect(nextArrow()).toBeNull();

        await click(previousArrow()!);
        await click(previousArrow()!);
        expect(location()).toBe('/product/a');
        expect(previousArrow()).toBeNull();
    });

    it('keeps the quantity of the previous product', async () => {
        // Suspected bug: quantity is not reset (and not re-clamped to stock) on a product change
        await setup('a', { allProducts: list });
        fireEvent.change(qty(), { target: { value: '4' } });
        await click(nextArrow()!);
        expect(title()).toBe('Product b');
        expect(qty().value).toBe('4');
    });

    it('shows the old product while the next one loads', async () => {
        // Suspected bug: URL is product b but product a is displayed and can be added to the cart
        await setup('a', { allProducts: list });
        vi.mocked(getProductById).mockReturnValue(new Promise(() => {}));
        const { length } = vi.mocked(getProductById).mock.calls;
        await click(nextArrow()!);
        expect(getProductById).toHaveBeenCalledTimes(length + 1);
        expect(location()).toBe('/product/b');
        expect(title()).toBe('Product a');
    });

    it('shows a dead "previous" arrow on a direct link', async () => {
        // Suspected bug: with no list the index is -1, so only the next arrow is hidden
        await setup();
        expect(nextArrow()).toBeNull();
        await click(previousArrow()!);
        expect(location()).toBe('/product/a');
    });

    it.each([
        ['previous', 'c'],
        ['next', 'a'],
    ])('wraps %s to "%s" for a product that is not in the list', async (direction, target) => {
        catalogue.x = product('x');
        await setup('x', { allProducts: list });
        await click((direction === 'previous' ? previousArrow() : nextArrow())!);
        expect(location()).toBe(`/product/${target}`);
    });
});

describe('ProductDetails related products', () => {
    const related = [
        { _id: 'r1', productName: 'Related one', regular_price: 12, sale_price: 8, productImages: ['/r1.jpg'] },
        { _id: 'r2', productName: 'Related two', price: '6' },
    ];

    beforeEach(() => {
        vi.mocked(getRelatedProducts).mockImplementation(async id =>
            id === 'a' ? { success: true, data: related } : { success: true, data: [] });
        catalogue.r1 = product('r1', { productName: 'Related one' });
    });

    it('lists them with their effective price and a fallback image', async () => {
        await setup();
        expect(screen.getByRole('heading', { name: 'Related products' })).toBeTruthy();
        expect(Array.from(document.querySelectorAll('.related bdi'), el => el.textContent)).toEqual(['$8.00', '$6.00']);
        expect(screen.getByAltText('Related two').getAttribute('src')).toContain('productImageNotFound');
    });

    it('adds a related product to the cart', async () => {
        const { store } = await setup();
        await click(document.querySelectorAll('.addToCartButton')[0]);
        expect(store.getState().cart.items).toEqual([
            { id: 'r1', productId: 'r1', name: 'Related one', price: 8, qty: 1, image: '/r1.jpg' },
        ]);
    });

    it('opens a related product but keeps the old related list when it has none', async () => {
        // Suspected bug: an empty response does not clear the previous product's related items
        await setup();
        await click(screen.getByText('Related one', { selector: '.product-title' }));
        expect(location()).toBe('/product/r1');
        expect(title()).toBe('Related one');
        expect(screen.getByRole('heading', { name: 'Related products' })).toBeTruthy();
        expect(screen.getByText('Related two')).toBeTruthy();
    });

    it.each([
        ['fails', async () => ({ success: false })],
        ['rejects', async () => { throw new Error('offline'); }],
    ])('hides the section when the request %s', async (_name, implementation) => {
        vi.mocked(getRelatedProducts).mockImplementation(implementation);
        await setup();
        expect(title()).toBe('Product a');
        expect(screen.queryByRole('heading', { name: 'Related products' })).toBeNull();
    });
});

describe('ProductDetails missing values', () => {
    it('requests nothing without a product in the URL', async () => {
        renderWithProviders(<ProductDetails />, { route: '/product', path: '/product' });
        await flush();

        expect(getProductById).not.toHaveBeenCalled();
        expect(getRelatedProducts).not.toHaveBeenCalled();
    });

    it('steps to the following product in the list', async () => {
        await setup('a', { allProducts: list });
        await click(nextArrow()!);

        expect(location()).toBe('/product/b');
    });

    it('adds a related product that has no id', async () => {
        vi.mocked(getRelatedProducts).mockResolvedValue({ success: true, data: [{ productName: 'No id', price: 4 }] });
        const { store } = await setup();
        await click(document.querySelector('.addToCartButton')!);

        expect(store.getState().cart.items[0]).toMatchObject({ id: '', productId: '', name: 'No id' });
    });
});
