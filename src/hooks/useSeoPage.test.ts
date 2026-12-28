import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSeoPage, type SeoPage } from '../Services/SeoServices';
import { useSeoPage } from './useSeoPage';

vi.mock('../Services/SeoServices', () => ({ getSeoPage: vi.fn() }));
const api = vi.mocked(getSeoPage);

const page = (over: Partial<SeoPage> = {}): SeoPage => ({
    slug: 's', path: '/s', url: 'https://spa.test/s', title: 'Title', description: 'Desc', h1: 'H1',
    aiOverview: '', sections: [], faqs: [], jsonLd: { '@type': 'WebPage' }, ...over,
});
const content = (selector: string) => document.head.querySelector(selector)?.getAttribute('content');

beforeEach(() => {
    api.mockReset();
    api.mockResolvedValue({ success: false });
    document.head.innerHTML = '';
    document.title = 'start';
});
afterEach(cleanup);

describe('useSeoPage', () => {
    it('writes title, meta tags, canonical and JSON-LD from the API', async () => {
        api.mockResolvedValue({ success: true, data: page({ keywords: 'k', robots: 'noindex', ogImage: 'https://spa.test/i.png' }) });
        const { result } = renderHook(() => useSeoPage('s'));
        await waitFor(() => expect(result.current?.title).toBe('Title'));
        expect(api).toHaveBeenCalledExactlyOnceWith('s');
        expect(document.title).toBe('Title');
        expect(content('meta[name="description"]')).toBe('Desc');
        expect(content('meta[name="keywords"]')).toBe('k');
        expect(content('meta[name="robots"]')).toBe('noindex');
        expect(content('meta[property="og:title"]')).toBe('Title');
        expect(content('meta[property="og:description"]')).toBe('Desc');
        expect(content('meta[property="og:url"]')).toBe('https://spa.test/s');
        expect(content('meta[property="og:type"]')).toBe('website');
        expect(content('meta[property="og:image"]')).toBe('https://spa.test/i.png');
        expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://spa.test/s');
        expect(JSON.parse(document.head.querySelector('script[data-seo]')!.textContent!)).toEqual({ '@type': 'WebPage' });
    });

    it('prefers Open Graph overrides and skips absent optional tags', async () => {
        const fallback = page({ ogTitle: 'OG', ogDescription: 'OGD' });
        renderHook(() => useSeoPage('s', fallback));
        await act(async () => {});
        expect(content('meta[property="og:title"]')).toBe('OG');
        expect(content('meta[property="og:description"]')).toBe('OGD');
        expect(document.head.querySelector('meta[name="keywords"], meta[name="robots"], meta[property="og:image"]')).toBeNull();
    });

    it.each([
        ['an error', { success: false }],
        ['no data', { success: true }],
    ])('keeps the fallback on %s', async (_, response) => {
        api.mockResolvedValue(response);
        const { result } = renderHook(() => useSeoPage('s', { title: 'Fallback' }));
        await act(async () => {});
        expect(result.current?.title).toBe('Fallback');
        expect(document.title).toBe('Fallback');
    });

    it('changes nothing without a page', async () => {
        const { result } = renderHook(() => useSeoPage('s'));
        await act(async () => {});
        expect(result.current).toBeUndefined();
        expect(document.title).toBe('start');
        expect(document.head.querySelector('meta, link, script')).toBeNull();
    });

    it('reuses tags on a new slug, but leaves stale optional tags (looks like a bug)', async () => {
        api.mockImplementation(async slug => ({
            success: true,
            data: slug === 'a' ? page({ title: 'A', robots: 'noindex', keywords: 'ka' }) : page({ title: 'B' }),
        }));
        const { rerender } = renderHook(slug => useSeoPage(slug), { initialProps: 'a' });
        await waitFor(() => expect(document.title).toBe('A'));
        rerender('b');
        await waitFor(() => expect(document.title).toBe('B'));
        for (const selector of ['meta[name="description"]', 'meta[property="og:title"]', 'link[rel="canonical"]', 'script[data-seo]']) {
            expect(document.head.querySelectorAll(selector)).toHaveLength(1);
        }
        expect(content('meta[name="robots"]')).toBe('noindex');
        expect(content('meta[name="keywords"]')).toBe('ka');
    });

    it('lets a slow earlier response overwrite the current page (looks like a bug)', async () => {
        let finishA!: () => void;
        api.mockImplementation(slug => slug === 'a'
            ? new Promise(resolve => { finishA = () => resolve({ success: true, data: page({ title: 'A' }) }); })
            : Promise.resolve({ success: true, data: page({ title: 'B' }) }));
        const { result, rerender } = renderHook(slug => useSeoPage(slug), { initialProps: 'a' });
        rerender('b');
        await waitFor(() => expect(result.current?.title).toBe('B'));
        await act(async () => finishA());
        expect(result.current?.title).toBe('A');
    });
});
