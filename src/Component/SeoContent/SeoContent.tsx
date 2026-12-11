import type { FC } from 'react';
import type { SeoPage } from '../../Services/SeoServices';
import './SeoContent.css';

const SeoContent: FC<{ page?: SeoPage }> = ({ page }) => {
  if (!page) return null;

  return (
    <section className="seo-content container my-5" aria-label="Spa information">
      <p className="ai-overview">{page.aiOverview}</p>
      {page.sections.map((section) => (
        <div className="seo-section" key={section.title}>
          <h2>{section.title}</h2>
          {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      ))}
      {page.faqs.length > 0 && (
        <div className="seo-faqs">
          <h2>Frequently Asked Questions</h2>
          {page.faqs.map((faq) => (
            <details className="seo-faq" key={faq.question}>
              <summary>
                <span>{faq.question}</span>
                <span className="seo-faq-chevron" aria-hidden="true" />
              </summary>
              <div className="seo-faq-answer">
                <p>{faq.answer}</p>
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
};

export default SeoContent;
