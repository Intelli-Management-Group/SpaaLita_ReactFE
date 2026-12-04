import { useEffect, useState } from 'react';
import { getSeoPage, type SeoPage } from '../Services/SeoServices';

const setMeta = (name: 'description' | 'keywords' | 'robots', content: string) => {
  let element = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('name', name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
};

const setPropertyMeta = (property: string, content: string) => {
  let element = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('property', property);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
};

export const useSeoPage = (slug: string, fallback?: Partial<SeoPage>) => {
  const [page, setPage] = useState<SeoPage | undefined>(fallback as SeoPage | undefined);

  useEffect(() => {
    const load = async () => {
      const response = await getSeoPage(slug);
      if (response.success && response.data) {
        setPage(response.data as SeoPage);
      }
    };
    load();
  }, [slug]);

  useEffect(() => {
    if (!page) return;

    document.title = page.title;
    setMeta('description', page.description);
    if (page.keywords) setMeta('keywords', page.keywords);
    if (page.robots) setMeta('robots', page.robots);
    setPropertyMeta('og:title', page.ogTitle || page.title);
    setPropertyMeta('og:description', page.ogDescription || page.description);
    setPropertyMeta('og:url', page.url);
    setPropertyMeta('og:type', 'website');
    if (page.ogImage) setPropertyMeta('og:image', page.ogImage);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', page.url);

    let schema = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"][data-seo]');
    if (!schema) {
      schema = document.createElement('script');
      schema.type = 'application/ld+json';
      schema.setAttribute('data-seo', 'true');
      document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify(page.jsonLd);
  }, [page]);

  return page;
};
