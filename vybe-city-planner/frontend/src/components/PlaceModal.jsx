import React from 'react';
import {
  X,
  MapPin,
  Heart,
  Users,
  Clock,
  CheckCircle2,
  CalendarDays,
  Compass,
  ExternalLink,
} from 'lucide-react';
import LiveMap from './LiveMap';

export default function PlaceModal({ place, isSaved, onToggleSave, onPlanAround, onClose }) {
  if (!place) return null;

  const img = place.image_urls?.[0];
  const hasPrice = place.price_min != null || place.price_max != null;
  const coords = place.coordinates?.coordinates;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card place-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>

        <div className="modal-hero">
          {img ? (
            <img src={img} alt={place.name} />
          ) : (
            <div className="placecard-fallback large">
              <Compass size={36} />
            </div>
          )}
          <div className="modal-hero-overlay" />
          <div className="modal-hero-text">
            <span className="eyebrow light">
              {place.area}
              {place.locality ? ` · ${place.locality}` : ''}
            </span>
            <h2>{place.name}</h2>
          </div>
        </div>

        <div className="modal-body">
          <div className="modal-pillbar">
            <span className="pill-info">{place.category}</span>
            {place.indoor_outdoor && <span className="pill-info">{place.indoor_outdoor}</span>}
            {place.is_hidden_gem && <span className="pill-info accent">Hidden gem</span>}
            <span className="pill-info verified">
              <CheckCircle2 size={13} /> {place.publication_status}
            </span>
          </div>

          <p className="modal-desc">{place.description || 'No description provided yet.'}</p>

          <div className="modal-grid">
            {place.address && (
              <div className="detail-box">
                <small>ADDRESS</small>
                <span>
                  <MapPin size={14} /> {place.address}
                </span>
              </div>
            )}
            <div className="detail-box">
              <small>BEST TIME</small>
              <span>
                <Clock size={14} />{' '}
                {place.best_time_of_day?.length ? place.best_time_of_day.join(', ') : 'Any time'}
              </span>
            </div>
            <div className="detail-box">
              <small>GREAT WITH</small>
              <span>
                <Users size={14} />{' '}
                {place.supported_companions?.length
                  ? place.supported_companions.join(', ')
                  : 'Anyone'}
              </span>
            </div>
            <div className="detail-box">
              <small>TYPICAL SPEND</small>
              <span>
                {hasPrice
                  ? `${place.price_currency || 'INR'} ${place.price_min ?? 0} – ${place.price_max ?? place.price_min}`
                  : 'Not listed / Free public access or variable'}
              </span>
            </div>
          </div>

          {coords && coords.length >= 2 && (
            <div className="modal-section">
              <div className="pin-header">
                <small>LOCATION ON OPENSTREETMAP</small>
                <a
                  className="osm-link"
                  href={`https://www.openstreetmap.org/?mlat=${coords[1]}&mlon=${coords[0]}#map=15/${coords[1]}/${coords[0]}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in OpenStreetMap <ExternalLink size={11} />
                </a>
              </div>
              <LiveMap places={[place]} selectedPlaceId={place.id} height={190} showControls={false} />
            </div>
          )}

          {place.supported_moods?.length > 0 && (
            <div className="modal-section">
              <small>MOOD FIT</small>
              <div className="tag-row">
                {place.supported_moods.map((m) => (
                  <span key={m} className="mood-tag">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}

          {place.amenities?.length > 0 && (
            <div className="modal-section">
              <small>HIGHLIGHTS & AMENITIES</small>
              <div className="tag-row">
                {place.amenities.map((a) => (
                  <span key={a} className="mood-tag muted-tag">
                    {a}
                  </span>
                ))}
              </div>
            </div>
          )}

          {place.accessibility_information && (
            <div className="modal-section">
              <small>ACCESSIBILITY</small>
              <p className="muted">{place.accessibility_information}</p>
            </div>
          )}

          <div className="modal-source">
            <span>Source: {place.data_source || 'Community / Directory'}</span>
            {place.last_verified_at && (
              <span>Verified: {new Date(place.last_verified_at).toLocaleDateString()}</span>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className={`outline ${isSaved ? 'active-save' : ''}`}
              onClick={() => onToggleSave(place)}
            >
              <Heart size={16} fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? 'Saved in Wishlist' : 'Save to Wishlist'}
            </button>
            <button
              type="button"
              className="primary dark"
              onClick={() => onPlanAround(place)}
            >
              <CalendarDays size={16} /> Build a day around this
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
