import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllMonthlySpecial } from '../../Services/HomeServices';
import { API_ORIGIN } from '../../utils/apiConfig';
import { useWelcomeModal } from './useWelcomeModal';

vi.mock('../../Services/HomeServices', () => ({ getAllMonthlySpecial: vi.fn() }));
const api = vi.mocked(getAllMonthlySpecial);

const mount = async () => {
    const view = renderHook(() => useWelcomeModal('seen'));
    await waitFor(() => expect(view.result.current.isLoading).toBe(false));
    return view;
};

beforeEach(() => {
    localStorage.clear();
    document.body.removeAttribute('style');
    api.mockReset();
    api.mockResolvedValue({ success: true, data: [{ image: '/uploads/monthlySpecial/a.png' }] });
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('useWelcomeModal', () => {
    it('waits for the request before showing', async () => {
        api.mockReturnValue(new Promise(() => {}));
        const { result } = renderHook(() => useWelcomeModal('seen'));
        expect(result.current).toMatchObject({ isLoading: true, showModal: false, monthlySpecialUrl: '' });
    });

    it('asks for the current month', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 2, 15));
        await mount();
        expect(api).toHaveBeenCalledExactlyOnceWith('March');
    });

    it('shows the special and locks scrolling', async () => {
        const { result } = await mount();
        expect(result.current.showModal).toBe(true);
        expect(result.current.monthlySpecialUrl).toBe(`${API_ORIGIN}/uploads/monthlySpecial/a.png`);
        expect(document.body.style.overflow).toBe('hidden');
        expect(document.body.style.paddingRight).toBe('15px');
    });

    it('closing remembers it and unlocks scrolling', async () => {
        const { result } = await mount();
        act(() => result.current.closeModal());
        expect(result.current.showModal).toBe(false);
        expect(localStorage.getItem('seen')).toBe('true');
        expect(document.body.style.overflow).toBe('unset');
        expect(document.body.style.paddingRight).toBe('0px');
    });

    it('unmounting while open unlocks scrolling', async () => {
        const view = await mount();
        view.unmount();
        expect(document.body.style.overflow).toBe('unset');
        expect(document.body.style.paddingRight).toBe('0px');
    });

    it('stays hidden once seen', async () => {
        localStorage.setItem('seen', 'true');
        const { result } = await mount();
        expect(result.current.showModal).toBe(false);
    });

    it.each([
        ['no special this month', { success: true, data: [] }],
        ['an unsuccessful response', { success: false }],
    ])('still opens, without an image, for %s', async (_, response) => {
        api.mockResolvedValue(response);
        const { result } = await mount();
        expect(result.current).toMatchObject({ showModal: true, monthlySpecialUrl: '' });
    });

    it('logs a failed request and still opens', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        api.mockRejectedValue(new Error('down'));
        const { result } = await mount();
        expect(log).toHaveBeenCalledWith('Failed to fetch monthly special:', expect.any(Error));
        expect(result.current).toMatchObject({ showModal: true, monthlySpecialUrl: '' });
    });
});
