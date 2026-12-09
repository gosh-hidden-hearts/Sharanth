import { CalendarHeart, Heart, Sparkles } from 'lucide-react';
import { formatFriendlyDate } from '../../../utils/formatters.js';
import { computeDaysTogether, getInitials, getTimeGreeting } from '../services/homeService.js';

function PartnerAvatar({ partner, accent }) {
  if (partner?.avatar_url) {
    return (
      <img
        src={partner.avatar_url}
        alt={partner.display_name}
        className={`couple-avatar couple-avatar--${accent}`}
      />
    );
  }
  return (
    <div
      className={`couple-avatar couple-avatar--fallback couple-avatar--${accent}`}
      aria-label={partner?.display_name || 'Partner'}
    >
      {getInitials(partner?.display_name)}
    </div>
  );
}

export function WelcomeHero({ settings, partners, currentUserEmail }) {
  const [partner1, partner2] = partners;
  const greeting = getTimeGreeting();
  const todayLabel = formatFriendlyDate();
  const daysTogether = computeDaysTogether(settings?.anniversary_date);

  return (
    <section className="glass-card welcome-hero" aria-label="Couple Welcome">
      <div className="welcome-hero__glow" aria-hidden="true" />

      <div className="welcome-hero__top">
        <span className="pill-badge">
          <Sparkles size={14} />
          {greeting} • Our Private Universe
        </span>
        <span className="welcome-hero__date">
          <CalendarHeart size={15} color="var(--accent-pink)" />
          {todayLabel}
        </span>
      </div>

      <div className="welcome-hero__content">
        <div className="couple-identity">
          <div className="couple-avatars">
            <PartnerAvatar partner={partner1} accent="pink" />
            <span className="couple-heart-bridge" aria-hidden="true">
              <Heart size={14} fill="currentColor" />
            </span>
            <PartnerAvatar partner={partner2} accent="lavender" />
          </div>

          <div className="couple-copy">
            <h1 className="welcome-hero__title">
              {partner1?.display_name} <span className="amp">&amp;</span> {partner2?.display_name}
            </h1>
            <p className="welcome-hero__subtitle">
              {currentUserEmail
                ? `Welcome home, ${currentUserEmail}`
                : settings?.space_title || 'Welcome to our shared sanctuary'}
            </p>
          </div>
        </div>

        {daysTogether !== null && (
          <div className="milestone-chip">
            <span className="milestone-chip__value">{daysTogether.toLocaleString()}</span>
            <span className="milestone-chip__label">Days Together</span>
          </div>
        )}
      </div>

      <p className="welcome-hero__intro">
        {settings?.relationship_intro ||
          'A quiet digital sanctuary built exclusively for our shared memories, private notes, and moments together.'}
      </p>
    </section>
  );
}
