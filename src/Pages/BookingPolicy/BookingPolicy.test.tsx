import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBookingPolicy } from '../../Services/BookingPolicyServices';
import { BOOKING_POLICY } from '../../utils/constants';
import BookingPolicy from './BookingPolicy';

vi.mock('../../Services/BookingPolicyServices', () => ({ getBookingPolicy: vi.fn() }));

const request = vi.mocked(getBookingPolicy);
const policy = (extra: object = {}) => ({ _id: '1', title: 'Policy', description: '<p>24h notice</p>', status: 'Active', ...extra });
const bookLink = () => screen.getByRole('link', { name: 'BOOK NOW!' }).getAttribute('href');

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: [policy()] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(cleanup);

describe('BookingPolicy', () => {
    it('shows a loading state', () => {
        request.mockReturnValue(new Promise(() => {}));
        render(<BookingPolicy />);
        expect(screen.getByRole('status')).toBeTruthy();
        expect(screen.getByText('Loading booking policy...')).toBeTruthy();
    });

    it('renders the active policy HTML with the default booking link', async () => {
        request.mockResolvedValue({
            success: true,
            data: [policy({ status: 'inactive', description: '<p>Old</p>' }), policy({ status: 'ACTIVE' })],
        });
        render(<BookingPolicy />);

        expect((await screen.findByText('24h notice')).tagName).toBe('P');
        expect(screen.queryByText('Old')).toBeNull();
        expect(bookLink()).toBe(BOOKING_POLICY);
    });

    it('uses the booking link from the policy', async () => {
        request.mockResolvedValue({ success: true, data: [policy({ buttonUrl: 'https://book.example' })] });
        render(<BookingPolicy />);
        await screen.findByText('24h notice');
        expect(bookLink()).toBe('https://book.example');
    });

    it.each([
        ['a failed request', { success: false, message: 'Server down' }, 'No booking policy data found.'],
        ['an empty list', { success: true, data: [] }, 'No booking policy data found.'],
        ['no active entry', { success: true, data: [policy({ status: undefined })] }, 'No active booking policy found.'],
    ])('shows an error for %s', async (_label, response, text) => {
        request.mockResolvedValue(response);
        render(<BookingPolicy />);
        expect(await screen.findByText(text)).toBeTruthy();
    });

    it.each([
        [new Error('offline'), 'offline'],
        ['weird', 'Failed to load booking policy. Please try again.'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        render(<BookingPolicy />);
        expect(await screen.findByText(text)).toBeTruthy();
    });

    it('retries', async () => {
        request.mockResolvedValueOnce({ success: false });
        render(<BookingPolicy />);

        fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));

        expect(await screen.findByText('24h notice')).toBeTruthy();
        expect(request).toHaveBeenCalledTimes(2);
    });
});
