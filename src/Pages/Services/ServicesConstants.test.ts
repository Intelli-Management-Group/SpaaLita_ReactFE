import { describe, expect, it } from 'vitest';
import * as urls from '../../utils/constants';
import { SERVICE_DETAILS, SERVICES_HERO_CONTENT, SERVICES_HERO_IMAGE, SERVICES_LIST } from './ServicesConstants';

describe('ServicesConstants', () => {
    it('has a hero', () => {
        expect(SERVICES_HERO_IMAGE).toMatch(/^https:/);
        expect(SERVICES_HERO_CONTENT.TITLE).toBe('OUR SERVICES');
    });

    it('has unique routes and search terms', () => {
        const paths = SERVICE_DETAILS.flatMap(s => [s.path, ...(s.aliases ?? [])]).map(p => p.toLowerCase());
        expect(new Set(paths).size).toBe(paths.length);
        expect(new Set(SERVICE_DETAILS.map(s => s.searchTerm)).size).toBe(SERVICE_DETAILS.length);
    });

    it('links every overview card to exactly one detail page', () => {
        const linked = SERVICES_LIST.map(c => `/${c.link.replace(/\/$/, '')}`.toLowerCase());
        expect(linked).toEqual(SERVICE_DETAILS.map(s => s.path));
    });

    it('gives every card and banner an image, alt text and size', () => {
        for (const card of SERVICES_LIST) {
            expect(card.image && card.alt && card.title).toBeTruthy();
        }
        for (const s of SERVICE_DETAILS) {
            expect(s.bannerImage && s.bannerAlt && s.title).toBeTruthy();
            expect(s.bannerWidth).toBeGreaterThan(0);
            expect(s.bannerHeight).toBeGreaterThan(0);
        }
    });

    it('books each service into its own Fresha cart', () => {
        const expected: Record<string, string> = {
            '/facials': urls.FACIALS_BOOK_NOW_URL,
            '/massages': urls.MASSAGE_BOOK_NOW_URL,
            '/acupressure': urls.ACUPRESSURE_BOOK_NOW_URL,
            '/manicures-and-pedicures': urls.MANICURE_BOOK_NOW_URL,
            '/body-treatments': urls.BODYTREATMENT_BOOK_NOW_URL,
            '/waxing': urls.WAXING_BOOK_NOW_URL,
            '/laser-hair-removal': urls.LASER_BOOK_NOW_URL,
            '/brows-and-lashes': urls.BROW_BOOK_NOW_URL,
            // the sculpting pages share the spa packages cart
            '/spa-packages': urls.SPAA_BOOK_NOW_URL,
            '/body-sculpting': urls.SPAA_BOOK_NOW_URL,
            '/cryo-sculpting': urls.SPAA_BOOK_NOW_URL,
        };
        expect(Object.fromEntries(SERVICE_DETAILS.map(s => [s.path, s.bookNowUrl]))).toEqual(expected);
    });
});
