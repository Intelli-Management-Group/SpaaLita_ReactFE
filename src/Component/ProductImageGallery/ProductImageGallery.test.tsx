import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ProductImageGallery from './ProductImageGallery';

afterEach(cleanup);

const thumbs = [{ src: '/a.jpg', alt: 'thumb a' }, { src: '/b.jpg', alt: 'thumb b' }];

const setup = (props: Partial<Parameters<typeof ProductImageGallery>[0]> = {}) => {
    const onImageSelect = vi.fn();
    const view = render(
        <ProductImageGallery
            mainImage={{ src: '/main.jpg', alt: 'main' }}
            thumbnailImages={thumbs}
            selectedImageIndex={0}
            onImageSelect={onImageSelect}
            {...props}
        />,
    );
    const frame = view.container.querySelector<HTMLDivElement>('.main-product-image')!;
    return { ...view, onImageSelect, frame };
};

describe('ProductImageGallery', () => {
    it('shows the main image', () => {
        setup();
        expect(screen.getByAltText('main').getAttribute('src')).toBe('/main.jpg');
    });

    it('shows a placeholder when there is no image', () => {
        setup({ mainImage: null, thumbnailImages: [] });
        expect(screen.getByAltText('Product not found').getAttribute('src')).toContain('productImageNotFound');
    });

    it('selects a thumbnail and highlights the selected one', () => {
        const { onImageSelect } = setup({ selectedImageIndex: 1 });
        expect(screen.getByAltText('thumb b').parentElement!.style.border).toContain('2px solid');
        expect(screen.getByAltText('thumb a').parentElement!.style.border).toContain('1px solid');
        fireEvent.click(screen.getByAltText('thumb a'));
        expect(onImageSelect).toHaveBeenCalledWith(0);
    });

    it('hides thumbnails when there is only one image', () => {
        const { container } = setup({ thumbnailImages: [thumbs[0]] });
        expect(container.querySelector('.product-thumbnails')).toBeNull();
    });

    it('zooms on hover, follows the mouse and resets on leave', () => {
        const { frame } = setup();
        vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, width: 200, height: 400 } as DOMRect);
        const image = screen.getByAltText('main');

        fireEvent.mouseEnter(frame);
        expect(image.style.transform).toBe('scale(2)');
        expect(frame.style.cursor).toBe('zoom-in');

        fireEvent.mouseMove(frame, { clientX: 60, clientY: 320 });
        expect(image.style.transformOrigin).toBe('25% 75%');

        fireEvent.mouseLeave(frame);
        expect(image.style.transform).toBe('scale(1)');
        expect(frame.style.cursor).toBe('default');
    });
});
