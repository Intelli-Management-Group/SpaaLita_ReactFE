import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CONTACT_INFO } from '../../utils/constants';

const mocks = vi.hoisted(() => ({
    contactSubmit: vi.fn(),
    openTidioChat: vi.fn(),
    useTidioReady: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
}));

vi.mock('react-toastify', () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock('../../Services/ContactServices', () => ({ contactSubmit: mocks.contactSubmit }));
vi.mock('../../utils/tidio', () => ({ openTidioChat: mocks.openTidioChat, useTidioReady: mocks.useTidioReady }));

const SCRIPT_ID = 'google-recaptcha-v3-script';
const script = () => document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

/** The site key is read when the module loads, so import it afresh */
const setup = async ({ siteKey = 'site-key', normalFont = false } = {}) => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', siteKey);
    vi.resetModules();
    const { default: ContactSection } = await import('./ContactSection');
    return render(<ContactSection topPadding="pt-5" normalFont={normalFont} />);
};

const installRecaptcha = (execute = vi.fn().mockResolvedValue('token-1')) => {
    window.grecaptcha = { ready: callback => callback(), execute };
    return execute;
};

const VALUES = {
    Name: 'Ann', Email: 'ann@example.com', Phone: '555', Address: '1 Main St', Subject: 'Hello',
    'Type your message here': 'A question',
};
const field = (placeholder: string) => screen.getByPlaceholderText<HTMLInputElement>(placeholder);
const fill = () => Object.entries(VALUES).forEach(([name, value]) => fireEvent.change(field(name), { target: { value } }));
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Submit' });
const form = () => button().closest('form')!;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.useTidioReady.mockReturnValue(false);
    mocks.contactSubmit.mockResolvedValue({ success: true, message: 'Sent!' });
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    delete window.grecaptcha;
    script()?.remove();
});

describe('ContactSection', () => {
    it('shows contact details, using a large phone number by default', async () => {
        await setup();
        expect(screen.getByText(CONTACT_INFO.ADDRESS)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.EMAIL)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.PHONE).tagName).toBe('H3');
    });

    it('uses a small phone number with normalFont', async () => {
        await setup({ normalFont: true });
        expect(screen.getByText(CONTACT_INFO.PHONE).tagName).toBe('H6');
    });

    it('offers chat only once the widget is ready', async () => {
        await setup();
        expect(screen.queryByRole('button', { name: /chat with us/i })).toBeNull();
        cleanup();
        mocks.useTidioReady.mockReturnValue(true);
        await setup();
        fireEvent.click(screen.getByRole('button', { name: /chat with us/i }));
        expect(mocks.openTidioChat).toHaveBeenCalledTimes(1);
    });

    it('loads the reCAPTCHA script only once', async () => {
        await setup();
        expect(script()?.src).toBe('https://www.google.com/recaptcha/api.js?render=site-key');
        cleanup();
        await setup();
        expect(document.querySelectorAll(`#${SCRIPT_ID}`).length).toBe(1);
    });

    it('does not add the script when reCAPTCHA is already present', async () => {
        installRecaptcha();
        await setup();
        expect(script()).toBeNull();
    });

    it('reports a script that fails to load', async () => {
        await setup();
        act(() => {
            script()!.dispatchEvent(new Event('error'));
        });
        expect(screen.getByRole('alert').textContent).toBe('Unable to load reCAPTCHA. Please try again later.');
    });

    it('reports a missing site key and refuses to submit', async () => {
        installRecaptcha();
        await setup({ siteKey: '' });
        expect(screen.getByRole('alert').textContent).toBe('reCAPTCHA is not configured.');
        expect(script()).toBeNull();
        fireEvent.submit(form());
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('reCAPTCHA verification failed. Please try again.'));
        expect(mocks.contactSubmit).not.toHaveBeenCalled();
    });

    it.each<[string, (() => void) | undefined]>([
        ['is not ready', undefined],
        ['rejects', () => { installRecaptcha(vi.fn().mockRejectedValue(new Error('no'))); }],
        ['throws', () => { installRecaptcha(vi.fn(() => { throw new Error('bad key'); })); }],
    ])('does not send the form when reCAPTCHA %s', async (_name, arrange) => {
        arrange?.();
        await setup();
        fill();
        fireEvent.submit(form());
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('reCAPTCHA verification failed. Please try again.'));
        expect(screen.getByRole('alert').textContent).toBe('reCAPTCHA verification failed. Please try again.');
        expect(mocks.contactSubmit).not.toHaveBeenCalled();
        expect(field('Name').value).toBe('Ann');
        expect(button().disabled).toBe(false);
    });

    it('submits all fields with the token, then resets the form', async () => {
        const execute = installRecaptcha();
        await setup();
        fill();
        fireEvent.submit(form());

        await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Sent!'));
        expect(execute).toHaveBeenCalledWith('site-key', { action: 'contact_submit' });
        expect(mocks.contactSubmit).toHaveBeenCalledWith({
            name: 'Ann', email: 'ann@example.com', phone: '555', address: '1 Main St', subject: 'Hello',
            message: 'A question', 'g-recaptcha-response': 'token-1',
        });
        Object.keys(VALUES).forEach(name => expect(field(name).value).toBe(''));
    });

    it('sends only once while a submission is pending', async () => {
        installRecaptcha();
        let resolve!: (value: object) => void;
        mocks.contactSubmit.mockReturnValue(new Promise(r => { resolve = r; }));
        await setup();
        fireEvent.submit(form());
        await waitFor(() => expect(mocks.contactSubmit).toHaveBeenCalled());
        expect(button().disabled).toBe(true);
        fireEvent.submit(form());
        expect(mocks.contactSubmit).toHaveBeenCalledTimes(1);
        await act(async () => resolve({ success: true }));
        expect(button().disabled).toBe(false);
    });

    it.each([
        [{ success: false, message: 'Invalid email' }, 'Invalid email'],
        [{ success: false }, 'Something went wrong'],
    ])('keeps the form when the server answers %o', async (response, message) => {
        installRecaptcha();
        mocks.contactSubmit.mockResolvedValue(response);
        await setup();
        fill();
        fireEvent.submit(form());
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(message));
        expect(field('Name').value).toBe('Ann');
        expect(mocks.success).not.toHaveBeenCalled();
    });

    it.each([
        [{ response: { data: { message: 'From message' } } }, 'From message'],
        [{ response: { data: { error: 'From error' } } }, 'From error'],
        [new Error('boom'), 'Error submitting contact form'],
    ])('handles a thrown request (%o)', async (thrown, message) => {
        installRecaptcha();
        mocks.contactSubmit.mockRejectedValue(thrown);
        await setup();
        fireEvent.submit(form());
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(message));
        expect(button().disabled).toBe(false);
    });
});
