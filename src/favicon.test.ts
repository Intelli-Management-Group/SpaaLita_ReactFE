import { describe, expect, it, vi } from 'vitest';

describe('favicon', () => {
    it('adds a web manifest link whose icons point at the bundled images', async () => {
        let blob!: Blob;
        const original = URL.createObjectURL;
        URL.createObjectURL = vi.fn((value: Blob | MediaSource) => { blob = value as Blob; return 'blob:manifest'; });
        try {
            await import('./favicon');
        } finally {
            URL.createObjectURL = original;
        }

        const link = document.head.querySelector<HTMLLinkElement>('link[rel="manifest"]');
        expect(link?.getAttribute('href')).toBe('blob:manifest');
        expect(blob.type).toBe('application/manifest+json');

        const text = await new Promise<string>(resolve => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsText(blob);
        });
        const icons: { src: string; sizes: string }[] = JSON.parse(text).icons;
        expect(icons.map(i => i.sizes)).toEqual(['192x192', '512x512']);
        expect(icons[0].src).toContain('android-chrome-192x192');
        expect(icons[1].src).toContain('android-chrome-512x512');
    });
});
