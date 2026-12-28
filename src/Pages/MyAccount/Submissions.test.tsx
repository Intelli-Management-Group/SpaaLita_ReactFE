import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Submissions from './Submissions';

afterEach(cleanup);

describe('Submissions', () => {
    it('shows the empty state', () => {
        render(<Submissions />);
        expect(screen.getByRole('status').textContent).toContain('No submission yet.');
        expect(screen.queryByRole('button')).toBeNull();
    });
});
