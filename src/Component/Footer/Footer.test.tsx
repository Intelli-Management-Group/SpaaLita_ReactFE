import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import Footer from './Footer';
import { subscribeNewsletter } from '../../Services/NewsletterServices';
import { CONTACT_INFO } from '../../utils/constants';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../Services/NewsletterServices', () => ({ subscribeNewsletter: vi.fn() }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const input = () => screen.getByLabelText<HTMLInputElement>('Email address for newsletter');
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Submit' });
const submit = (email: string) => {
    fireEvent.change(input(), { target: { value: email } });
    fireEvent.click(button());
};

describe('Footer', () => {
    it('shows contact details and social links', () => {
        const { container } = render(<Footer />);
        expect(screen.getByText(CONTACT_INFO.EMAIL)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.PHONE)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.ADDRESS)).toBeTruthy();
        expect(Array.from(container.querySelectorAll('a'), a => a.getAttribute('href'))).toEqual([
            'https://www.instagram.com/spaalita/',
            'https://www.facebook.com/spaalita/',
        ]);
    });

    it.each(['', '   '])('disables submit for the email "%s"', value => {
        render(<Footer />);
        fireEvent.change(input(), { target: { value } });
        expect(button().disabled).toBe(true);
    });

    it('subscribes, disables the button while pending, then clears the field', async () => {
        let resolve!: (value: { success: boolean; message: string }) => void;
        vi.mocked(subscribeNewsletter).mockReturnValue(new Promise(r => { resolve = r; }));
        render(<Footer />);
        submit('ann@example.com');

        expect(subscribeNewsletter).toHaveBeenCalledWith('ann@example.com');
        expect(button().disabled).toBe(true);

        resolve({ success: true, message: 'Subscribed!' });
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Subscribed!'));
        expect(input().value).toBe('');
        expect(toast.error).not.toHaveBeenCalled();
    });

    it('uses a default success message', async () => {
        vi.mocked(subscribeNewsletter).mockResolvedValue({ success: true });
        render(<Footer />);
        submit('ann@example.com');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Thank you for subscribing to our newsletter'));
    });

    it.each([
        [{ success: false, message: 'Already subscribed' }, 'Already subscribed'],
        [{ success: false }, 'Failed to subscribe to the newsletter'],
    ])('reports a failure and keeps the email (%o)', async (response, message) => {
        vi.mocked(subscribeNewsletter).mockResolvedValue(response);
        render(<Footer />);
        submit('ann@example.com');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
        expect(input().value).toBe('ann@example.com');
        expect(button().disabled).toBe(false);
    });
});
