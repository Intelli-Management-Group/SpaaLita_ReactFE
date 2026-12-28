import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getUserOrder } from '../../Services/UserServices';
import { renderWithProviders } from '../../test/utils';
import MyAccount from './MyAccount';

vi.mock('../../Services/UserServices', () => ({
    getUserOrder: vi.fn(),
    updateUser: vi.fn(),
    updateUserAddress: vi.fn(),
}));

const auth = { isLoggedIn: true, token: 't', user: { id: 'u1', userName: 'jane', billing: {}, shipping: {} } };
const open = (route: string | { pathname: string; state?: unknown } = '/my-account') =>
    renderWithProviders(<MyAccount />, { route, path: '/my-account/*', state: { auth } });
const activeTab = (container: HTMLElement) => container.querySelector('li.is-active')?.textContent ?? null;
const url = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    vi.mocked(getUserOrder).mockResolvedValue({ success: true, data: [] });
});
afterEach(cleanup);

describe('MyAccount', () => {
    it('shows the dashboard with the user name by default', () => {
        const { container } = open();

        expect(screen.getByText('jane')).toBeTruthy();
        expect(activeTab(container)).toBe('Dashboard');
    });

    it.each([
        ['Orders', '/my-account/orders', 'No order has been made yet.'],
        ['Downloads', '/my-account/downloads', 'No downloads available yet.'],
        ['Addresses', '/my-account/addresses', 'Billing Address'],
        ['Payment methods', '/my-account/payment-methods', 'No payment methods saved yet.'],
        ['Account Details', '/my-account/account-details', 'Password change'],
        ['Submissions', '/my-account/submissions', 'No submission yet.'],
    ])('opens the %s tab from the sidebar and highlights it', async (label, path, content) => {
        const { container } = open();

        fireEvent.click(screen.getByText(label, { selector: 'nav span' }));

        expect(url()).toBe(path);
        expect(activeTab(container)).toBe(label);
        expect(await screen.findByText(content, { exact: false })).toBeTruthy();
    });

    it('returns to the dashboard from another tab', () => {
        open('/my-account/downloads');
        fireEvent.click(screen.getByText('Dashboard'));
        expect(url()).toBe('/my-account');
    });

    it('ignores a trailing slash when choosing the active tab', () => {
        const { container } = open('/my-account/downloads/');
        expect(activeTab(container)).toBe('Downloads');
    });

    it('highlights no tab on order details', () => {
        const { container } = open({
            pathname: '/my-account/orders/abc',
            state: { order: { _id: 'abc', status: 'paid', totalAmount: 1, items: [] } },
        });

        expect(screen.getByText('Order #abc')).toBeTruthy();
        expect(activeTab(container)).toBeNull();
    });

    // Current behaviour: an unknown sub-route highlights Dashboard and leaves the content empty (no 404)
    it('renders empty content for an unknown sub-route', () => {
        const { container } = open('/my-account/nope');

        expect(activeTab(container)).toBe('Dashboard');
        expect(container.querySelector('.account-content')?.textContent).toBe('');
    });

    it('logs out', () => {
        const { store } = open();

        fireEvent.click(screen.getByText('Logout'));

        expect(store.getState().auth).toEqual({ isLoggedIn: false, user: null, token: null });
    });
});
