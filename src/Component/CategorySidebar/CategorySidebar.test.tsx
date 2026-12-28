import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import CategorySidebar from './CategorySidebar';
import type { ApiResponse } from '../../Services/api';
import type { CatalogCategory } from '../../Services/ProductRelatedServices';
import { renderWithProviders } from '../../test/utils';

afterEach(cleanup);

const category = (_id: string, name: string, children: CatalogCategory[] = []): CatalogCategory =>
    ({ _id, name, slug: _id, count: 1, children });

const CATEGORIES = [
    category('skin', 'Skin Care', [category('face', 'Face', [category('serum', 'Serums')])]),
    category('hair & body', 'Hair'),
];

const setup = async (
    props: Partial<Parameters<typeof CategorySidebar>[0]> = {},
    response: ApiResponse<CatalogCategory[]> = { success: true, data: CATEGORIES },
) => {
    const fetchCategories = vi.fn().mockResolvedValue(response);
    const view = renderWithProviders(
        <CategorySidebar fetchCategories={fetchCategories} selectedId={null} allLabel="All Products" {...props} />,
        { route: '/shop' },
    );
    await act(async () => {});
    return { ...view, fetchCategories };
};

const link = (name: string) => screen.getByRole('link', { name });
const location = () => screen.getByTestId('location').textContent;

describe('CategorySidebar', () => {
    it('renders nothing while loading', () => {
        renderWithProviders(
            <CategorySidebar fetchCategories={() => new Promise(() => {})} selectedId={null} allLabel="All" />,
        );
        expect(screen.queryByText('Categories')).toBeNull();
    });

    it.each<[string, ApiResponse<CatalogCategory[]>]>([
        ['empty', { success: true, data: [] }],
        ['failed', { success: false, message: 'x' }],
        ['malformed', { success: true, data: {} as CatalogCategory[] }],
    ])('renders nothing for a %s response', async (_name, response) => {
        const { fetchCategories } = await setup({}, response);
        expect(fetchCategories).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('Categories')).toBeNull();
    });

    it('logs a rejected request and renders nothing', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        renderWithProviders(
            <CategorySidebar fetchCategories={() => Promise.reject(new Error('down'))} selectedId={null} allLabel="All" />,
        );
        await act(async () => {});
        expect(log).toHaveBeenCalledWith('Failed to load categories:', expect.any(Error));
        expect(screen.queryByText('Categories')).toBeNull();
    });

    it('ignores a response arriving after unmount', async () => {
        let resolve!: (value: ApiResponse<CatalogCategory[]>) => void;
        const view = renderWithProviders(
            <CategorySidebar fetchCategories={() => new Promise(r => { resolve = r; })} selectedId={null} allLabel="All" />,
        );
        view.unmount();
        await act(async () => resolve({ success: true, data: CATEGORIES }));
        expect(screen.queryByText('Categories')).toBeNull();
    });

    it('lists the nested tree, expanded, with "all" active', async () => {
        await setup();
        ['Skin Care', 'Face', 'Serums', 'Hair'].forEach(name => expect(link(name)).toBeTruthy());
        expect(link('All Products').getAttribute('aria-current')).toBe('page');
        expect(link('Skin Care').getAttribute('aria-current')).toBeNull();
    });

    it('marks the selected category', async () => {
        await setup({ selectedId: 'face' });
        expect(link('Face').getAttribute('aria-current')).toBe('page');
        expect(link('Face').classList.contains('is-active')).toBe(true);
        expect(link('All Products').getAttribute('aria-current')).toBeNull();
    });

    it('can hide the "all" entry and indent items', async () => {
        const { container } = await setup({ showAllCategory: false, indentItems: true });
        expect(screen.queryByRole('link', { name: 'All Products' })).toBeNull();
        expect(container.querySelector('.catalog-categories--indented')).not.toBeNull();
    });

    it('filters by category in the URL (encoded), and clears the filter', async () => {
        await setup();
        fireEvent.click(link('Hair'));
        expect(location()).toBe('/shop?category=hair+%26+body');
        fireEvent.click(link('All Products'));
        expect(location()).toBe('/shop');
    });

    it('collapses and expands sub-categories', async () => {
        await setup();
        fireEvent.click(screen.getByRole('button', { name: 'Hide Skin Care sub-categories' }));
        expect(screen.queryByRole('link', { name: 'Face' })).toBeNull();
        const show = screen.getByRole('button', { name: 'Show Skin Care sub-categories' });
        expect(show.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(show);
        expect(link('Face')).toBeTruthy();
        // leaves have no expand button
        expect(screen.queryByRole('button', { name: /Hair sub-categories/ })).toBeNull();
    });

    it.each(['All Products', 'Hair'])('opens on mobile and closes after choosing "%s"', async name => {
        const { container } = await setup();
        const body = container.querySelector('#catalog-categories-list')!;
        fireEvent.click(screen.getByRole('button', { name: 'Show categories' }));
        expect(body.classList.contains('is-open')).toBe(true);
        expect(screen.getByRole('button', { name: 'Hide categories' }).getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(link(name));
        expect(body.classList.contains('is-open')).toBe(false);
    });
});
