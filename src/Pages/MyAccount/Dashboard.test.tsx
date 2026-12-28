import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import Dashboard from './Dashboard';

afterEach(cleanup);

describe('Dashboard', () => {
    it('greets the user by name', () => {
        renderWithProviders(<Dashboard userName="jane" />);
        expect(screen.getByText('jane').closest('p')?.textContent).toBe('Hello jane!');
    });

    it.each([
        ['recent orders', '/my-account/orders'],
        ['shipping and billing addresses', '/my-account/addresses'],
        ['edit your password and account details', '/my-account/account-details'],
    ])('navigates from "%s"', (text, url) => {
        renderWithProviders(<Dashboard userName="jane" />, { route: '/my-account' });
        fireEvent.click(screen.getByText(text));
        expect(screen.getByTestId('location').textContent).toBe(url);
    });
});
