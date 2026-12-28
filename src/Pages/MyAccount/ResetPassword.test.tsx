import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPassword } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import ResetPassword from './ResetPassword';

vi.mock('../../Services/UserServices', () => ({ resetPassword: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = vi.mocked(resetPassword);
const open = () => renderWithProviders(<ResetPassword />, { route: '/reset-password/tok', path: '/reset-password/:token' });
const url = () => screen.getByTestId('location').textContent;
const submit = async (password: string, confirm = password) => {
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: password } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: confirm } });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Save New Password' }));
    });
};

beforeEach(() => {
    request.mockReset();
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('ResetPassword', () => {
    it('requires both fields', async () => {
        open();
        await submit('', '');
        expect(request).not.toHaveBeenCalled();
    });

    it('rejects mismatched passwords', async () => {
        open();
        await submit('one', 'two');

        expect(toast.error).toHaveBeenCalledWith('Passwords do not match');
        expect(request).not.toHaveBeenCalled();
    });

    it('saves with the token from the URL and redirects after two seconds', async () => {
        vi.useFakeTimers();
        request.mockResolvedValue({ success: true, message: 'Password updated' });
        open();

        await submit('secret123');

        expect(request).toHaveBeenCalledWith('tok', { password: 'secret123' });
        expect(toast.success).toHaveBeenCalledWith('Password updated');
        expect(screen.getByText('Password updated')).toBeTruthy();
        act(() => { vi.advanceTimersByTime(1999); });
        expect(url()).toBe('/reset-password/tok');
        act(() => { vi.advanceTimersByTime(1); });
        expect(url()).toBe('/my-account');
    });

    it.each([
        [{ success: false, message: 'Token expired' }, 'Token expired'],
        [{ success: false }, 'Something went wrong'],
    ])('shows the failure message (%#)', async (response, text) => {
        request.mockResolvedValue(response);
        open();

        await submit('abc');

        expect(screen.getByText(text)).toBeTruthy();
        expect(url()).toBe('/reset-password/tok');
    });

    it.each([
        [{ response: { data: { message: 'Invalid token' } } }, 'Invalid token'],
        [new Error('x'), 'Something went wrong'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        open();

        await submit('abc');

        expect(screen.getByText(text)).toBeTruthy();
    });
});

describe('ResetPassword: reply without a message', () => {
    it('still redirects', async () => {
        vi.useFakeTimers();
        request.mockResolvedValue({ success: true });
        open();

        await submit('secret123');
        act(() => { vi.advanceTimersByTime(2000); });

        expect(url()).toBe('/my-account');
    });
});
