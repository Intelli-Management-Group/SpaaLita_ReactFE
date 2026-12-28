import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateUserAddress } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import Addresses from './Addresses';

vi.mock('../../Services/UserServices', () => ({ updateUserAddress: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = vi.mocked(updateUserAddress);
const billing = {
    firstName: 'Jane', lastName: 'Doe', address1: '1 Main St', address2: 'Unit 2', country: 'CA',
    state: 'BC', city: 'Victoria', postcode: 'V9B', phone: '250', email: 'j@x.ca',
};
const shipping = { ...billing, firstName: 'Sam', address2: '' };
const user = { id: 'u1', billing, shipping };
const open = (value: object | null = user) =>
    renderWithProviders(<Addresses />, { state: { auth: { user: value } } });

const boxes = () => [...document.querySelectorAll<HTMLElement>('.address-box')];
const field = (box: number, name: string) => boxes()[box].querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const type = (box: number, name: string, value: string) => fireEvent.change(field(box, name), { target: { value } });
const forms = () => document.querySelectorAll('form');
const save = () => act(async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Addresses' })[0]);
});

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, message: 'Addresses saved' });
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
});
afterEach(cleanup);

describe('Addresses', () => {
    it('shows the saved addresses with the forms closed', () => {
        open();

        expect(boxes()[0].textContent).toContain('Jane Doe 1 Main St, Unit 2Victoria, BC V9BCA 250 | j@x.ca');
        expect(boxes()[1].textContent).toContain('Sam Doe 1 Main St Victoria, BC V9B CA');
        expect(forms()).toHaveLength(0);
    });

    it('defaults to Canada with empty fields', () => {
        open(null);
        fireEvent.click(screen.getByText('Edit'));
        fireEvent.click(screen.getByText('Add'));

        for (const box of [0, 1]) {
            expect(field(box, 'country').value).toBe('CA');
            expect(field(box, 'country').readOnly).toBe(true);
            expect(field(box, 'firstName').value).toBe('');
        }
    });

    it.each([
        ['Edit', 0],
        ['Add', 1],
    ])('opens and closes the form with "%s", Close and Cancel', (link) => {
        open();

        fireEvent.click(screen.getByText(link));
        expect(forms()).toHaveLength(1);
        fireEvent.click(screen.getByText('Close'));
        expect(forms()).toHaveLength(0);

        fireEvent.click(screen.getByText(link));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(forms()).toHaveLength(0);
    });

    // Current behaviour (bug): Cancel does not discard edits, so unsaved values stay on screen
    it('keeps unsaved edits after Cancel', () => {
        const { store } = open();
        fireEvent.click(screen.getByText('Edit'));
        type(0, 'city', 'Langford');

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(boxes()[0].textContent).toContain('Langford');
        expect(store.getState().auth.user.billing.city).toBe('Victoria');
    });

    it('does not submit on Enter', () => {
        open();
        fireEvent.click(screen.getByText('Edit'));

        expect(fireEvent.submit(forms()[0])).toBe(false);
        expect(request).not.toHaveBeenCalled();
    });

    it('saves both edited addresses, stores them and closes the forms', async () => {
        const { store } = open();
        fireEvent.click(screen.getByText('Edit'));
        fireEvent.click(screen.getByText('Add'));
        const edits = {
            firstName: 'A', lastName: 'B', address1: '9 Side Rd', address2: 'PH', city: 'Sooke', state: 'ON', postcode: 'K1A',
        };
        for (const [name, value] of Object.entries(edits)) {
            type(0, name, value);
            type(1, name, value);
        }
        type(0, 'phone', '999');
        type(0, 'email', 'a@b.ca');

        await save();

        const expected = {
            billing: { ...billing, ...edits, phone: '999', email: 'a@b.ca' },
            shipping: expect.objectContaining(edits),
        };
        expect(request).toHaveBeenCalledWith('u1', expected);
        expect(store.getState().auth.user.billing.city).toBe('Sooke');
        expect(store.getState().auth.user.shipping.city).toBe('Sooke');
        expect(toast.success).toHaveBeenCalledWith('Addresses saved');
        expect(forms()).toHaveLength(0);
    });

    it('prefers what the server saved', async () => {
        request.mockResolvedValue({
            success: true,
            data: { billing: { ...billing, city: 'Server City' }, shipping: { ...shipping, city: 'Ship City' } },
        });
        const { store } = open();
        fireEvent.click(screen.getByText('Edit'));

        await save();

        expect(store.getState().auth.user.billing.city).toBe('Server City');
        expect(boxes()[1].textContent).toContain('Ship City');
    });

    // No field is validated although they are marked "*"
    it('sends empty "required" fields', async () => {
        open(null);
        fireEvent.click(screen.getByText('Edit'));

        await save();

        expect(request).toHaveBeenCalledWith(undefined, expect.objectContaining({
            billing: expect.objectContaining({ firstName: '', postcode: '' }),
        }));
    });

    it('disables the button while saving', async () => {
        let finish!: (value: { success: boolean }) => void;
        request.mockReturnValue(new Promise(resolve => { finish = resolve; }));
        open();
        fireEvent.click(screen.getByText('Add'));

        await save();
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Saving...' }).disabled).toBe(true);

        await act(async () => finish({ success: false }));
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save Addresses' }).disabled).toBe(false);
    });

    it.each([
        [{ success: false, message: 'Bad postcode' }, 'Bad postcode'],
        [{ success: false }, 'Failed to update addresses'],
    ])('keeps the form open on failure (%#)', async (response, text) => {
        request.mockResolvedValue(response);
        open();
        fireEvent.click(screen.getByText('Edit'));

        await save();

        expect(toast.error).toHaveBeenCalledWith(text);
        expect(forms()).toHaveLength(1);
    });

    it.each([
        [{ response: { data: { message: 'Too long' } } }, 'Too long'],
        [new Error('x'), 'Failed to update addresses'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        open();
        fireEvent.click(screen.getByText('Edit'));

        await save();

        expect(toast.error).toHaveBeenCalledWith(text);
        expect(screen.getByRole('button', { name: 'Save Addresses' })).toBeTruthy();
    });
});

describe('Addresses: shipping form', () => {
    it('shows an empty country when none is saved', () => {
        open({ ...user, shipping: { ...shipping, country: '' } });
        fireEvent.click(screen.getByText('Add'));

        expect(field(1, 'country').value).toBe('');
    });

    it('does not reload the page when the form is submitted', () => {
        open();
        fireEvent.click(screen.getByText('Add'));

        expect(fireEvent.submit(forms()[0])).toBe(false);
    });
});
