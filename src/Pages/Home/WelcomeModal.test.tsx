import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME_URLS } from './homeConstants';
import WelcomeModal from './WelcomeModal';

afterEach(cleanup);

const open = (props: Partial<Parameters<typeof WelcomeModal>[0]> = {}) => {
    const onClose = vi.fn();
    const view = render(<WelcomeModal show onClose={onClose} monthlySpecialUrl="" {...props} />);
    return { onClose, ...view };
};
const special = () => screen.getByAltText('February Specials').getAttribute('src');

describe('WelcomeModal', () => {
    it('renders nothing when hidden', () => {
        const { container } = open({ show: false });
        expect(container.innerHTML).toBe('');
    });

    it('is a labelled modal dialog', () => {
        open();
        expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
        expect(screen.getByAltText("Spa A'lita Logo")).toBeTruthy();
    });

    it('shows the current special', () => {
        open({ monthlySpecialUrl: 'https://x/dec.png' });
        expect(special()).toBe('https://x/dec.png');
    });

    // The fallback image and the alt text are hardcoded to February
    it('falls back to the February image', () => {
        open();
        expect(special()).toBe(HOME_URLS.MONTHLY_SPECIAL);
    });

    it('closes from the button', () => {
        const { onClose } = open();
        fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes on Escape only', () => {
        const { onClose } = open();

        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' });
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
