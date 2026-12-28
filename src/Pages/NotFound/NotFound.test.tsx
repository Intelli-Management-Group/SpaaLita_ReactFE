import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import NotFound from './NotFound';

afterEach(cleanup);

describe('NotFound', () => {
    it('explains that the page does not exist', () => {
        render(<NotFound />);
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('404 - Page Not Found');
        expect(screen.getByText("The page you're looking for doesn't exist.")).toBeTruthy();
    });
});
