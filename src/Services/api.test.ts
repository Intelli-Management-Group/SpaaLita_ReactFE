import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { login, logout } from '../store/authSlice';
import { store } from '../store/store';
import { API_BASE_URL } from '../utils/apiConfig';
import requests, { toErrorResult } from './api';

// Every request goes to this fake adapter, so nothing reaches the network.
const { adapter, captured } = await vi.hoisted(async () => {
    const axios = (await import('axios')).default;
    const adapter = vi.fn();
    axios.defaults.adapter = adapter;
    // Keeps the instance api.ts creates, to reach its interceptors
    const captured: { instance?: import('axios').AxiosInstance } = {};
    const create = axios.create.bind(axios);
    axios.create = config => (captured.instance = create(config));
    return { adapter, captured };
});

type Config = InternalAxiosRequestConfig;
const ok = (data: unknown) => async (config: Config) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
const fail = (status: number, data: unknown = {}) => async (config: Config) => {
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR', config, {},
        { status, data, statusText: '', headers: {}, config });
};
const offline = async (config: Config) => { throw new AxiosError('boom', 'ERR_NETWORK', config, {}); };
const sent = (i = 0): Config => adapter.mock.calls[i][0];

beforeEach(() => {
    adapter.mockReset();
    adapter.mockImplementation(ok({ success: true }));
    store.dispatch(logout());
});
afterEach(() => vi.useRealTimers());

describe('request configuration', () => {
    it('uses the API base URL, JSON headers, a timeout and returns the body', async () => {
        await expect(requests.get('/x')).resolves.toEqual({ success: true });
        expect(sent().baseURL).toBe(API_BASE_URL);
        expect(sent().timeout).toBe(50000);
        expect(sent().headers.Accept).toBe('application/json');
        expect(sent().headers.Authorization).toBeUndefined();
    });

    it('sends the bearer token when logged in', async () => {
        store.dispatch(login({ user: { id: '1' }, token: 'abc' }));
        await requests.get('/x');
        expect(sent().headers.Authorization).toBe('Bearer abc');
    });

    it('does not override an explicit Authorization header', async () => {
        store.dispatch(login({ user: { id: '1' }, token: 'abc' }));
        await requests.get('/x', { a: 1 }, { Authorization: 'Basic z' });
        expect(sent().headers.Authorization).toBe('Basic z');
        expect(sent().params).toEqual({ a: 1 });
    });

    it.each(['post', 'put', 'patch', 'delete'] as const)('%s sends the body', async (method) => {
        await requests[method]('/x', { a: 1 });
        expect(sent().method).toBe(method);
        expect(JSON.parse(sent().data)).toEqual({ a: 1 });
    });

    it('upload posts the form data as multipart', async () => {
        const form = new FormData();
        form.append('f', 'v');
        await requests.upload('/up', form);
        expect(sent().method).toBe('post');
        expect(sent().data).toBe(form);
        expect(String(sent().headers['Content-Type'])).toContain('multipart/form-data');
    });
});

describe('401 handling', () => {
    beforeEach(() => store.dispatch(login({ user: { id: '1' }, token: 'abc' })));

    it('logs out when an authenticated request gets 401', async () => {
        adapter.mockImplementation(fail(401));
        await expect(requests.post('/x')).rejects.toThrow('401');
        expect(store.getState().auth.isLoggedIn).toBe(false);
        expect(store.getState().auth.token).toBeNull();
    });

    it('stays logged in for other statuses', async () => {
        adapter.mockImplementation(fail(403));
        await expect(requests.post('/x')).rejects.toThrow('403');
        expect(store.getState().auth.isLoggedIn).toBe(true);
    });

    it('does not dispatch logout for a 401 without a token (wrong password)', async () => {
        store.dispatch(logout());
        const dispatch = vi.spyOn(store, 'dispatch');
        adapter.mockImplementation(fail(401));
        await expect(requests.post('/users/login')).rejects.toThrow('401');
        expect(dispatch).not.toHaveBeenCalled();
    });
});

describe('errors and retries', () => {
    it('replaces the message of network errors', async () => {
        adapter.mockImplementation(offline);
        await expect(requests.post('/x')).rejects.toThrow('Network error. Please check your internet connection.');
    });

    it.each(['post', 'put', 'patch', 'delete'] as const)('never retries %s', async (method) => {
        adapter.mockImplementation(fail(500));
        await expect(requests[method]('/x')).rejects.toThrow('500');
        expect(adapter).toHaveBeenCalledTimes(1);
    });

    it('never retries uploads', async () => {
        adapter.mockImplementation(offline);
        await expect(requests.upload('/x', new FormData())).rejects.toThrow('Network');
        expect(adapter).toHaveBeenCalledTimes(1);
    });

    it.each([400, 401, 404, 429, 499])('does not retry a GET answered %i', async (status) => {
        adapter.mockImplementation(fail(status));
        await expect(requests.get('/x')).rejects.toThrow(String(status));
        expect(adapter).toHaveBeenCalledTimes(1);
    });

    it.each([['server error', fail(503)], ['network error', offline]])('retries a GET twice with backoff on a %s', async (_, impl) => {
        vi.useFakeTimers();
        adapter.mockImplementation(impl);
        const result = expect(requests.get('/x')).rejects.toBeInstanceOf(AxiosError);
        await vi.advanceTimersByTimeAsync(999);
        expect(adapter).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(adapter).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(1999);
        expect(adapter).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(1);
        expect(adapter).toHaveBeenCalledTimes(3);
        await result;
    });

    it('returns the body when a retry succeeds', async () => {
        vi.useFakeTimers();
        adapter.mockImplementationOnce(fail(500)).mockImplementation(ok({ success: true, data: 1 }));
        const result = requests.get('/x');
        await vi.advanceTimersByTimeAsync(1000);
        await expect(result).resolves.toEqual({ success: true, data: 1 });
        expect(adapter).toHaveBeenCalledTimes(2);
    });
});

describe('toErrorResult', () => {
    it('keeps the backend body and forces success false', () => {
        const error = { message: 'Request failed', response: { status: 409, data: { success: true, message: 'Changed', code: 'CART_CHANGED', cart: {} } } };
        expect(toErrorResult(error, 'fallback')).toEqual({
            success: false, status: 409, message: 'Changed', code: 'CART_CHANGED', cart: {}, error: 'Request failed',
        });
    });

    it('ignores a non-object body and uses the error message', () => {
        const result = toErrorResult({ message: 'Request failed', response: { status: 500, data: '<html>' } }, 'fallback');
        expect(result).toEqual({ success: false, status: 500, message: 'Request failed', error: 'Request failed' });
    });

    it('uses the fallback when there is nothing else', () => {
        for (const error of [undefined, null, {}]) {
            expect(toErrorResult(error, 'fallback')).toEqual({ success: false, status: undefined, message: 'fallback', error: 'fallback' });
        }
    });
});

describe('request errors', () => {
    it('passes an error from the request chain on unchanged', async () => {
        const [handler] = (captured.instance!.interceptors.request as any).handlers;
        const error = new Error('bad request config');

        await expect(handler.rejected(error)).rejects.toBe(error);
    });
});
