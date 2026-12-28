import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, storage } from './storage';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => vi.restoreAllMocks());

describe.each([
    ['localStorage', storage], ['sessionStorage', sessionStore],
] as const)('%s wrapper', (area, store) => {
    it('writes, reads, checks and removes in its own area', () => {
        expect(store.getItem('k')).toBeNull();
        expect(store.hasItem('k')).toBe(false);
        expect(store.setItem('k', 'v')).toBe(true);
        expect(window[area].getItem('k')).toBe('v');
        expect(store.hasItem('k')).toBe(true);
        expect(store.getItem('k')).toBe('v');
        expect(store.removeItem('k')).toBe(true);
        expect(window[area].getItem('k')).toBeNull();
    });

    it('round-trips JSON', () => {
        expect(store.setJSON('j', { a: [1] })).toBe(true);
        expect(store.getJSON('j')).toEqual({ a: [1] });
        expect(store.getJSON('missing')).toBeNull();
    });

    it('returns null for invalid JSON and false for unserialisable values', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        window[area].setItem('bad', '{');
        expect(store.getJSON('bad')).toBeNull();
        const circular: { self?: unknown } = {};
        circular.self = circular;
        expect(store.setJSON('c', circular)).toBe(false);
        expect(log).toHaveBeenCalledTimes(2);
    });

    it('does not throw when storage is unavailable', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const blocked = () => { throw new Error('blocked'); };
        for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
            vi.spyOn(Storage.prototype, method).mockImplementation(blocked);
        }
        expect(store.getItem('k')).toBeNull();
        expect(store.setItem('k', 'v')).toBe(false);
        expect(store.removeItem('k')).toBe(false);
        expect(store.hasItem('k')).toBe(false);
        expect(store.getJSON('k')).toBeNull();
        expect(store.setJSON('k', 1)).toBe(false);
        expect(log).toHaveBeenCalledTimes(5);
    });
});
