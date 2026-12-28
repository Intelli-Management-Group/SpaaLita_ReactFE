import { loadStripe } from '@stripe/stripe-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());

const load = async (key: string) => {
    vi.resetModules();
    vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', key);
    vi.mocked(loadStripe).mockClear();
    const mod = await import('./payment');
    const stripe = (await import('@stripe/stripe-js')).loadStripe;
    return { ...mod, stripe: vi.mocked(stripe) };
};

describe('payment', () => {
    it('loads Stripe once with the configured key', async () => {
        const { stripe } = await load('pk_test_configured');
        expect(stripe).toHaveBeenCalledExactlyOnceWith('pk_test_configured');
    });

    it('falls back to a test-mode key, although the source comment says the default is live', async () => {
        const { stripe } = await load('');
        expect(stripe.mock.calls[0][0]).toMatch(/^pk_test_/);
    });

    it.each([
        ['card', 'Credit Card / Debit Card'], ['klarna', 'Klarna'],
        [undefined, 'Credit Card / Debit Card'], [null, 'Credit Card / Debit Card'],
        ['paypal', 'Credit Card / Debit Card'], ['toString', 'Credit Card / Debit Card'],
    ])('labels %s as %s', async (method, label) => {
        const { paymentMethodLabel } = await load('pk_test_x');
        expect(paymentMethodLabel(method)).toBe(label);
    });
});
