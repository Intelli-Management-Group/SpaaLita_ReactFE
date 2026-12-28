import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import TidioChat from './TidioChat';
import { identifyTidioVisitor, loadTidio } from '../../utils/tidio';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../utils/tidio', () => ({ identifyTidioVisitor: vi.fn(), loadTidio: vi.fn() }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const withUser = (user: object | null) => renderWithProviders(<TidioChat />, { state: { auth: { user } } });

describe('TidioChat', () => {
    it('loads the widget immediately when the page has loaded, and renders nothing', () => {
        vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
        const { container } = withUser(null);
        expect(loadTidio).toHaveBeenCalledTimes(1);
        expect(container.querySelector('output')).toBe(container.firstChild);
    });

    it('waits for the window load event, once', () => {
        vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
        withUser(null);
        expect(loadTidio).not.toHaveBeenCalled();
        window.dispatchEvent(new Event('load'));
        window.dispatchEvent(new Event('load'));
        expect(loadTidio).toHaveBeenCalledTimes(1);
    });

    it('stops waiting when unmounted before load', () => {
        vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
        withUser(null).unmount();
        window.dispatchEvent(new Event('load'));
        expect(loadTidio).not.toHaveBeenCalled();
    });

    it.each([null, { firstName: 'No id' }])('does not identify a guest (%o)', user => {
        withUser(user);
        expect(identifyTidioVisitor).not.toHaveBeenCalled();
    });

    it('identifies a logged-in customer with their details', () => {
        withUser({ id: 7, firstName: 'Ann', lastName: 'Lee', email: 'ann@example.com', billing: { phone: '555' } });
        expect(identifyTidioVisitor).toHaveBeenCalledWith({ distinct_id: '7', name: 'Ann Lee', email: 'ann@example.com', phone: '555' });
    });

    it('falls back to the user name', () => {
        withUser({ id: 'u1', userName: 'annie' });
        expect(identifyTidioVisitor).toHaveBeenCalledWith({ distinct_id: 'u1', name: 'annie' });
    });

    it('sends only the id when nothing else is known', () => {
        withUser({ id: 'u2' });
        expect(identifyTidioVisitor).toHaveBeenCalledWith({ distinct_id: 'u2' });
    });
});
