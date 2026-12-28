import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import SeoContent from './SeoContent';
import type { SeoPage } from '../../Services/SeoServices';

afterEach(cleanup);

const page: SeoPage = {
    slug: 'facials', path: '/facials', url: 'https://example.com/facials', title: 'Facials', description: 'd', h1: 'Facials',
    aiOverview: 'We offer facials.',
    sections: [{ title: 'Our facials', paragraphs: ['First paragraph', 'Second paragraph'] }],
    faqs: [{ question: 'How long?', answer: 'One hour.' }],
    jsonLd: {},
};

describe('SeoContent', () => {
    it('renders nothing without a page', () => {
        expect(render(<SeoContent />).container.innerHTML).toBe('');
    });

    it('renders the overview, sections and FAQs as collapsed details', () => {
        const { container } = render(<SeoContent page={page} />);
        expect(screen.getByText('We offer facials.')).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Frequently Asked Questions' })).toBeTruthy();
        const details = container.querySelectorAll('details');
        expect(details.length).toBe(2);
        expect(Array.from(details).every(d => !d.open)).toBe(true);
        expect(details[0].querySelectorAll('.seo-faq-answer p').length).toBe(2);
        expect(details[1].querySelector('summary')?.textContent).toBe('How long?');
        expect(details[1].textContent).toContain('One hour.');
    });

    it('omits the FAQ list when there are no FAQs', () => {
        const { container } = render(<SeoContent page={{ ...page, faqs: [] }} />);
        expect(container.querySelectorAll('details').length).toBe(1);
        expect(screen.queryByText('How long?')).toBeNull();
    });
});
