import { act, cleanup, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it } from 'vitest';
import { makeStore } from '../test/utils';
import { addToCart } from './cartSlice';
import { useAppDispatch, useAppSelector } from './hooks';

afterEach(cleanup);

describe('typed redux hooks', () => {
    it('dispatch updates what the selector returns', () => {
        const store = makeStore();
        const { result } = renderHook(() => ({ dispatch: useAppDispatch(), count: useAppSelector(s => s.cart.items.length) }), {
            wrapper: ({ children }: { children: ReactNode }) => createElement(Provider, { store, children }),
        });
        expect(result.current.count).toBe(0);
        act(() => { result.current.dispatch(addToCart({ id: '1', name: 'n', price: 1, image: '' })); });
        expect(result.current.count).toBe(1);
    });
});
