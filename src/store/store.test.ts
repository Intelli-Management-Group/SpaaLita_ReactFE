import { beforeEach, describe, expect, it, vi } from 'vitest';

const load = async () => {
    vi.resetModules();
    const mod = await import('./store');
    await new Promise<void>(resolve => {
        if (mod.persistor.getState().bootstrapped) return resolve();
        const stop = mod.persistor.subscribe(() => {
            if (mod.persistor.getState().bootstrapped) { stop(); resolve(); }
        });
    });
    return mod;
};
const saved = (key: string) => Object.keys(JSON.parse(localStorage.getItem(key)!)).filter(k => k !== '_persist').sort();

describe('store', () => {
    beforeEach(() => localStorage.clear());

    it('persists only the cart items, and the whole auth session', async () => {
        const { store, persistor } = await load();
        const { addToCart, applyCouponToCart } = await import('./cartSlice');
        const { login } = await import('./authSlice');
        store.dispatch(addToCart({ id: 'p1', name: 'Oil', price: 10, image: '' }));
        store.dispatch(applyCouponToCart({ couponCode: 'S', discountAmount: 1, totalAfterDiscount: 9 }));
        store.dispatch(login({ user: { id: '1' }, token: 'tok' }));
        await persistor.flush();
        expect(saved('persist:cart')).toEqual(['items']);
        expect(saved('persist:auth')).toEqual(['isLoggedIn', 'token', 'user']);
    });

    it('rehydrates a previous visit', async () => {
        localStorage.setItem('persist:cart', JSON.stringify({ items: JSON.stringify([{ id: 'a', qty: 2 }]) }));
        localStorage.setItem('persist:auth', JSON.stringify({ isLoggedIn: 'true', token: '"tok"' }));
        const { store } = await load();
        expect(store.getState().cart.items).toEqual([{ id: 'a', qty: 2 }]);
        expect(store.getState().cart.discountAmount).toBe(0);
        expect(store.getState().auth).toMatchObject({ isLoggedIn: true, token: 'tok' });
    });
});
