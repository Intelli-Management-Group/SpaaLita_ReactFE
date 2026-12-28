import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Pagination from './Pagination';

afterEach(cleanup);

const setup = (currentPage: number, totalPages: number, maxVisiblePages?: number) => {
    const onPageChange = vi.fn();
    const view = render(
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={onPageChange} maxVisiblePages={maxVisiblePages} />,
    );
    const labels = () => Array.from(view.container.querySelectorAll('.pagination-numbers > div'), el => el.textContent);
    const [prev, next] = Array.from(view.container.querySelectorAll<HTMLElement>('.pagination-arrow'));
    return { ...view, onPageChange, labels, prev, next };
};

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

describe('Pagination', () => {
    it.each([0, 1])('renders nothing for %i pages', total => {
        const { container } = setup(1, total);
        expect(container.innerHTML).toBe('');
    });

    it.each([2, 3, 10])('lists all of %i pages without ellipsis', total => {
        expect(setup(1, total).labels()).toEqual(range(1, total));
    });

    it('puts a trailing ellipsis near the start', () => {
        expect(setup(1, 20).labels()).toEqual([...range(1, 10), '...', '20']);
    });

    it('puts ellipses on both sides in the middle', () => {
        // 11 middle pages are shown although maxVisiblePages is 10
        expect(setup(10, 20).labels()).toEqual(['1', '...', ...range(5, 15), '...', '20']);
    });

    it('puts a leading ellipsis near the end', () => {
        expect(setup(20, 20).labels()).toEqual(['1', '...', ...range(11, 20)]);
    });

    it('honours maxVisiblePages', () => {
        expect(setup(10, 20, 4).labels()).toEqual(['1', '...', ...range(8, 12), '...', '20']);
    });

    it('marks only the current page active', () => {
        const { container } = setup(3, 5);
        const active = container.querySelectorAll('.pagination-page.active');
        expect(active.length).toBe(1);
        expect(active[0].textContent).toBe('3');
    });

    it('selects a clicked page, and ignores the ellipsis', () => {
        const { onPageChange } = setup(1, 20);
        fireEvent.click(screen.getByText('...'));
        expect(onPageChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByText('20'));
        expect(onPageChange).toHaveBeenCalledWith(20);
    });

    it('moves one page with the arrows', () => {
        const { onPageChange, prev, next } = setup(3, 5);
        fireEvent.click(prev);
        fireEvent.click(next);
        expect(onPageChange.mock.calls).toEqual([[2], [4]]);
    });

    it('disables previous on the first page', () => {
        const { onPageChange, prev, next } = setup(1, 5);
        expect(prev.classList.contains('disabled')).toBe(true);
        expect(next.classList.contains('disabled')).toBe(false);
        fireEvent.click(prev);
        expect(onPageChange).not.toHaveBeenCalled();
    });

    it('disables next on the last page', () => {
        const { onPageChange, next } = setup(5, 5);
        expect(next.classList.contains('disabled')).toBe(true);
        fireEvent.click(next);
        expect(onPageChange).not.toHaveBeenCalled();
    });
});
