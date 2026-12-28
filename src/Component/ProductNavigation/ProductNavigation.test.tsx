import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ProductNavigation from './ProductNavigation';

afterEach(cleanup);

const setup = (isFirstProduct: boolean, isLastProduct: boolean) => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(<ProductNavigation isFirstProduct={isFirstProduct} isLastProduct={isLastProduct} onPrevious={onPrevious} onNext={onNext} />);
    return { onPrevious, onNext };
};
const previous = () => screen.queryByTestId('KeyboardBackspaceIcon');
const next = () => screen.queryByTestId('ArrowRightAltIcon');

describe('ProductNavigation', () => {
    it('offers both directions in the middle of a list', () => {
        const { onPrevious, onNext } = setup(false, false);
        fireEvent.click(previous()!);
        expect(onPrevious).toHaveBeenCalledTimes(1);
        expect(onNext).not.toHaveBeenCalled();
        fireEvent.click(next()!);
        expect(onNext).toHaveBeenCalledTimes(1);
    });

    it('hides previous on the first product', () => {
        setup(true, false);
        expect(previous()).toBeNull();
        expect(next()).not.toBeNull();
    });

    it('hides next on the last product', () => {
        setup(false, true);
        expect(previous()).not.toBeNull();
        expect(next()).toBeNull();
    });

    it('shows no arrows for a single product', () => {
        setup(true, true);
        expect(previous()).toBeNull();
        expect(next()).toBeNull();
    });
});
