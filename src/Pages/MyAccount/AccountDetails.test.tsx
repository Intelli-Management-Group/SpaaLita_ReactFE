import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateUser } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import AccountDetails from './AccountDetails';

vi.mock('../../Services/UserServices', () => ({ updateUser: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = vi.mocked(updateUser);
const user = {
    id: 'u1', firstName: 'Jane', lastName: 'Doe', userName: 'jane', email: 'j@x.ca',
    newsletterOption: 'subscribe', billing: {}, shipping: {},
};
const open = (value: object | null = user) =>
    renderWithProviders(<AccountDetails />, { state: { auth: { user: value } } });
const input = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const type = (name: string, value: string) => fireEvent.change(input(name), { target: { value } });
const save = () => act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
});

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: { ...user, firstName: 'Janet' }, message: 'Saved' });
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
});
afterEach(cleanup);

describe('AccountDetails', () => {
    it('prefills the form and locks display name and email', () => {
        open();

        expect(input('firstName').value).toBe('Jane');
        expect(input('lastName').value).toBe('Doe');
        expect(input('displayName').value).toBe('jane');
        expect(input('displayName').disabled).toBe(true);
        expect(input('email').value).toBe('j@x.ca');
        expect(input('email').disabled).toBe(true);
        expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Subscribe to our newsletter' }).checked).toBe(true);
    });

    it('starts empty without a user', () => {
        open(null);

        expect(input('firstName').value).toBe('');
        expect(screen.getAllByRole<HTMLInputElement>('radio').some(r => r.checked)).toBe(false);
    });

    it.each(['passwordCurrent', 'passwordNew', 'passwordConfirm'])('toggles the visibility of %s', (name) => {
        open();
        const toggle = input(name).parentElement!.querySelector('.password-toggle-icon')!;

        expect(input(name).type).toBe('password');
        fireEvent.click(toggle);
        expect(input(name).type).toBe('text');
        fireEvent.click(toggle);
        expect(input(name).type).toBe('password');
    });

    it('saves the profile without password fields and updates the store', async () => {
        const { store } = open();
        type('firstName', 'Janet');
        type('lastName', 'Roe');
        fireEvent.click(screen.getByRole('radio', { name: 'Receive Order Updates' }));
        type('passwordCurrent', 'ignored');

        await save();

        expect(request).toHaveBeenCalledWith('u1', {
            firstName: 'Janet', lastName: 'Roe', userName: 'jane', email: 'j@x.ca', newsletterOption: 'orderUpdates',
        });
        expect(store.getState().auth.user.firstName).toBe('Janet');
        expect(toast.success).toHaveBeenCalledWith('Saved');
    });

    // The "*" fields are not validated: blank names are sent as they are
    it('allows blank names', async () => {
        open();
        type('firstName', '');
        fireEvent.click(screen.getByRole('radio', { name: 'Unsubscribe from our newsletter' }));

        await save();

        expect(request).toHaveBeenCalledWith('u1', expect.objectContaining({ firstName: '', newsletterOption: 'unsubscribe' }));
    });

    it('rejects a new password that is not confirmed', async () => {
        open();
        type('passwordNew', 'abc');
        type('passwordConfirm', 'abd');

        await save();

        expect(toast.error).toHaveBeenCalledWith('New password and confirm password do not match');
        expect(request).not.toHaveBeenCalled();
    });

    it('sends a password change and clears the password fields', async () => {
        request.mockResolvedValue({ success: true, data: user });
        open();
        type('passwordCurrent', 'old');
        type('passwordNew', 'new');
        type('passwordConfirm', 'new');

        await save();

        expect(request).toHaveBeenCalledWith('u1', expect.objectContaining({
            passwordCurrent: 'old', passwordNew: 'new', passwordConfirm: 'new',
        }));
        expect([input('passwordCurrent').value, input('passwordNew').value, input('passwordConfirm').value]).toEqual(['', '', '']);
        expect(toast.success).toHaveBeenCalledWith('Account updated successfully');
    });

    it.each([
        [{ success: false, message: 'Wrong password' }, 'Wrong password'],
        [{ success: false }, 'Update failed'],
    ])('shows the failure and keeps the input (%#)', async (response, text) => {
        request.mockResolvedValue(response);
        const { store } = open();
        type('passwordNew', 'new');
        type('passwordConfirm', 'new');

        await save();

        expect(toast.error).toHaveBeenCalledWith(text);
        expect(toast.success).not.toHaveBeenCalled();
        expect(input('passwordNew').value).toBe('new');
        expect(store.getState().auth.user.firstName).toBe('Jane');
    });

    it.each([
        [{ response: { data: { message: 'Email taken' } } }, 'Email taken'],
        [new Error('x'), 'Update failed'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        open();

        await save();

        expect(toast.error).toHaveBeenCalledWith(text);
    });
});
