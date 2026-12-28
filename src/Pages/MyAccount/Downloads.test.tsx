import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import Downloads from './Downloads';

afterEach(cleanup);

describe('Downloads', () => {
    it('shows the empty state', () => {
        renderWithProviders(<Downloads />);
        expect(document.querySelector('[role="status"]')!.textContent).toContain('No downloads available yet.');
    });

    it('sends the user to the shop', () => {
        renderWithProviders(<Downloads />);
        fireEvent.click(screen.getByRole('button', { name: 'Browse products' }));
        expect(screen.getByTestId('location').textContent).toBe('/shop');
    });
});
