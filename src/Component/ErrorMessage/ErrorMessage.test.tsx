import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ErrorMessage from './ErrorMessage';

afterEach(cleanup);

describe('ErrorMessage', () => {
    it('shows the given message', () => {
        render(<ErrorMessage message="Something broke" />);
        expect(screen.getByText('Something broke').closest('.error-message')).not.toBeNull();
    });
});
