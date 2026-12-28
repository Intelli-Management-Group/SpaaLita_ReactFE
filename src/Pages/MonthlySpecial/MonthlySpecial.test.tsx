import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSeoPage } from '../../hooks/useSeoPage';
import { getAllMonthlySpecial } from '../../Services/HomeServices';
import { resolveImageUrl } from '../../utils/apiConfig';
import { MONTHLY_BOOK_NOW_URL } from '../../utils/constants';
import MonthlySpecial from './MonthlySpecial';

vi.mock('../../Services/HomeServices', () => ({ getAllMonthlySpecial: vi.fn() }));
vi.mock('../../hooks/useSeoPage', () => ({ useSeoPage: vi.fn() }));

const request = vi.mocked(getAllMonthlySpecial);
const special = (extra: object = {}) => ({ _id: '1', month: 'March', image: '/uploads/monthlySpecial/m.png', ...extra });
const bookLink = () => screen.getByRole('link', { name: 'BOOK NOW!' }).getAttribute('href');

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: [special()] });
    vi.mocked(useSeoPage).mockReturnValue(undefined);
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('MonthlySpecial', () => {
    it('shows a loading state', () => {
        request.mockReturnValue(new Promise(() => {}));
        render(<MonthlySpecial />);
        expect(screen.getByText('Loading monthly specials...')).toBeTruthy();
    });

    // The month name follows the visitor's locale (toLocaleString("default")), so a non-English
    // browser searches for e.g. "mars" and finds nothing
    it("asks for the current month in the browser's language", async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 2, 10));
        const spy = vi.spyOn(Date.prototype, 'toLocaleString');
        render(<MonthlySpecial />);
        await screen.findByRole('img');

        expect(spy).toHaveBeenCalledWith('default', { month: 'long' });
        expect(request).toHaveBeenCalledWith(new Date().toLocaleString('default', { month: 'long' }));
    });

    it('shows the special with default heading and booking link', async () => {
        render(<MonthlySpecial />);

        const image = await screen.findByAltText('March Monthly Special');
        expect(image.getAttribute('src')).toBe(resolveImageUrl('/uploads/monthlySpecial/m.png'));
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SPECIALS AND FEATURES');
        expect(bookLink()).toBe(MONTHLY_BOOK_NOW_URL);
        expect(useSeoPage).toHaveBeenCalledWith('monthly-specials');
    });

    it('uses the special booking link and SEO heading', async () => {
        request.mockResolvedValue({ success: true, data: [special({ buttonUrl: 'https://book.example' })] });
        vi.mocked(useSeoPage).mockReturnValue({
            h1: 'SEO h1', aiOverview: 'About', sections: [], faqs: [],
        } as unknown as ReturnType<typeof useSeoPage>);
        render(<MonthlySpecial />);

        expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('SEO h1');
        expect(bookLink()).toBe('https://book.example');
        expect(screen.getByText('About')).toBeTruthy();
    });

    it.each([{ success: false }, { success: true, data: [] }])('shows "not found" (%#)', async (response) => {
        request.mockResolvedValue(response);
        render(<MonthlySpecial />);
        expect(await screen.findByText('No monthly specials found.')).toBeTruthy();
        expect(screen.queryByRole('img')).toBeNull();
    });

    it.each([
        [new Error('offline'), 'offline'],
        ['weird', 'Failed to fetch monthly special.'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        render(<MonthlySpecial />);
        expect(await screen.findByText(text)).toBeTruthy();
    });
});

describe('MonthlySpecial: empty entry', () => {
    it('says there are no offers', async () => {
        request.mockResolvedValue({ success: true, data: [null] });
        render(<MonthlySpecial />);

        expect(await screen.findByText('No special offers available at this time.')).toBeTruthy();
    });
});
