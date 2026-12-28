import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgotPassword } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import LostPassword from './LostPassword';

vi.mock('../../Services/UserServices', () => ({ forgotPassword: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = vi.mocked(forgotPassword);
const submit = (value: string) => {
    fireEvent.change(screen.getByLabelText('Username or email'), { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
};
const open = () => renderWithProviders(<LostPassword />, { route: '/my-account/lost-password' });
const url = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    request.mockReset();
    vi.mocked(toast.success).mockReset();
});
afterEach(cleanup);

describe('LostPassword', () => {
    it('requires a username or email', () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
        expect(request).not.toHaveBeenCalled();
    });

    it.each([
        ['jane@x.ca', { email: 'jane@x.ca', userName: undefined }],
        ['jane', { email: undefined, userName: 'jane' }],
    ])('sends %s in the matching field', async (value, payload) => {
        request.mockResolvedValue({ success: false });
        open();

        submit(value);

        await waitFor(() => expect(request).toHaveBeenCalledWith(payload));
    });

    // Current behaviour (security bug): the reset token comes back to the requester, who is sent
    // straight to the reset form without any proof of owning the mailbox
    it('goes directly to the reset form with the returned token', async () => {
        request.mockResolvedValue({ success: true, message: 'Link sent', resetLink: 'https://x.ca/reset-password/tok123' });
        open();

        submit('victim@x.ca');

        await waitFor(() => expect(url()).toBe('/my-account/reset-password/tok123'));
        expect(toast.success).toHaveBeenCalledWith('Link sent');
    });

    // Current behaviour (bug): a success without resetLink (the safe, email-only reply) reports a failure
    it('reports a failure when a successful reply has no resetLink', async () => {
        request.mockResolvedValue({ success: true, message: 'Check your email' });
        open();

        submit('jane@x.ca');

        expect(await screen.findByText('Something went wrong')).toBeTruthy();
        expect(url()).toBe('/my-account/lost-password');
    });

    it.each([
        [{ success: false, message: 'No such user' }, 'No such user'],
        [{ success: false }, 'Something went wrong'],
    ])('shows the failure message (%#)', async (response, text) => {
        request.mockResolvedValue(response);
        open();

        submit('jane');

        expect(await screen.findByText(text)).toBeTruthy();
        expect(toast.success).not.toHaveBeenCalled();
    });

    it.each([
        [{ response: { message: 'Server down' } }, 'Server down'],
        [new Error('x'), 'Something went wrong'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        open();

        submit('jane');

        expect(await screen.findByText(text)).toBeTruthy();
    });
});

describe('LostPassword: reply without a message', () => {
    it('still goes to the reset form', async () => {
        request.mockResolvedValue({ success: true, resetLink: 'https://x.ca/reset-password/tok9' });
        open();

        submit('jane');

        await waitFor(() => expect(url()).toBe('/my-account/reset-password/tok9'));
    });
});
