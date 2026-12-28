import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSeoPage } from '../../hooks/useSeoPage';
import { getServicesByName } from '../../Services/SpaServices';
import ServiceDetailPage from './ServiceDetailPage';
import { SERVICE_DETAILS } from './ServicesConstants';

vi.mock('../../Services/SpaServices', () => ({ getServicesByName: vi.fn() }));
vi.mock('../../hooks/useSeoPage', () => ({ useSeoPage: vi.fn() }));

const request = vi.mocked(getServicesByName);
const service = SERVICE_DETAILS[0];
const bookLink = () => screen.getByRole('link', { name: 'BOOK NOW!' }).getAttribute('href');
const banner = () => screen.getByAltText<HTMLImageElement>(service.bannerAlt);
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const description = () => document.querySelector('.page-description')!;

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: [] });
    vi.mocked(useSeoPage).mockReturnValue(undefined);
    window.scrollTo = vi.fn();
});
afterEach(cleanup);

describe('ServiceDetailPage', () => {
    it('shows the fallbacks while loading, scrolled to the top', () => {
        request.mockReturnValue(new Promise(() => {}));
        render(<ServiceDetailPage service={service} />);

        expect(heading()).toBe(service.title);
        expect(bookLink()).toBe(service.bookNowUrl);
        expect(banner().getAttribute('src')).toBe(service.bannerImage);
        expect(banner().style.width).toBe('400px');
        expect(description().innerHTML).toBe('');
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
        expect(request).toHaveBeenCalledWith(service.searchTerm);
        expect(useSeoPage).toHaveBeenCalledWith('facials');
    });

    it('shows the API content, decoding escaped HTML', async () => {
        request.mockResolvedValue({
            success: true,
            data: [{
                buttonUrl: 'https://book.example',
                serviceImage: 'https://x/f.jpg',
                serviceDescription: '&lt;p&gt;Glow&nbsp;&amp;amp; relax&lt;/p&gt;',
            }],
        });
        render(<ServiceDetailPage service={service} />);

        await waitFor(() => expect(bookLink()).toBe('https://book.example'));
        expect(banner().getAttribute('src')).toBe('https://x/f.jpg');
        expect(description().querySelector('p')?.textContent).toBe('Glow & relax');
    });

    it('uses the SEO heading', () => {
        vi.mocked(useSeoPage).mockReturnValue({
            h1: 'SEO h1', aiOverview: 'About', sections: [], faqs: [],
        } as unknown as ReturnType<typeof useSeoPage>);
        render(<ServiceDetailPage service={service} />);

        expect(heading()).toBe('SEO h1');
        expect(screen.getByText('About')).toBeTruthy();
    });

    it.each([
        { success: false },
        { success: true, data: [] },
    ])('keeps the fallbacks without data (%#)', async (response) => {
        request.mockResolvedValue(response);
        render(<ServiceDetailPage service={service} />);
        await waitFor(() => expect(request).toHaveBeenCalled());

        expect(bookLink()).toBe(service.bookNowUrl);
        expect(banner().getAttribute('src')).toBe(service.bannerImage);
    });

    it('keeps the fallbacks and logs when the request rejects', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        request.mockRejectedValue(new Error('x'));
        render(<ServiceDetailPage service={service} />);

        await waitFor(() => expect(log).toHaveBeenCalled());
        expect(heading()).toBe(service.title);
    });
});
