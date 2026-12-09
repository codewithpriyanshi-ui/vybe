import React from 'react';
import {
  MapPin,
  Heart,
  Sparkles,
  Plus,
  Check,
  Clock,
  ArrowUpRight,
  Compass,
  Navigation,
} from 'lucide-react';

export default function PlaceCard({
  place,
  matchScore,
  reasons,
  isSaved,
  onToggleSave,
  onSelect,
  onAddToItinerary,
  onFocusMap,
  inItinerary,
}) {
  const img = place.image_urls?.[0];

  return (
    <article className="placecard">
      <div className="placecard-media" onClick={() => onSelect?.(place)}>
        {img ? (
          <img src={img} alt={place.name} loading="lazy" />
        ) : (
          <div className="placecard-fallback">
            <Compass size={28} />
          </div>
        )}
        <div className="placecard-badges">
          <span className="badge area-badge">
            <MapPin size={11} /> {place.area}
          </span>
          {matchScore !== undefined && (
            <span className="badge match-badge">
              <Sparkles size={11} /> {matchScore}% match
            </span>
          )}
          {place.distance_km != null && (
            <span className="badge dist-badge">
              <Navigation size={10} /> {place.distance_km} km
            </span>
          )}
          {place.is_hidden_gem && <span className="badge gem-badge">Hidden gem</span>}
        </div>
        <button
          type="button"
          className={`heart-pill ${isSaved ? 'saved' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave?.(place);
          }}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="placecard-body">
        <div className="placecard-meta">
          <span className="cat-label">{place.category}</span>
          {place.locality && <span className="locality-label">{place.locality}</span>}
        </div>
        <h3 onClick={() => onSelect?.(place)}>{place.name}</h3>
        <p className="placecard-desc">{place.description || 'Verified discovery listing.'}</p>

        {reasons && reasons.length > 0 && (
          <div className="why-list">
            {reasons.slice(0, 2).map((r, i) => (
              <span key={i} className="why-chip">
                {r}
              </span>
            ))}
          </div>
        )}

        {place.supported_moods?.length > 0 && (
          <div className="tag-row">
            {place.supported_moods.slice(0, 3).map((m) => (
              <span key={m} className="mood-tag">
                {m}
              </span>
            ))}
            {place.indoor_outdoor && <span className="mood-tag muted-tag">{place.indoor_outdoor}</span>}
          </div>
        )}

        <div className="placecard-foot">
          <span className="time-hint">
            <Clock size={12} />{' '}
            {place.best_time_of_day?.length ? place.best_time_of_day.join(' · ') : 'Flexible'}
          </span>
          <div className="placecard-actions">
            {onFocusMap && place.coordinates?.coordinates && (
              <button
                type="button"
                className="mini-btn"
                onClick={() => onFocusMap(place)}
                title="Show on live map"
              >
                <MapPin size={12} /> Map
              </button>
            )}
            {onAddToItinerary && (
              <button
                type="button"
                className={`mini-btn ${inItinerary ? 'added' : ''}`}
                onClick={() => onAddToItinerary(place)}
              >
                {inItinerary ? <Check size={13} /> : <Plus size={13} />}
                {inItinerary ? 'In plan' : 'Add stop'}
              </button>
            )}
            <button type="button" className="mini-link" onClick={() => onSelect?.(place)}>
              Details <ArrowUpRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
