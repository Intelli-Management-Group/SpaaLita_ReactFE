import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./favicon', () => ({}));
vi.mock('./App.tsx', async () => {
    const { useAppSelector } = await import('./store/hooks');
    return { default: () => <p>app with {useAppSelector(s => s.cart.items.length)} items</p> };
});

describe('main', () => {
    it('renders App into #root with the store, after restoring the saved cart', async () => {
        localStorage.setItem('persist:cart', JSON.stringify({ items: JSON.stringify([{ id: 'a', qty: 1 }]) }));
        const root = document.createElement('div');
        root.id = 'root';
        document.body.appendChild(root);
        await act(async () => { await import('./main'); });
        await waitFor(() => expect(root.textContent).toBe('app with 1 items'));
    });
});
