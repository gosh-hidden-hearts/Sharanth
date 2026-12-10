import { useCallback, useEffect, useState } from 'react';
import { Heart, HeartHandshake, Plus, Sparkles, Star, Trash2 } from 'lucide-react';
import { getDailyFallbackQuote } from '../home/services/homeService.js';
import { appConfig } from '../../config/appConfig.js';
import { quotesService } from './services/quotesService.js';
import './styles/quotes.css';

const QUOTE_CATEGORIES = [
  { id: 'all', label: 'All Quotes' },
  { id: 'daily_love', label: 'Daily Love' },
  { id: 'relationship', label: 'Relationship' },
  { id: 'cute_message', label: 'Cute Messages' },
  { id: 'romantic_thought', label: 'Romantic Thoughts' },
  { id: 'personalized', label: 'Personalized' },
];

export default function QuotesModule() {
  const [configured, setConfigured] = useState(true);
  const [quotes, setQuotes] = useState([]);
  const [dailyQuote, setDailyQuote] = useState(() => getDailyFallbackQuote());
  const [category, setCategory] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [author, setAuthor] = useState('');
  const [formCategory, setFormCategory] = useState('personalized');
  const [featureHome, setFeatureHome] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadQuotes = useCallback(async () => {
    if (!appConfig.isBackendConfigured) {
      setConfigured(false);
      return;
    }

    setError('');
    try {
      const [listRes, dailyRes] = await Promise.all([
        quotesService.listQuotes({ category, favoritesOnly }),
        quotesService.getDailyQuote(),
      ]);
      setConfigured(Boolean(listRes?.configured));
      setQuotes(listRes?.items || []);
      if (dailyRes?.quote) {
        setDailyQuote(dailyRes.quote);
      }
    } catch (err) {
      setConfigured(false);
      setError(err.message || 'Unable to load quotes.');
    }
  }, [category, favoritesOnly]);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  async function handleCreateQuote(event) {
    event.preventDefault();
    if (!quoteText.trim()) return;
    setSaving(true);
    setError('');
    try {
      await quotesService.createQuote({
        quote_text: quoteText.trim(),
        author: author.trim(),
        category: formCategory,
        is_favorite: true,
        is_daily_featured: featureHome,
      });
      setQuoteText('');
      setAuthor('');
      setFeatureHome(false);
      setShowForm(false);
      await loadQuotes();
    } catch (err) {
      setError(err.message || 'Unable to save quote.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleFavorite(id) {
    await quotesService.toggleFavorite(id);
    await loadQuotes();
  }

  async function handleFeatureOnHome(id) {
    await quotesService.setDailyFeatured(id);
    await loadQuotes();
  }

  async function handleDelete(id) {
    await quotesService.deleteQuote(id);
    await loadQuotes();
  }

  return (
    <div className="quotes-page">
      <header className="glass-card quotes-header">
        <div>
          <h1>Quotes &amp; Romantic Notes</h1>
          <p>Daily love quotes, cute notes, and personalized messages saved for both of you.</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          disabled={!configured}
          onClick={() => setShowForm((prev) => !prev)}
        >
          <Plus size={16} />
          Add Custom Quote
        </button>
      </header>

      <section className="glass-card quotes-featured" aria-label="Featured Daily Quote">
        <span className="pill-badge" style={{ justifySelf: 'start' }}>
          <Sparkles size={14} />
          Featured on Home
        </span>
        <blockquote>“{dailyQuote.quote_text}”</blockquote>
        <div style={{ color: 'var(--accent-pink)', fontSize: '0.92rem' }}>
          — {dailyQuote.author || 'For Us'}
        </div>
      </section>

      {error && (
        <div role="alert" style={{ color: 'var(--status-danger)', fontSize: '0.86rem' }}>
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreateQuote} className="glass-card quotes-form">
          <textarea
            rows={3}
            required
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Write a romantic quote, cute note, or personalized message..."
            className="quotes-input"
          />
          <div className="quotes-form__row">
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author or your name (optional)"
              className="quotes-input"
            />
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="quotes-input"
            >
              {QUOTE_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={featureHome}
              onChange={(e) => setFeatureHome(e.target.checked)}
            />
            Pin as Today&apos;s Featured Quote on Home
          </label>
          <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={() => setShowForm(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving || !quoteText.trim()}>
              {saving ? 'Saving...' : 'Save Quote'}
            </button>
          </div>
        </form>
      )}

      <div className="quotes-categories">
        {QUOTE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`quotes-chip ${category === cat.id ? 'is-active' : ''}`}
            onClick={() => setCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
        <button
          type="button"
          className={`quotes-chip ${favoritesOnly ? 'is-active' : ''}`}
          onClick={() => setFavoritesOnly((prev) => !prev)}
        >
          <Heart size={13} style={{ marginRight: '0.3rem', verticalAlign: 'middle' }} />
          Favourites Only
        </button>
      </div>

      {!configured ? (
        <div className="glass-card" style={{ padding: '1.5rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
          <HeartHandshake size={24} color="var(--accent-pink)" style={{ marginBottom: '0.4rem' }} />
          <div>
            Cloud quote storage is not connected yet, so you can browse your saved favourites here.
          </div>
        </div>
      ) : quotes.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
          No quotes in this category yet. Add a personalized message above!
        </div>
      ) : (
        <div className="quotes-grid">
          {quotes.map((item) => (
            <article key={item.id} className="glass-card quote-item-card">
              <div>
                <span className="pill-badge" style={{ marginBottom: '0.75rem' }}>
                  {item.category.replace('_', ' ')}
                </span>
                <blockquote>“{item.quote_text}”</blockquote>
              </div>

              <div className="quote-item-card__footer">
                <span style={{ color: 'var(--accent-pink)', fontSize: '0.84rem' }}>
                  — {item.author || 'Us'}
                </span>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label="Toggle favourite"
                    onClick={() => handleToggleFavorite(item.id)}
                    style={{
                      minHeight: 34,
                      padding: '0.35rem 0.6rem',
                      color: item.is_favorite ? 'var(--accent-pink)' : undefined,
                    }}
                  >
                    <Heart size={14} fill={item.is_favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label="Feature on home"
                    onClick={() => handleFeatureOnHome(item.id)}
                    style={{
                      minHeight: 34,
                      padding: '0.35rem 0.6rem',
                      color: item.is_daily_featured ? 'var(--status-warning)' : undefined,
                    }}
                  >
                    <Star size={14} fill={item.is_daily_featured ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label="Delete quote"
                    onClick={() => handleDelete(item.id)}
                    style={{ minHeight: 34, padding: '0.35rem 0.6rem', color: 'var(--status-danger)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
