import { afterEach, describe, expect, it, vi } from 'vitest';

const PROD = 'https://backend.spaalita.intellimanagement.com/api/';
const load = async (env: { DEV?: boolean; base?: string; origin?: string } = {}) => {
    vi.resetModules();
    vi.stubEnv('DEV', env.DEV ?? true);
    vi.stubEnv('VITE_API_BASE_URL', env.base ?? '');
    vi.stubEnv('VITE_API_URL', env.origin ?? '');
    return import('./apiConfig');
};
afterEach(() => vi.unstubAllEnvs());

describe('API URLs', () => {
    it('defaults to production', async () => {
        const c = await load();
        expect(c.API_BASE_URL).toBe(PROD);
        expect(c.API_ORIGIN).toBe('https://backend.spaalita.intellimanagement.com');
    });

    it('uses dev overrides, trimming trailing slashes off the origin', async () => {
        expect((await load({ base: 'http://localhost:5000/api/' })).API_ORIGIN).toBe('http://localhost:5000');
        const c = await load({ base: 'http://localhost:5000/api', origin: 'http://files.test//' });
        expect(c.API_BASE_URL).toBe('http://localhost:5000/api');
        expect(c.API_ORIGIN).toBe('http://files.test');
    });

    it('ignores blank overrides', async () => {
        expect((await load({ base: '   ' })).API_BASE_URL).toBe(PROD);
    });

    it('ignores overrides outside dev', async () => {
        const c = await load({ DEV: false, base: 'http://localhost/api/', origin: 'http://files.test' });
        expect(c.API_BASE_URL).toBe(PROD);
        expect(c.API_ORIGIN).toBe('https://backend.spaalita.intellimanagement.com');
    });
});

describe('resolveImageUrl', () => {
    it('returns an empty string for no value', async () => {
        const { resolveImageUrl } = await load();
        for (const value of [undefined, null, '']) expect(resolveImageUrl(value)).toBe('');
    });

    it.each(['https://a/b.jpg', 'HTTP://a/b.jpg', 'data:image/png;base64,x', 'blob:abc', '//cdn/b.jpg'])('keeps %s', async (url) => {
        expect((await load()).resolveImageUrl(url)).toBe(url);
    });

    it('prefixes paths and file names with the API host', async () => {
        const { resolveImageUrl, API_ORIGIN } = await load();
        expect(resolveImageUrl('/uploads/gallery/x.jpg')).toBe(`${API_ORIGIN}/uploads/gallery/x.jpg`);
        expect(resolveImageUrl('uploads/x.jpg')).toBe(`${API_ORIGIN}/uploads/x.jpg`);
        expect(resolveImageUrl('x.jpg')).toBe(`${API_ORIGIN}/uploads/products/x.jpg`);
        expect(resolveImageUrl('x.jpg', 'services')).toBe(`${API_ORIGIN}/uploads/services/x.jpg`);
    });
});
