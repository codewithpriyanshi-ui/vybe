import React, { useState } from 'react';
import { X, Plus, Search, MapPin } from 'lucide-react';
import LiveMap from './LiveMap';

export default function SuggestPlaceModal({
  open,
  onClose,
  areas,
  categories,
  moods,
  companions,
  timeSlots,
  onSubmit,
}) {
  const [name, setName] = useState('');
  const [area, setArea] = useState(areas[0]?.name || 'Bandra');
  const [locality, setLocality] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Places and tourist attractions');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [indoorOutdoor, setIndoorOutdoor] = useState('Outdoor');
  const [selectedMoods, setSelectedMoods] = useState(['Exploration']);
  const [selectedCompanions, setSelectedCompanions] = useState(['Friends']);
  const [bestTimes, setBestTimes] = useState(['Evening']);
  const [amenitiesText, setAmenitiesText] = useState('');
  const [isHiddenGem, setIsHiddenGem] = useState(true);
  const [publishNow, setPublishNow] = useState(true);
  const [pickedCoords, setPickedCoords] = useState(null);
  const [geocoding, setGeocoding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const toggleItem = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleGeocode = async () => {
    const query = [name, address, locality, area, 'Maharashtra, India'].filter(Boolean).join(', ');
    if (!query.trim()) return;
    setGeocoding(true);
    setError('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      if (data?.[0]) {
        setPickedCoords({
          lat: Number(Number(data[0].lat).toFixed(6)),
          lng: Number(Number(data[0].lon).toFixed(6)),
        });
      } else {
        setError('No OpenStreetMap match for that text — click directly on the map below to drop a pin.');
      }
    } catch {
      setError('OpenStreetMap lookup unavailable — click on the map below to drop a pin.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a place name.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const amenities = amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onSubmit({
        name: name.trim(),
        area,
        locality: locality.trim() || null,
        category,
        description: description.trim(),
        address: address.trim() || null,
        coordinates: pickedCoords
          ? { type: 'Point', coordinates: [pickedCoords.lng, pickedCoords.lat] }
          : null,
        indoor_outdoor: indoorOutdoor,
        supported_moods: selectedMoods,
        supported_companions: selectedCompanions,
        best_time_of_day: bestTimes,
        amenities,
        is_hidden_gem: isHiddenGem,
        publication_status: publishNow ? 'published' : 'draft',
        data_source: 'User submission',
      });
      setName('');
      setLocality('');
      setDescription('');
      setAddress('');
      setAmenitiesText('');
      setPickedCoords(null);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save place.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card suggest-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>

        <div className="suggest-head">
          <span className="eyebrow">COMMUNITY & CURATOR INPUT</span>
          <h2>
            Add a place to <em>VYBE.</em>
          </h2>
          <p className="muted">
            Submit a spot, pin it on OpenStreetMap, and see it update in real time.
          </p>
        </div>

        <form className="suggest-form" onSubmit={handleSubmit}>
          {error && <div className="form-error">{error}</div>}

          <div className="form-row two">
            <div>
              <label>PLACE NAME *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pali Mala Heritage Lane"
                required
              />
            </div>
            <div>
              <label>DISCOVERY AREA *</label>
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                {areas.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row two">
            <div>
              <label>LOCALITY / NEIGHBOURHOOD</label>
              <input
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g. Bandra West, Fort, Arnala"
              />
            </div>
            <div>
              <label>CATEGORY *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label>DESCRIPTION</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this spot worth visiting? Keep details factual."
            />
          </div>

          <div className="form-row two">
            <div>
              <label>ADDRESS / LANDMARK</label>
              <div className="inline-geocode">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street or landmark"
                />
                <button
                  type="button"
                  className="outline small-btn"
                  onClick={handleGeocode}
                  disabled={geocoding}
                >
                  <Search size={13} /> {geocoding ? 'Finding...' : 'Find on OSM'}
                </button>
              </div>
            </div>
            <div>
              <label>SETTING</label>
              <select value={indoorOutdoor} onChange={(e) => setIndoorOutdoor(e.target.value)}>
                <option value="Outdoor">Outdoor</option>
                <option value="Indoor">Indoor</option>
                <option value="Both">Both indoor & outdoor</option>
              </select>
            </div>
          </div>

          <div>
            <div className="pin-header">
              <label>PIN LOCATION ON OPENSTREETMAP (CLICK MAP TO DROP PIN)</label>
              {pickedCoords && (
                <span className="coords-pill">
                  <MapPin size={12} /> {pickedCoords.lat}, {pickedCoords.lng}
                </span>
              )}
            </div>
            <LiveMap
              height={200}
              pickMode={true}
              pickedCoords={pickedCoords}
              onPickCoords={setPickedCoords}
              showControls={false}
            />
          </div>

          <div>
            <label>BEST MOODS</label>
            <div className="inlinechoices">
              {moods.map((m) => (
                <button
                  type="button"
                  key={m.name}
                  className={selectedMoods.includes(m.name) ? 'selected' : ''}
                  onClick={() => toggleItem(selectedMoods, setSelectedMoods, m.name)}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row two">
            <div>
              <label>COMPANIONS</label>
              <div className="inlinechoices">
                {companions.map((c) => (
                  <button
                    type="button"
                    key={c}
                    className={selectedCompanions.includes(c) ? 'selected' : ''}
                    onClick={() => toggleItem(selectedCompanions, setSelectedCompanions, c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label>BEST TIME OF DAY</label>
              <div className="inlinechoices">
                {timeSlots
                  .filter((t) => t !== 'Full day')
                  .map((t) => (
                    <button
                      type="button"
                      key={t}
                      className={bestTimes.includes(t) ? 'selected' : ''}
                      onClick={() => toggleItem(bestTimes, setBestTimes, t)}
                    >
                      {t}
                    </button>
                  ))}
              </div>
            </div>
          </div>

          <div>
            <label>HIGHLIGHTS / AMENITIES (comma separated)</label>
            <input
              value={amenitiesText}
              onChange={(e) => setAmenitiesText(e.target.value)}
              placeholder="e.g. Sunset views, Quiet seating, Walkable lane"
            />
          </div>

          <div className="check-row">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={isHiddenGem}
                onChange={(e) => setIsHiddenGem(e.target.checked)}
              />
              Mark as Hidden Gem
            </label>
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
              />
              Publish immediately (uncheck to save as Draft for Curator review)
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary dark" disabled={submitting}>
              <Plus size={16} />
              {submitting ? 'Saving...' : publishNow ? 'Publish place' : 'Save as draft'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
