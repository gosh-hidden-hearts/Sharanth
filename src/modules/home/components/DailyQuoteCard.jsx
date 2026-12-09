import { Link } from 'react-router-dom';
import { HeartHandshake, Quote } from 'lucide-react';

export function DailyQuoteCard({ quote }) {
  if (!quote) return null;

  return (
    <section aria-label="Daily Love Quote" className="glass-card quote-card">
      <div className="quote-card__header">
        <span className="pill-badge">
          <HeartHandshake size={14} />
          Daily Love Quote
        </span>
        <Link to="/quotes" className="quote-card__link">
          View All Quotes
        </Link>
      </div>

      <blockquote className="quote-card__text">
        <Quote size={20} className="quote-card__mark" aria-hidden="true" />
        “{quote.quote_text}”
      </blockquote>

      <div className="quote-card__footer">
        <span className="quote-card__author">— {quote.author || 'For Us'}</span>
        {quote.source === 'curated' && (
          <span className="quote-card__tag">Curated Daily Selection</span>
        )}
      </div>
    </section>
  );
}
