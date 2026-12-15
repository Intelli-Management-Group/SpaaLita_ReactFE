import type { FC } from 'react';
import type { SeoPage } from '../../Services/SeoServices';
import './SeoContent.css';

const SeoContent: FC<{ page?: SeoPage }> = ({ page }) => {
  if (!page) return null;

  return (
    <section className="seo-content container my-5" aria-label="Spa information">
      <p className="ai-overview">{page.aiOverview}</p>
      <div className="seo-faqs">
        <h2>Frequently Asked Questions</h2>
      </div>
      {page.sections.map((section) => (
        <details className="seo-section seo-faq" key={section.title}>
          <summary>
            <span>{section.title}</span>
            <span className="seo-faq-chevron" aria-hidden="true" />
          </summary>
          <div className="seo-faq-answer">
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </details>
      ))}
      {page.faqs.length > 0 && (
        <div className="seo-faqs ">
          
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
