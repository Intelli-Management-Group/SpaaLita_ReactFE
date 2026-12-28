import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSeoPage } from '../../hooks/useSeoPage';
import { renderWithProviders } from '../../test/utils';
import HomeScreen from './HomeScreen';
import { CONTENT, STORAGE_KEYS } from './homeConstants';
import { useWelcomeModal } from './useWelcomeModal';

vi.mock('./useWelcomeModal', () => ({ useWelcomeModal: vi.fn() }));
vi.mock('../../hooks/useSeoPage', () => ({ useSeoPage: vi.fn() }));
vi.mock('../../Component/ContactSection/ContactSection', () => ({ default: () => <div data-testid="contact" /> }));
vi.mock('../../Component/Footer/Footer', () => ({ default: () => <footer /> }));

const closeModal = vi.fn();
const modal = (showModal: boolean) =>
    vi.mocked(useWelcomeModal).mockReturnValue({ showModal, closeModal, monthlySpecialUrl: 'https://x/s.png', isLoading: false });
const open = () => renderWithProviders(<HomeScreen />);
const url = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    closeModal.mockReset();
    modal(false);
    vi.mocked(useSeoPage).mockReturnValue(undefined);
});
afterEach(cleanup);

describe('HomeScreen', () => {
    it('renders the main sections with the default heading', () => {
        open();

        expect(screen.getByRole('heading', { name: 'Day Spa in Langford, BC' })).toBeTruthy();
        expect(screen.getByText(CONTENT.WHO_WE_ARE.DESCRIPTION)).toBeTruthy();
        expect(screen.getByText(CONTENT.BUSINESS_HOURS.TITLE)).toBeTruthy();
        expect(screen.getByTestId('contact')).toBeTruthy();
        expect(screen.getByTitle("Spa A'lita Location")).toBeTruthy();
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(useSeoPage).toHaveBeenCalledWith('home');
        expect(useWelcomeModal).toHaveBeenCalledWith(STORAGE_KEYS.HOME_MODAL_SHOWN);
    });

    it('uses the SEO heading and content', () => {
        vi.mocked(useSeoPage).mockReturnValue({
            h1: 'SEO heading', aiOverview: 'Overview text', sections: [], faqs: [],
        } as unknown as ReturnType<typeof useSeoPage>);
        open();

        expect(screen.getByRole('heading', { name: 'SEO heading' })).toBeTruthy();
        expect(screen.getByText('Overview text')).toBeTruthy();
    });

    it('shows the welcome modal and closes it', () => {
        modal(true);
        open();

        fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));

        expect(screen.getByAltText('February Specials').getAttribute('src')).toBe('https://x/s.png');
        expect(closeModal).toHaveBeenCalled();
    });

    it('opens services by click', () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: 'View our services' }));
        expect(url()).toBe('/services');
    });

    it('opens services with Enter but not other keys', () => {
        open();
        const link = screen.getByRole('button', { name: 'View our services' });

        fireEvent.keyDown(link, { key: 'a' });
        expect(url()).toBe('/');
        fireEvent.keyDown(link, { key: 'Enter' });
        expect(url()).toBe('/services');
    });

    it('opens gift cards', () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: 'Purchase gift card' }));
        expect(url()).toBe('/giftcard');
    });
});
