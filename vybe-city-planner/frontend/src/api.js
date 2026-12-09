const API_BASE = import.meta.env.VITE_API_BASE || '';

function getClientId() {
  let id = localStorage.getItem('vybe-client-id');
  if (!id) {
    id = 'vybe-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem('vybe-client-id', id);
  }
  return id;
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Vybe-Client': getClientId(),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      detail = errBody.detail || errBody.message || detail;
    } catch {
      // keep fallback detail
    }
    throw new Error(detail);
  }

  return response.json();
}

export const api = {
  health: () => request('/api/health'),
  metadata: () => request('/api/metadata'),
  listPlaces: (params = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        search.set(k, String(v));
      }
    });
    const qs = search.toString();
    return request(`/api/places${qs ? `?${qs}` : ''}`);
  },
  getPlace: (id) => request(`/api/places/${encodeURIComponent(id)}`),
  createPlace: (payload) =>
    request('/api/places', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlace: (id, payload) =>
    request(`/api/places/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePlace: (id) =>
    request(`/api/places/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  recommend: (prefs) =>
    request('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(prefs),
    }),
  generateItinerary: (prefs) =>
    request('/api/itinerary', {
      method: 'POST',
      body: JSON.stringify(prefs),
    }),
  listPlans: () => request('/api/plans'),
  createPlan: (plan) =>
    request('/api/plans', {
      method: 'POST',
      body: JSON.stringify(plan),
    }),
  deletePlan: (id) =>
    request(`/api/plans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  listWishlist: () => request('/api/wishlist'),
  toggleWishlist: (item) =>
    request('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  removeWishlist: (key) =>
    request(`/api/wishlist/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    }),
};
