import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import LoadingSpinner from './LoadingSpinner';

afterEach(cleanup);

describe('LoadingSpinner', () => {
    it('shows "Loading..." by default', () => {
        render(<LoadingSpinner />);
        expect(screen.getByText('Loading...')).toBeTruthy();
    });

    it('shows a custom message', () => {
        render(<LoadingSpinner message="Fetching orders" />);
        expect(screen.getByText('Fetching orders')).toBeTruthy();
        expect(screen.queryByText('Loading...')).toBeNull();
    });
});
