import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The script element is intercepted so jsdom never requests code.tidio.co.
const api = { open: vi.fn(), close: vi.fn(), setVisitorData: vi.fn() };
let appended: HTMLScriptElement[] = [];
let listeners: EventListenerOrEventListenerObject[] = [];

const load = async (key = 'test-key') => {
    vi.resetModules();
    vi.stubEnv('VITE_TIDIO_PUBLIC_KEY', key);
    return import('./tidio');
};
const ready = () => act(() => { document.dispatchEvent(new Event('tidioChat-ready')); });

beforeEach(() => {
    appended = [];
    listeners = [];
    api.open.mockClear();
    api.setVisitorData.mockClear();
    window.tidioChatApi = api;
    vi.spyOn(document.body, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
        appended.push(node as unknown as HTMLScriptElement);
        return node;
    });
    const add = document.addEventListener.bind(document);
    vi.spyOn(document, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'tidioChat-ready') listeners.push(listener);
        add(type, listener, options);
    });
});
afterEach(() => {
    cleanup();
    for (const listener of listeners) document.removeEventListener('tidioChat-ready', listener);
    delete window.tidioChatApi;
    delete document.tidioIdentify;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe('tidio', () => {
    it('adds the script for the configured key', async () => {
        const { loadTidio } = await load();
        loadTidio();
        expect(appended).toHaveLength(1);
        expect(appended[0].src).toBe('https://code.tidio.co/test-key.js');
        expect(appended[0].async).toBe(true);
        expect(appended[0].id).toBe('tidio-chat-script');
    });

    it('does not add a second script', async () => {
        const { loadTidio } = await load();
        vi.spyOn(document, 'getElementById').mockReturnValue(document.createElement('script'));
        loadTidio();
        expect(appended).toHaveLength(0);
    });

    it('is turned off by an empty key', async () => {
        const { loadTidio } = await load('');
        loadTidio();
        expect(appended).toHaveLength(0);
    });

    it('opens only once ready', async () => {
        const tidio = await load();
        tidio.loadTidio();
        const { result } = renderHook(() => tidio.useTidioReady());
        tidio.openTidioChat();
        expect(api.open).not.toHaveBeenCalled();
        expect(result.current).toBe(false);
        ready();
        expect(result.current).toBe(true);
        tidio.openTidioChat();
        expect(api.open).toHaveBeenCalledTimes(1);
        expect(api.setVisitorData).not.toHaveBeenCalled();
    });

    it('sends a visitor identified before the widget was ready', async () => {
        const tidio = await load();
        const visitor = { distinct_id: '1', email: 'a@b.co' };
        tidio.loadTidio();
        tidio.identifyTidioVisitor(visitor);
        expect(document.tidioIdentify).toBe(visitor);
        expect(api.setVisitorData).not.toHaveBeenCalled();
        ready();
        expect(api.setVisitorData).toHaveBeenCalledExactlyOnceWith(visitor);
    });

    it('sends a visitor identified after it is ready', async () => {
        const tidio = await load();
        tidio.loadTidio();
        ready();
        tidio.identifyTidioVisitor({ distinct_id: '2' });
        expect(api.setVisitorData).toHaveBeenCalledExactlyOnceWith({ distinct_id: '2' });
    });

    it('stops notifying an unmounted subscriber', async () => {
        const tidio = await load();
        tidio.loadTidio();
        const render = vi.fn(() => tidio.useTidioReady());
        renderHook(render).unmount();
        const count = render.mock.calls.length;
        ready();
        expect(render).toHaveBeenCalledTimes(count);
    });
});
