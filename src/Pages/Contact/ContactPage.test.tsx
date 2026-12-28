import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contactSubmit } from '../../Services/ContactServices';
import { CONTACT_INFO, GOOGLE_MAPS_EMBED } from '../../utils/constants';
import { openTidioChat, useTidioReady } from '../../utils/tidio';
import ContactPage from './ContactPage';

// The site key is read when ContactSection is first imported
vi.hoisted(() => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'site-key');
});
vi.mock('../../Services/ContactServices', () => ({ contactSubmit: vi.fn() }));
vi.mock('../../utils/tidio', () => ({ openTidioChat: vi.fn(), useTidioReady: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = vi.mocked(contactSubmit);
const execute = vi.fn();
const FAILED = 'reCAPTCHA verification failed. Please try again.';
const field = (placeholder: string) => screen.getByPlaceholderText<HTMLInputElement>(placeholder);
const type = (placeholder: string, value: string) => fireEvent.change(field(placeholder), { target: { value } });
const fill = () => {
    type('Name', 'Jane');
    type('Email', 'j@x.ca');
    type('Type your message here', 'Hello');
};
const submit = () => act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
});

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ success: true, message: 'Sent' });
    vi.mocked(useTidioReady).mockReturnValue(false);
    vi.mocked(toast.success).mockReset();
    vi.mocked(toast.error).mockReset();
    execute.mockReset();
    execute.mockResolvedValue('token');
    window.grecaptcha = { ready: callback => callback(), execute };
});
afterEach(() => {
    cleanup();
    delete window.grecaptcha;
    document.head.innerHTML = '';
});

describe('ContactPage', () => {
    it('shows the map and the contact details', () => {
        render(<ContactPage />);

        expect(screen.getByTitle("Spa A'lita Location").getAttribute('src')).toBe(GOOGLE_MAPS_EMBED);
        expect(screen.getByText(CONTACT_INFO.ADDRESS)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.EMAIL)).toBeTruthy();
        expect(screen.getByText(CONTACT_INFO.PHONE).tagName).toBe('H6');
        expect(screen.queryByRole('button', { name: 'Chat with us' })).toBeNull();
    });

    it('opens the chat when the widget is ready', () => {
        vi.mocked(useTidioReady).mockReturnValue(true);
        render(<ContactPage />);

        fireEvent.click(screen.getByRole('button', { name: 'Chat with us' }));

        expect(openTidioChat).toHaveBeenCalled();
    });

    it('loads the reCAPTCHA script once and reports a load failure', () => {
        delete window.grecaptcha;
        render(<ContactPage />);
        const script = document.getElementById('google-recaptcha-v3-script') as HTMLScriptElement;

        expect(script.src).toBe('https://www.google.com/recaptcha/api.js?render=site-key');
        act(() => { script.dispatchEvent(new Event('error')); });
        expect(screen.getByRole('alert').textContent).toBe('Unable to load reCAPTCHA. Please try again later.');

        cleanup();
        render(<ContactPage />);
        expect(document.querySelectorAll('#google-recaptcha-v3-script')).toHaveLength(1);
    });

    it.each([
        ['name', 'Name', ''],
        ['email', 'Email', ''],
        ['a valid email', 'Email', 'not-an-email'],
        ['message', 'Type your message here', ''],
    ])('requires %s', async (_label, placeholder, value) => {
        render(<ContactPage />);
        fill();
        type(placeholder, value);

        await submit();

        expect(request).not.toHaveBeenCalled();
    });

    it('limits name and message length', () => {
        render(<ContactPage />);
        expect(field('Name').maxLength).toBe(50);
        expect(field('Type your message here').maxLength).toBe(500);
    });

    it('sends every field with the token and resets the form', async () => {
        render(<ContactPage />);
        fill();
        type('Phone', '250');
        type('Address', 'Victoria');
        type('Subject', 'Hi');

        await submit();

        expect(execute).toHaveBeenCalledWith('site-key', { action: 'contact_submit' });
        expect(request).toHaveBeenCalledWith({
            name: 'Jane', email: 'j@x.ca', phone: '250', address: 'Victoria', subject: 'Hi', message: 'Hello',
            'g-recaptcha-response': 'token',
        });
        expect(toast.success).toHaveBeenCalledWith('Sent');
        expect(field('Name').value).toBe('');
    });

    it('ignores further submits while sending', async () => {
        request.mockReturnValue(new Promise(() => {}));
        render(<ContactPage />);
        fill();

        await submit();
        const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Submit' });
        expect(button.disabled).toBe(true);
        await act(async () => { fireEvent.submit(button.closest('form')!); });

        expect(request).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['is not loaded', () => { delete window.grecaptcha; }],
        ['rejects', () => { execute.mockRejectedValue(new Error('x')); }],
        ['throws', () => { execute.mockImplementation(() => { throw new Error('x'); }); }],
    ])('does not send when reCAPTCHA %s', async (_label, arrange) => {
        render(<ContactPage />);
        fill();
        arrange();

        await submit();

        expect(request).not.toHaveBeenCalled();
        expect(toast.error).toHaveBeenCalledWith(FAILED);
        expect(screen.getByRole('alert').textContent).toBe(FAILED);
        expect(field('Name').value).toBe('Jane');
    });

    it.each([
        [{ success: false, message: 'Spam detected' }, 'Spam detected'],
        [{ success: false }, 'Something went wrong'],
    ])('keeps the input on a failed send (%#)', async (response, text) => {
        request.mockResolvedValue(response);
        render(<ContactPage />);
        fill();

        await submit();

        expect(toast.error).toHaveBeenCalledWith(text);
        expect(field('Name').value).toBe('Jane');
    });

    it.each([
        [{ response: { data: { message: 'Slow down' } } }, 'Slow down'],
        [{ response: { data: { error: 'Rejected' } } }, 'Rejected'],
        [new Error('x'), 'Error submitting contact form'],
    ])('handles a rejected request (%#)', async (error, text) => {
        request.mockRejectedValue(error);
        render(<ContactPage />);
        fill();

        await submit();

        expect(toast.error).toHaveBeenCalledWith(text);
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Submit' }).disabled).toBe(false);
    });
});
