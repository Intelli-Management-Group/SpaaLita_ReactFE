import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import BusinessHours from './BusinessHours';
import { BUSINESS_HOURS, CONTENT } from './homeConstants';

afterEach(cleanup);

describe('BusinessHours', () => {
    it('lists the opening hours', () => {
        render(<BusinessHours />);

        expect(screen.getByText(CONTENT.BUSINESS_HOURS.TITLE)).toBeTruthy();
        for (const { day, hours } of BUSINESS_HOURS) {
            expect(screen.getByText(day)).toBeTruthy();
            expect(screen.getByText(hours)).toBeTruthy();
        }
    });

    it('links the phone and email', () => {
        render(<BusinessHours />);

        expect(screen.getByRole('link', { name: '250-478-2252' }).getAttribute('href')).toBe('tel:+12504782252');
        expect(screen.getByRole('link', { name: 'info@spaalita.ca' }).getAttribute('href')).toBe('mailto:info@spaalita.ca');
        expect(screen.getByLabelText("Spa A'lita business video").tagName).toBe('VIDEO');
    });
});
