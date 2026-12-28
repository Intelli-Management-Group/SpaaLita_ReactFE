import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import { BOOK_NOW_URL } from '../../utils/constants';
import { SERVICE_DETAILS, SERVICES_LIST } from './ServicesConstants';
import ServicesPage from './ServicesPage';

afterEach(cleanup);

describe('ServicesPage', () => {
    it('shows the hero and a card per service', () => {
        renderWithProviders(<ServicesPage />);

        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('OUR SERVICES');
        expect(screen.getAllByRole('button')).toHaveLength(SERVICES_LIST.length);
        for (const { alt, title } of SERVICES_LIST) {
            expect(screen.getByAltText(alt)).toBeTruthy();
            expect(screen.getByRole('heading', { name: title })).toBeTruthy();
        }
    });

    it('has a booking link at the top and bottom', () => {
        renderWithProviders(<ServicesPage />);
        expect(screen.getAllByRole('link', { name: 'BOOK NOW!' }).map(a => a.getAttribute('href'))).toEqual([BOOK_NOW_URL, BOOK_NOW_URL]);
    });

    it.each(SERVICES_LIST)('"Learn More" on $title opens /$link', ({ title, link }) => {
        renderWithProviders(<ServicesPage />, { route: '/services' });

        fireEvent.click(screen.getByRole('button', { name: `Learn more about ${title}` }));

        expect(screen.getByTestId('location').textContent).toBe(`/${link}`);
    });

    // Routes are case-insensitive in React Router, so "Laser-Hair-Removal/" still matches
    it('only links to pages that exist', () => {
        const paths = SERVICE_DETAILS.map(s => s.path);
        for (const { link } of SERVICES_LIST) {
            expect(paths).toContain(`/${link.replace(/\/$/, '').toLowerCase()}`);
        }
    });
});
