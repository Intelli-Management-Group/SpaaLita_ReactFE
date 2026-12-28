import { describe, expect, it } from 'vitest';
import { CONTACT_INFO, GOOGLE_MAPS_EMBED } from '../../utils/constants';
import { BUSINESS_HOURS, CONTENT, HOME_URLS, STORAGE_KEYS } from './homeConstants';

const digits = (value: string) => value.replace(/\D/g, '');

describe('homeConstants', () => {
    it('keeps the storage key stable, so returning visitors are not shown the modal again', () => {
        expect(STORAGE_KEYS.HOME_MODAL_SHOWN).toBe('homeModalShown');
    });

    it('has contact details matching the site-wide ones', () => {
        expect(digits(CONTENT.BUSINESS_HOURS.PHONE)).toBe(digits(CONTACT_INFO.PHONE));
        expect(CONTENT.BUSINESS_HOURS.EMAIL).toBe(CONTACT_INFO.EMAIL);
    });

    it('provides every asset and the map', () => {
        for (const url of Object.values(HOME_URLS)) expect(url).toBeTruthy();
        expect(HOME_URLS.GOOGLE_MAPS_EMBED).toBe(GOOGLE_MAPS_EMBED);
    });

    it('lists business hours', () => {
        expect(BUSINESS_HOURS).toEqual([{ day: 'Monday – Sunday', hours: '9:30 AM – 6:00 PM' }]);
    });
});
