import { cleanup, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { useParams } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SERVICE_DETAILS, SERVICES_LIST } from './Pages/Services/ServicesConstants';
import { makeStore } from './test/utils';

const { stub } = vi.hoisted(() => ({ stub: (name: string) => () => ({ default: () => <p data-testid="page">{name}</p> }) }));
vi.mock('./Component/Header/Header', () => ({ default: () => <header>header</header> }));
vi.mock('./Component/TidioChat/TidioChat', () => ({ default: () => <aside>chat</aside> }));
vi.mock('react-toastify', () => ({ ToastContainer: () => <div id="toasts" /> }));
vi.mock('./Pages/Home/HomeScreen', stub('home'));
vi.mock('./Pages/Services/ServicesPage', stub('services'));
vi.mock('./Pages/Services/ServiceDetailPage', () => ({
    default: ({ service }: { service: { path: string } }) => <p data-testid="page">detail {service.path}</p>,
}));
vi.mock('./Pages/Contact/ContactPage', stub('contact'));
vi.mock('./Pages/GiftCard/GiftCard', stub('giftcard'));
vi.mock('./Pages/MonthlySpecial/MonthlySpecial', stub('monthly'));
vi.mock('./Pages/BookingPolicy/BookingPolicy', stub('policy'));
vi.mock('./Pages/Gallery/Gallery', stub('gallery'));
vi.mock('./Pages/CartAndCheckout/Cart', stub('cart'));
vi.mock('./Pages/CartAndCheckout/Checkout', stub('checkout'));
vi.mock('./Pages/Shop/Shop', stub('shop'));
vi.mock('./Pages/ProductsDetails/ProductDetails', () => ({
    default: () => <p data-testid="page">product {useParams().itemName}</p>,
}));
vi.mock('./Pages/MyAccount/MyAccount', stub('account'));
vi.mock('./Pages/MyAccount/LostPassword', stub('lost'));
vi.mock('./Pages/CartAndCheckout/OrderReceived', () => ({
    default: () => <p data-testid="page">received {useParams().orderId}</p>,
}));
vi.mock('./Pages/MyAccount/ResetPassword', () => ({
    default: () => <p data-testid="page">reset {useParams().token}</p>,
}));
vi.mock('./Pages/NotFound/NotFound', stub('not found'));

const visit = (url: string, isLoggedIn = false) => {
    window.history.pushState({}, '', url);
    const view = render(<Provider store={makeStore({ auth: { isLoggedIn } })}><App /></Provider>);
    return { ...view, page: () => view.getByTestId('page').textContent };
};
afterEach(cleanup);

describe('App routing', () => {
    it.each([
        ['/', 'home'], ['/home', 'home'], ['/services', 'services'], ['/giftcard', 'giftcard'], ['/shop', 'shop'],
        ['/product/rose-oil', 'product rose-oil'], ['/cart', 'cart'], ['/checkout', 'checkout'],
        ['/checkout/order-received/42', 'received 42'], ['/monthly-specials', 'monthly'], ['/contact', 'contact'],
        ['/spa-policy', 'policy'], ['/spa-policy/', 'policy'], ['/gallery', 'gallery'],
        ['/my-account/lost-password', 'lost'], ['/my-account/reset-password/abc', 'reset abc'],
        ['/reset-password/xyz', 'reset xyz'], ['/nope', 'not found'], ['/product', 'not found'],
    ])('%s shows %s', (url, expected) => {
        expect(visit(url).page()).toBe(expected);
    });

    it.each(SERVICE_DETAILS.flatMap(s => [s.path, ...(s.aliases ?? [])].map(url => [url, s.path])))(
        '%s shows the %s detail page', (url, path) => {
            expect(visit(url).page()).toBe(`detail ${path}`);
        });

    it('every card of the services overview leads to a detail page', () => {
        for (const { link } of SERVICES_LIST) {
            expect(visit(`/${link}`).page()).toMatch(/^detail /);
            cleanup();
        }
    });

    it.each(['/my-account', '/my-account/orders'])('asks a logged-out visitor of %s to log in', (url) => {
        expect(visit(url).getByRole('button', { name: 'Login' })).toBeTruthy();
        expect(window.location.pathname).toBe(url);
    });

    it.each(['/my-account', '/my-account/orders'])('shows %s to a logged-in user', (url) => {
        expect(visit(url, true).page()).toBe('account');
    });

    it('always renders the header, toast container and chat', () => {
        const { container } = visit('/nope');
        expect(container.querySelector('header')).not.toBeNull();
        expect(container.querySelector('#toasts')).not.toBeNull();
        expect(container.querySelector('aside')).not.toBeNull();
    });
});
