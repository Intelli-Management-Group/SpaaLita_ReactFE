import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import Header from './Header';
import { addToCart } from '../../store/cartSlice';
import { FRESHA_BOOK_NOW_URL } from '../../utils/constants';
import { renderWithProviders } from '../../test/utils';

afterEach(cleanup);

const location = () => screen.getByTestId('location').textContent;
const badge = () => document.querySelector('.MuiBadge-badge')!;
const item = (id: string, qty: number) => ({ id, name: id, price: 1, qty, image: '' });

describe('Header', () => {
    it.each([
        ['Home', '/'],
        ['Services', '/services'],
        ['Facials', '/facials'],
        ['Massages', '/massages'],
        ['Acupressure', '/acupressure'],
        ['Manicures and Pedicures', '/manicures-and-pedicures'],
        ['Body Treatments', '/body-treatments'],
        ['Waxing', '/waxing'],
        ['Laser Hair Removal', '/laser-hair-removal'],
        ['Brows and Lashes', '/brows-and-lashes'],
        ['Spa Packages', '/spa-packages'],
        ['Gift Card', '/giftcard'],
        ['Shop', '/shop'],
        ['Monthly Specials', '/monthly-specials'],
        ['Contact', '/contact'],
        ['Booking Policy', '/spa-policy'],
        ['Gallery', '/gallery'],
        ['Cart', '/cart'],
    ])('navigates from "%s" to %s', (label, path) => {
        renderWithProviders(<Header />, { route: '/start' });
        fireEvent.click(screen.getByText(label));
        expect(location()).toBe(path);
    });

    it('goes home from the logo', () => {
        renderWithProviders(<Header />, { route: '/shop' });
        fireEvent.click(screen.getByAltText('Logo'));
        expect(location()).toBe('/');
    });

    it('links Book NOW to Fresha in a new tab', () => {
        renderWithProviders(<Header />);
        const link = screen.getByRole('link', { name: 'Book NOW!' });
        expect(link.getAttribute('href')).toBe(FRESHA_BOOK_NOW_URL);
        expect(link.getAttribute('target')).toBe('_blank');
    });

    it('toggles the mobile menu and closes it after navigating', () => {
        renderWithProviders(<Header />);
        const toggle = screen.getByRole('button', { name: 'Toggle navigation' });
        const menu = document.getElementById('menubar')!;
        expect(menu.classList.contains('hide-menu')).toBe(true);

        fireEvent.click(toggle);
        expect(menu.classList.contains('show-menu')).toBe(true);
        fireEvent.click(toggle);
        expect(menu.classList.contains('hide-menu')).toBe(true);

        fireEvent.click(toggle);
        fireEvent.click(screen.getByText('Shop'));
        expect(menu.classList.contains('hide-menu')).toBe(true);
    });

    it('hides the badge for an empty cart', () => {
        renderWithProviders(<Header />);
        expect(badge().classList.contains('MuiBadge-invisible')).toBe(true);
    });

    it('counts quantities, not lines, and updates with the cart', () => {
        const { store } = renderWithProviders(<Header />, { state: { cart: { items: [item('a', 2), item('b', 3)] } } });
        expect(badge().textContent).toBe('5');
        act(() => {
            store.dispatch(addToCart(item('a', 1)));
        });
        expect(badge().textContent).toBe('6');
    });

    it('has no account icon for a guest', () => {
        renderWithProviders(<Header />);
        expect(screen.queryByTestId('PersonIcon')).toBeNull();
        expect(document.querySelector('.user-logged-in')).toBeNull();
    });

    it('links a logged-in user to their account', () => {
        renderWithProviders(<Header />, { state: { auth: { isLoggedIn: true } } });
        expect(document.querySelector('.user-logged-in')).not.toBeNull();
        fireEvent.click(screen.getByTestId('PersonIcon'));
        expect(location()).toBe('/my-account');
    });
});
