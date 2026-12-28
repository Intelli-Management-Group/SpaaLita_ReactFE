import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import BookNowButton from './BookNowButton';
import { FRESHA_BOOK_NOW_URL } from '../../utils/constants';

afterEach(cleanup);

describe('BookNowButton', () => {
    it('links to Fresha booking in a new tab by default, with bold text', () => {
        const { container } = render(<BookNowButton />);
        const link = screen.getByRole('link', { name: 'BOOK NOW!' });
        expect(link.getAttribute('href')).toBe(FRESHA_BOOK_NOW_URL);
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noopener noreferrer');
        expect(link.querySelector('strong')).not.toBeNull();
        expect(container.querySelector('.wp-block-button')?.classList.contains('mt-0')).toBe(true);
        expect(container.querySelector('.wp-block-button')?.classList.contains('mb-0')).toBe(true);
    });

    it('applies custom text, url and classes, without bold', () => {
        const { container } = render(
            <BookNowButton text="Reserve" url="https://example.com/x" className="extra" marginTop="mt-4" marginBottom="mb-5" showStrong={false} />,
        );
        const link = screen.getByRole('link', { name: 'Reserve' });
        expect(link.getAttribute('href')).toBe('https://example.com/x');
        expect(link.querySelector('strong')).toBeNull();
        expect((container.firstChild as HTMLElement).classList.contains('extra')).toBe(true);
        expect(container.querySelector('.wp-block-button.mt-4.mb-5')).not.toBeNull();
    });
});
