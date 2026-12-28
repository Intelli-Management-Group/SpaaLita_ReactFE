import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import authReducer from '../store/authSlice';
import cartReducer from '../store/cartSlice';

const reducer = combineReducers({ cart: cartReducer, auth: authReducer });

/** A fresh, unpersisted store with the app's reducers */
export const makeStore = (state: { cart?: object; auth?: object } = {}) => {
    const empty = reducer(undefined, { type: 'init' });

    return configureStore({
        reducer,
        preloadedState: {
            cart: { ...empty.cart, ...state.cart },
            auth: { ...empty.auth, ...state.auth },
        },
    });
};

const Location = () => {
    const { pathname, search } = useLocation();
    return <output data-testid="location">{pathname + search}</output>;
};

interface Options {
    /** Initial URL, or a location with router state */
    route?: string | { pathname: string; search?: string; state?: unknown };
    /** Route pattern of the element, e.g. /product/:itemName */
    path?: string;
    state?: Parameters<typeof makeStore>[0];
}

/** Renders inside the Redux store and a router; data-testid="location" holds the current URL */
export const renderWithProviders = (ui: ReactElement, { route = '/', path = '*', state }: Options = {}) => {
    const store = makeStore(state);
    const wrapper = ({ children }: { children: ReactNode }) => (
        <Provider store={store}>
            <MemoryRouter initialEntries={[route]}>
                {children}
                <Location />
            </MemoryRouter>
        </Provider>
    );

    return { store, ...render(<Routes><Route path={path} element={ui} /><Route path="*" element={null} /></Routes>, { wrapper }) };
};
