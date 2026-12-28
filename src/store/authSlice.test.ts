import { describe, expect, it } from 'vitest';
import reducer, { login, logout, updateUserAddresses, updateUserProfile } from './authSlice';

const initial = reducer(undefined, { type: 'init' });
const loggedIn = (user: object = { id: '1', name: 'Ann' }) => reducer(initial, login({ user, token: 't' }));

describe('authSlice', () => {
    it('starts logged out', () => {
        expect(initial).toEqual({ isLoggedIn: false, user: null, token: null });
    });

    it('login stores the token and fills in missing addresses', () => {
        expect(loggedIn()).toEqual({
            isLoggedIn: true,
            token: 't',
            user: { id: '1', name: 'Ann', billing: {}, shipping: {} },
        });
    });

    it('login takes _id when there is no id, and prefers id', () => {
        expect(loggedIn({ _id: 'abc' }).user.id).toBe('abc');
        expect(loggedIn({ id: 'x', _id: 'abc' }).user.id).toBe('x');
    });

    it('login keeps saved addresses and replaces null ones', () => {
        const state = loggedIn({ id: '1', billing: { city: 'Victoria' }, shipping: null });
        expect(state.user.billing).toEqual({ city: 'Victoria' });
        expect(state.user.shipping).toEqual({});
    });

    it('login tolerates a null user', () => {
        expect(reducer(initial, login({ user: null, token: 't' })).user).toBeNull();
    });

    it('logout clears the session', () => {
        expect(reducer(loggedIn(), logout())).toEqual(initial);
    });

    it('updateUserProfile merges and keeps existing fields', () => {
        const state = reducer(loggedIn({ id: '1', name: 'Ann', billing: { city: 'A' } }), updateUserProfile({ name: 'Bea' }));
        expect(state.user).toEqual({ id: '1', name: 'Bea', billing: { city: 'A' }, shipping: {} });
    });

    it('updateUserProfile while logged out creates a user without logging in (current behaviour)', () => {
        // Possibly a bug: a late profile response after logout leaves a user in a logged-out state.
        const state = reducer(initial, updateUserProfile({ _id: '9' }));
        expect(state.user.id).toBe('9');
        expect(state.isLoggedIn).toBe(false);
    });

    it('updateUserAddresses replaces only the addresses given', () => {
        const start = loggedIn({ id: '1', billing: { city: 'A' }, shipping: { city: 'B' } });
        const billing = reducer(start, updateUserAddresses({ billing: { city: 'C' } }));
        expect(billing.user.billing).toEqual({ city: 'C' });
        expect(billing.user.shipping).toEqual({ city: 'B' });
        const shipping = reducer(start, updateUserAddresses({ shipping: { city: 'D' } }));
        expect(shipping.user.billing).toEqual({ city: 'A' });
        expect(shipping.user.shipping).toEqual({ city: 'D' });
    });

    it('updateUserAddresses does nothing when logged out', () => {
        expect(reducer(initial, updateUserAddresses({ billing: { city: 'C' } }))).toEqual(initial);
    });
});
