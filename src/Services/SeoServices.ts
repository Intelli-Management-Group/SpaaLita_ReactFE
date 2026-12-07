import requests, { toErrorResult } from './api';

export interface SeoSection {
  title: string;
  paragraphs: string[];
}

export interface SeoFaq {
  question: string;
  answer: string;
}

export interface SeoPage {
  slug: string;
  path: string;
  url: string;
  title: string;
  description: string;
  keywords?: string;
  h1: string;
  aiOverview: string;
  sections: SeoSection[];
  faqs: SeoFaq[];
  jsonLd: Record<string, unknown>;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  robots?: string;
}

export const getSeoPage = async (slug: string) => {
  try {
    return await requests.get(`/seo/pages/${encodeURIComponent(slug)}`);
  } catch (error) {
    return toErrorResult(error, 'Failed to fetch SEO page');
  }
};
