import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllGallery } from '../../Services/GalleryServices';
import Gallery from './Gallery';

vi.mock('../../Services/GalleryServices', () => ({ getAllGallery: vi.fn() }));

// Stand-in for the slider: renders every slide and each custom control
vi.mock('react-image-gallery', () => ({
    default: (props: {
        items: { original: string }[];
        renderItem: (item: object) => ReactNode;
        renderLeftNav: (onClick: () => void) => ReactNode;
        renderRightNav: (onClick: () => void) => ReactNode;
        renderFullscreenButton: (onClick: () => void) => ReactNode;
        renderCustomControls: () => ReactNode;
        autoPlay: boolean;
    }) => (
        <div data-testid="slider" data-autoplay={String(props.autoPlay)}>
            {props.items.map((item, i) => <div key={i} className="slide">{props.renderItem(item)}</div>)}
            {props.renderLeftNav(() => {})}
            {props.renderRightNav(() => {})}
            {props.renderFullscreenButton(() => {})}
            {props.renderCustomControls()}
        </div>
    ),
}));

const request = vi.mocked(getAllGallery);
const slides = () => document.querySelectorAll('.slide');
const video = () => screen.getByLabelText<HTMLVideoElement>("Spa A'lita Video");

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, data: [{ url: 'https://x/a.jpg' }, {}] });
});
afterEach(cleanup);

describe('Gallery', () => {
    it('shows a loading state', () => {
        request.mockReturnValue(new Promise(() => {}));
        render(<Gallery />);
        expect(screen.getByText('Loading gallery...')).toBeTruthy();
    });

    it('shows the video first, then the images, without auto sliding', async () => {
        render(<Gallery />);
        await screen.findByTestId('slider');

        expect(slides()).toHaveLength(3);
        expect(slides()[0].querySelector('video')).toBe(video());
        expect(video().loop).toBe(true);
        const images = screen.getAllByAltText("Spa A'lita Home Banner");
        expect(images.map(i => i.getAttribute('src'))).toEqual(['https://x/a.jpg', null]);
        expect(screen.getByTestId('slider').dataset.autoplay).toBe('false');
    });

    it.each([
        ['the request fails', { success: false }],
        ['there is no data', { success: true }],
        ['the list is empty', { success: true, data: [] }],
    ])('shows only the video when %s', async (_label, response) => {
        request.mockResolvedValue(response);
        render(<Gallery />);
        await screen.findByTestId('slider');

        expect(slides()).toHaveLength(1);
        expect(video()).toBeTruthy();
    });

    it('shows only the video when the request rejects', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        request.mockRejectedValue(new Error('x'));
        render(<Gallery />);
        await screen.findByTestId('slider');

        expect(slides()).toHaveLength(1);
        expect(warn).toHaveBeenCalled();
    });

    // Current behaviour: the links point to the social networks' front pages, not the spa's profiles
    it('renders the social links', async () => {
        render(<Gallery />);
        await screen.findByRole('navigation', { name: 'Social media' });

        expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual([
            'https://www.facebook.com/', 'https://twitter.com/', 'https://www.linkedin.com/',
            'https://www.pinterest.com/', 'https://www.tumblr.com/',
        ]);
    });
});
