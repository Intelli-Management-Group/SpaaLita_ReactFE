import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, screen } from '@testing-library/react';
import ProtectedRoute from './ProtectedRoute';
import { logout } from '../../store/authSlice';
import { renderWithProviders } from '../../test/utils';

afterEach(cleanup);

const ui = <ProtectedRoute><p>Secret account</p></ProtectedRoute>;
const location = () => screen.getByTestId('location').textContent;

describe('ProtectedRoute', () => {
    it('shows a guest the login form and keeps the URL', () => {
        renderWithProviders(ui, { route: '/my-account', path: '/my-account' });
        expect(screen.queryByText('Secret account')).toBeNull();
        expect(screen.getByRole('button', { name: 'Login' })).toBeTruthy();
        expect(location()).toBe('/my-account');
    });

    it('renders children for a logged-in user', () => {
        renderWithProviders(ui, { route: '/my-account', path: '/my-account', state: { auth: { isLoggedIn: true } } });
        expect(screen.getByText('Secret account')).toBeTruthy();
        expect(location()).toBe('/my-account');
    });

    it('shows the login form as soon as the session ends', () => {
        const { store } = renderWithProviders(ui, { route: '/my-account', path: '/my-account', state: { auth: { isLoggedIn: true } } });
        act(() => {
            store.dispatch(logout());
        });
        expect(screen.queryByText('Secret account')).toBeNull();
        expect(screen.getByRole('button', { name: 'Login' })).toBeTruthy();
        expect(location()).toBe('/my-account');
    });
});
