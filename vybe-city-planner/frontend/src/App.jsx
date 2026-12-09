import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Compass,
  Sparkles,
  Heart,
  CalendarDays,
  Utensils,
  Music2,
  Gamepad2,
  Coffee,
  Palmtree,
  Camera,
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Clock,
  Users,
  Wallet,
  Search,
  Bookmark,
  Plus,
  Check,
  Sun,
  PartyPopper,
  Flower2,
  RefreshCw,
  UserRound,
  Globe,
  Mail,
  Trash2,
  SlidersHorizontal,
  CheckCircle2,
  EyeOff,
  Loader2,
  Wand2,
  Map as MapIcon,
  LayoutGrid,
  Columns,
  LocateFixed,
} from 'lucide-react';
import { api } from './api';
import PlaceCard from './components/PlaceCard';
import PlaceModal from './components/PlaceModal';
import SuggestPlaceModal from './components/SuggestPlaceModal';
import LiveMap from './components/LiveMap';

const FALLBACK_AREAS = [
  {
    name: 'Palghar',
    slug: 'palghar',
    sub: 'Coastal calm & nature escapes',
    tag: 'SLOW DOWN',
    img: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?w=900',
    desc: 'Beaches, quiet corners and open skies.',
    place_count: 0,
  },
  {
    name: 'Vasai–Virar',
    slug: 'vasai-virar',
    sub: 'Heritage, beaches & local flavour',
    tag: 'LOCAL STORIES',
    img: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=900',
    desc: 'A mix of history, coast and everyday discoveries.',
    place_count: 0,
  },
  {
    name: 'Mira–Bhayandar',
    slug: 'mira-bhayandar',
    sub: 'Easy-going plans close to home',
    tag: 'YOUR NEIGHBOURHOOD',
    img: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=900',
    desc: 'Find a new favourite around the corner.',
    place_count: 0,
  },
  {
    name: 'South Mumbai',
    slug: 'south-mumbai',
    sub: 'Iconic streets & timeless culture',
    tag: 'CITY CLASSICS',
    img: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=900',
    desc: 'Architecture, waterfronts and culture.',
    place_count: 0,
  },
  {
    name: 'Bandra',
    slug: 'bandra',
    sub: 'Creative energy & coastal charm',
    tag: 'ALWAYS IN VYBE',
    img: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900',
    desc: 'Cafés, art, promenades and nightlife.',
    place_count: 0,
  },
];

const FALLBACK_MOODS = [
  { name: 'Romantic', glyph: '♡' },
  { name: 'Adventure', glyph: '↗' },
  { name: 'Relaxation', glyph: '☼' },
  { name: 'Party', glyph: '✦' },
  { name: 'Food lover', glyph: '⌁' },
  { name: 'Luxury', glyph: '◇' },
  { name: 'Nature lover', glyph: '❋' },
  { name: 'Shopping', glyph: '＋' },
  { name: 'Family fun', glyph: '◎' },
  { name: 'Exploration', glyph: '⌖' },
  { name: 'Spontaneous', glyph: '✳' },
  { name: 'Creative', glyph: '✎' },
];

const FALLBACK_COMPANIONS = ['Friends', 'Family', 'Partner', 'Solo', 'Colleagues'];
const FALLBACK_BUDGETS = [
  'Under ₹500',
  '₹500–₹1,000',
  '₹1,000–₹2,500',
  '₹2,500–₹5,000',
  'Above ₹5,000',
  'No fixed budget',
];
const FALLBACK_TIMES = ['Morning', 'Afternoon', 'Evening', 'Night', 'Full day'];

const FALLBACK_CATEGORIES = [
  { name: 'Famous food places', short: 'Food & dining', icon: 'Utensils', desc: 'Iconic local bites and street-food precincts', place_count: 0 },
  { name: 'Nightlife', short: 'Nightlife', icon: 'Music2', desc: 'Evening social hubs and late-night hangouts', place_count: 0 },
  { name: 'Play zones and entertainment', short: 'Play & entertainment', icon: 'Gamepad2', desc: 'Games, trails, parks and interactive fun', place_count: 0 },
  { name: 'Cafes and restaurants', short: 'Cafes & restaurants', icon: 'Coffee', desc: 'Neighbourhood coffee spots and dining streets', place_count: 0 },
  { name: 'Resorts and staycations', short: 'Resorts & staycations', icon: 'Palmtree', desc: 'Slow coastal breaks and weekend escapes', place_count: 0 },
  { name: 'Places and tourist attractions', short: 'Places & attractions', icon: 'Camera', desc: 'Promenades, forts, museums and landmarks', place_count: 0 },
];

const ICON_MAP = { Utensils, Music2, Gamepad2, Coffee, Palmtree, Camera };
const NAV_ITEMS = ['Home', 'Explore', 'Live Map', 'Experiences', 'AI Trip Planner', 'Hidden Gems'];

export default function App() {
  // Dynamic metadata from backend
  const [areas, setAreas] = useState(FALLBACK_AREAS);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [moods, setMoods] = useState(FALLBACK_MOODS);
  const [companions, setCompanions] = useState(FALLBACK_COMPANIONS);
  const [budgets, setBudgets] = useState(FALLBACK_BUDGETS);
  const [timeSlots, setTimeSlots] = useState(FALLBACK_TIMES);
  const [apiStatus, setApiStatus] = useState({ connected: false, mode: 'connecting', published: 0, drafts: 0 });
  const [liveTick, setLiveTick] = useState(0);

  // User discovery preferences & live geolocation
  const [area, setArea] = useState('Bandra');
  const [mood, setMood] = useState(['Food lover']);
  const [comp, setComp] = useState('Friends');
  const [budget, setBudget] = useState('₹500–₹1,000');
  const [time, setTime] = useState('Evening');
  const [indoorOutdoor, setIndoorOutdoor] = useState('Any');
  const [interest, setInterest] = useState('');
  const [userLocation, setUserLocation] = useState(null);

  // Navigation & UI state
  const [page, setPage] = useState('Home');
  const [step, setStep] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [toast, setToast] = useState('');
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [focusedMapId, setFocusedMapId] = useState(null);
  const [suggestOpen, setSuggestOpen] = useState(false);

  // Explore & Live Map shared filters
  const [exploreArea, setExploreArea] = useState('All');
  const [exploreCategory, setExploreCategory] = useState('');
  const [exploreMood, setExploreMood] = useState('');
  const [query, setQuery] = useState('');
  const [exploreView, setExploreView] = useState('split'); // 'grid' | 'split' | 'map'
  const [explorePlaces, setExplorePlaces] = useState([]);
  const [exploreLoading, setExploreLoading] = useState(false);

  // Recommendations state
  const [recs, setRecs] = useState([]);
  const [recsView, setRecsView] = useState('split'); // 'grid' | 'split'
  const [recsMeta, setRecsMeta] = useState({ loading: false, message: '', total: 0 });

  // Category page state
  const [catArea, setCatArea] = useState('All');
  const [catSearch, setCatSearch] = useState('');
  const [catPlaces, setCatPlaces] = useState([]);
  const [catLoading, setCatLoading] = useState(false);

  // Planner / Itinerary state
  const [itinerary, setItinerary] = useState(null);
  const [itineraryLoading, setItineraryLoading] = useState(false);
  const [planNotes, setPlanNotes] = useState('');
  const [areaPool, setAreaPool] = useState([]);

  // Hidden Gems & Curator Studio state
  const [gemsTab, setGemsTab] = useState('gems');
  const [hiddenGems, setHiddenGems] = useState([]);
  const [curatorPlaces, setCuratorPlaces] = useState([]);
  const [curatorStatusFilter, setCuratorStatusFilter] = useState('all');
  const [gemsLoading, setGemsLoading] = useState(false);

  // Saved wishlist & plans
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vybe-wishlist-cache') || '[]');
    } catch {
      return [];
    }
  });
  const [plans, setPlans] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vybe-plans-cache') || '[]');
    } catch {
      return [];
    }
  });

  const notify = useCallback((text) => {
    setToast(text);
    window.clearTimeout(window.__vybeToastTimer);
    window.__vybeToastTimer = window.setTimeout(() => setToast(''), 2800);
  }, []);

  const go = useCallback((target) => {
    setPage(target);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshMetadata = useCallback(async () => {
    try {
      const [meta, health] = await Promise.all([api.metadata(), api.health()]);
      if (meta.areas?.length) setAreas(meta.areas);
      if (meta.categories?.length) setCategories(meta.categories);
      if (meta.moods?.length) setMoods(meta.moods);
      if (meta.companions?.length) setCompanions(meta.companions);
      if (meta.budgets?.length) setBudgets(meta.budgets);
      if (meta.time_slots?.length) setTimeSlots(meta.time_slots);
      setApiStatus({
        connected: true,
        mode: health.database,
        published: health.places_published ?? meta.stats?.published ?? 0,
        drafts: health.places_drafts ?? meta.stats?.drafts ?? 0,
      });
    } catch {
      setApiStatus((prev) => ({ ...prev, connected: false, mode: 'offline' }));
    }
  }, []);

  const refreshUserCollections = useCallback(async () => {
    try {
      const [wRes, pRes] = await Promise.all([api.listWishlist(), api.listPlans()]);
      const wItems = wRes.items || [];
      const pItems = pRes.items || [];
      setWishlist(wItems);
      setPlans(pItems);
      localStorage.setItem('vybe-wishlist-cache', JSON.stringify(wItems));
      localStorage.setItem('vybe-plans-cache', JSON.stringify(pItems));
    } catch {
      // Keep local cache when backend is unreachable
    }
  }, []);

  useEffect(() => {
    refreshMetadata();
    refreshUserCollections();
  }, [refreshMetadata, refreshUserCollections]);

  // Real-time Server-Sent Events subscription so map & lists stay live across edits/tabs
  useEffect(() => {
    const base = import.meta.env.VITE_API_BASE || '';
    const source = new EventSource(`${base}/api/events`);
    source.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'places_updated') {
          setLiveTick((t) => t + 1);
          refreshMetadata();
        }
      } catch {
        // ignore keepalives or parse errors
      }
    };
    return () => source.close();
  }, [refreshMetadata]);

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        notify('Live location pinned — sorting by distance');
      },
      () => {
        notify('Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, [notify]);

  // Fetch Explore / Live Map places dynamically
  useEffect(() => {
    if (page !== 'Explore' && page !== 'Live Map') return;
    let active = true;
    setExploreLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.listPlaces({
          area: exploreArea === 'All' ? '' : exploreArea,
          category: exploreCategory,
          mood: exploreMood,
          q: query.trim(),
          status: 'published',
          lat: userLocation?.lat,
          lng: userLocation?.lng,
        });
        if (active) setExplorePlaces(res.items || []);
      } catch (err) {
        if (active) notify(err.message || 'Could not load places.');
      } finally {
        if (active) setExploreLoading(false);
      }
    }, 160);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, exploreArea, exploreCategory, exploreMood, query, userLocation, liveTick, notify]);

  // Fetch Category places dynamically
  useEffect(() => {
    if (page !== 'Category') return;
    let active = true;
    setCatLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.listPlaces({
          area: catArea === 'All' ? '' : catArea,
          category: interest,
          q: catSearch.trim(),
          status: 'published',
          lat: userLocation?.lat,
          lng: userLocation?.lng,
        });
        if (active) setCatPlaces(res.items || []);
      } catch {
        if (active) setCatPlaces([]);
      } finally {
        if (active) setCatLoading(false);
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, catArea, interest, catSearch, userLocation, liveTick]);

  // Fetch Hidden Gems & Curator listings dynamically
  const loadGemsAndCurator = useCallback(async () => {
    setGemsLoading(true);
    try {
      const [gemsRes, allRes] = await Promise.all([
        api.listPlaces({ hidden_gems_only: true, status: 'published' }),
        api.listPlaces({ status: curatorStatusFilter, limit: 200 }),
      ]);
      setHiddenGems(gemsRes.items || []);
      setCuratorPlaces(allRes.items || []);
    } catch (err) {
      notify(err.message || 'Could not load curated places.');
    } finally {
      setGemsLoading(false);
    }
  }, [curatorStatusFilter, notify]);

  useEffect(() => {
    if (page === 'Hidden Gems') {
      loadGemsAndCurator();
    }
  }, [page, liveTick, loadGemsAndCurator]);

  // Fetch area places for Trip Planner manual additions
  useEffect(() => {
    if (page !== 'AI Trip Planner') return;
    api
      .listPlaces({ area, status: 'published' })
      .then((res) => setAreaPool(res.items || []))
      .catch(() => setAreaPool([]));
  }, [page, area, liveTick]);

  // Dynamic recommendations fetcher
  const fetchRecommendations = useCallback(
    async (overrides = {}) => {
      const payload = {
        area: overrides.area ?? area,
        moods: overrides.moods ?? mood,
        companion: overrides.companion ?? comp,
        budget_label: overrides.budget_label ?? budget,
        time_of_day: overrides.time_of_day ?? time,
        category: overrides.category || null,
        indoor_outdoor: overrides.indoor_outdoor ?? indoorOutdoor,
        lat: userLocation?.lat ?? null,
        lng: userLocation?.lng ?? null,
      };
      setRecsMeta({ loading: true, message: '', total: 0 });
      try {
        const res = await api.recommend(payload);
        setRecs(res.items || []);
        setRecsMeta({
          loading: false,
          message: res.message || '',
          total: res.total ?? (res.items || []).length,
        });
      } catch (err) {
        setRecs([]);
        setRecsMeta({ loading: false, message: err.message || 'Unable to fetch recommendations.', total: 0 });
      }
    },
    [area, mood, comp, budget, time, indoorOutdoor, userLocation]
  );

  // Dynamic itinerary generator
  const buildDynamicItinerary = useCallback(
    async (overrides = {}) => {
      setItineraryLoading(true);
      try {
        const res = await api.generateItinerary({
          area: overrides.area ?? area,
          moods: overrides.moods ?? mood,
          companion: overrides.companion ?? comp,
          budget_label: overrides.budget_label ?? budget,
          time_of_day: overrides.time_of_day ?? time,
          indoor_outdoor: overrides.indoor_outdoor ?? indoorOutdoor,
          lat: userLocation?.lat ?? null,
          lng: userLocation?.lng ?? null,
        });
        setItinerary(res);
      } catch (err) {
        notify(err.message || 'Could not generate itinerary.');
      } finally {
        setItineraryLoading(false);
      }
    },
    [area, mood, comp, budget, time, indoorOutdoor, userLocation, notify]
  );

  useEffect(() => {
    if (page === 'AI Trip Planner' && !itinerary) {
      buildDynamicItinerary();
    }
  }, [page, itinerary, buildDynamicItinerary]);

  const toggleMood = (m) =>
    setMood((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));

  const savedKeys = useMemo(
    () => new Set(wishlist.map((w) => w.item_key || w.place_id || w.name)),
    [wishlist]
  );

  const isPlaceSaved = useCallback(
    (place) => savedKeys.has(place.id) || savedKeys.has(place.name),
    [savedKeys]
  );

  const handleToggleWishlist = async (place) => {
    const key = place.id || place.name;
    try {
      const res = await api.toggleWishlist({
        item_key: key,
        place_id: place.id,
        name: place.name,
        area: place.area,
        category: place.category,
      });
      setWishlist(res.items || []);
      localStorage.setItem('vybe-wishlist-cache', JSON.stringify(res.items || []));
      notify(res.saved ? `Saved ${place.name} to wishlist` : `Removed ${place.name} from wishlist`);
    } catch {
      setWishlist((prev) => {
        const exists = prev.some((w) => (w.item_key || w.name) === key);
        const next = exists
          ? prev.filter((w) => (w.item_key || w.name) !== key)
          : [{ item_key: key, place_id: place.id, name: place.name, area: place.area, category: place.category }, ...prev];
        localStorage.setItem('vybe-wishlist-cache', JSON.stringify(next));
        notify(exists ? 'Removed from wishlist' : 'Saved to wishlist');
        return next;
      });
    }
  };

  const handleSavePlan = async (customStops = null) => {
    const stopsPayload = (customStops ?? itinerary?.stops ?? []).map((s) => ({
      slot: s.slot || 'Custom stop',
      suggested_time: s.suggested_time || '',
      place_id: s.place?.id || s.place_id,
      name: s.place?.name || s.name,
      area: s.place?.area || area,
      category: s.place?.category || '',
    }));

    const payload = {
      title: `${area} · ${time} plan`,
      area,
      moods: mood,
      companion: comp,
      budget,
      time_of_day: time,
      stops: stopsPayload,
      notes: planNotes.trim() || null,
    };

    try {
      const res = await api.createPlan(payload);
      const next = [res.plan, ...plans];
      setPlans(next);
      localStorage.setItem('vybe-plans-cache', JSON.stringify(next));
      notify('Outing plan saved to your space');
      go('My plans');
    } catch {
      const localPlan = { ...payload, id: `local-${Date.now()}`, created_at: new Date().toISOString() };
      const next = [localPlan, ...plans];
      setPlans(next);
      localStorage.setItem('vybe-plans-cache', JSON.stringify(next));
      notify('Saved locally (offline mode)');
      go('My plans');
    }
  };

  const handleDeletePlan = async (planId) => {
    try {
      await api.deletePlan(planId);
    } catch {
      // proceed with local state removal
    }
    const next = plans.filter((p) => p.id !== planId);
    setPlans(next);
    localStorage.setItem('vybe-plans-cache', JSON.stringify(next));
    notify('Plan deleted');
  };

  const handleAddStopToItinerary = (place) => {
    setItinerary((prev) => {
      const base = prev || {
        area: place.area,
        time_of_day: time,
        companion: comp,
        moods: mood,
        budget_label: budget,
        stops: [],
      };
      if (base.stops.some((s) => s.place?.id === place.id)) {
        notify(`${place.name} is already in your itinerary`);
        return base;
      }
      const nextStops = [
        ...base.stops,
        {
          slot: place.best_time_of_day?.[0] || time,
          suggested_time: 'Flexible',
          note: 'Added by you',
          why: [`located in ${place.area}`],
          place,
        },
      ];
      notify(`Added ${place.name} to your itinerary`);
      return { ...base, stops: nextStops };
    });
  };

  const handleRemoveStop = (placeId) => {
    setItinerary((prev) => {
      if (!prev) return prev;
      return { ...prev, stops: prev.stops.filter((s) => s.place?.id !== placeId) };
    });
  };

  const handlePlanAroundPlace = (place) => {
    setArea(place.area);
    setSelectedPlace(null);
    setItinerary({
      area: place.area,
      time_of_day: place.best_time_of_day?.[0] || time,
      companion: comp,
      moods: place.supported_moods?.length ? place.supported_moods.slice(0, 2) : mood,
      budget_label: budget,
      stops: [
        {
          slot: place.best_time_of_day?.[0] || time,
          suggested_time: 'Anchor stop',
          note: 'Your chosen starting point',
          why: [place.category],
          place,
        },
      ],
    });
    go('AI Trip Planner');
  };

  const handleFocusOnMap = (place) => {
    setFocusedMapId(place.id);
    if (page === 'Explore' && exploreView === 'grid') {
      setExploreView('split');
    } else if (page !== 'Explore' && page !== 'Live Map') {
      setExploreArea(place.area);
      go('Live Map');
    }
  };

  const handleSuggestSubmit = async (payload) => {
    const res = await api.createPlace(payload);
    notify(res.message || 'Place submitted!');
    setLiveTick((t) => t + 1);
    await Promise.all([refreshMetadata(), loadGemsAndCurator()]);
  };

  const handleTogglePublish = async (place) => {
    const nextStatus = place.publication_status === 'published' ? 'draft' : 'published';
    try {
      await api.updatePlace(place.id, { publication_status: nextStatus });
      notify(nextStatus === 'published' ? `${place.name} is now live` : `${place.name} moved to drafts`);
      setLiveTick((t) => t + 1);
      await Promise.all([refreshMetadata(), loadGemsAndCurator()]);
    } catch (err) {
      notify(err.message || 'Could not update status.');
    }
  };

  const handleDeletePlace = async (place) => {
    try {
      await api.deletePlace(place.id);
      notify(`Removed ${place.name}`);
      setLiveTick((t) => t + 1);
      await Promise.all([refreshMetadata(), loadGemsAndCurator()]);
    } catch (err) {
      notify(err.message || 'Could not delete place.');
    }
  };

  const beginDiscover = (chosenArea = null) => {
    if (chosenArea) setArea(chosenArea);
    setPage('Discover');
    setStep(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredAreas = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter((a) => `${a.name} ${a.sub} ${a.desc}`.toLowerCase().includes(q));
  }, [areas, query]);

  const plannerMapPlaces = useMemo(() => {
    const stopPlaces = (itinerary?.stops || []).map((s) => s.place).filter(Boolean);
    const seen = new Set(stopPlaces.map((p) => p.id));
    return [...stopPlaces, ...areaPool.filter((p) => !seen.has(p.id))];
  }, [itinerary, areaPool]);

  return (
    <>
      <header className="top">
        <a className="brand" onClick={() => go('Home')}>
          <span className="brandmark">v.</span>
          <span>
            VYBE<small>FIND YOUR KIND OF DAY</small>
          </span>
        </a>
        <nav>
          {NAV_ITEMS.map((n) => (
            <button key={n} className={page === n ? 'active' : ''} onClick={() => go(n)}>
              {n}
            </button>
          ))}
        </nav>
        <div className="navright">
          <span
            className={`status-dot ${apiStatus.connected ? 'live' : 'offline'}`}
            title={
              apiStatus.connected
                ? `Connected (${apiStatus.mode}) · ${apiStatus.published} published`
                : 'Backend offline'
            }
          >
            <i /> {apiStatus.connected ? `${apiStatus.published} live` : 'Offline'}
          </span>
          <button className="iconbtn" onClick={() => go('Wishlist')} aria-label="Wishlist">
            <Heart size={18} />
            <i>{wishlist.length}</i>
          </button>
          <button className="profile" onClick={() => go('My plans')}>
            <UserRound size={17} /> My space ({plans.length})
          </button>
          <button className="mobilemenu" onClick={() => setMobile(!mobile)} aria-label="Menu">
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      {mobile && (
        <div className="mobilelinks">
          {NAV_ITEMS.map((n) => (
            <button key={n} onClick={() => go(n)}>
              {n}
            </button>
          ))}
          <button onClick={() => go('Wishlist')}>Wishlist ({wishlist.length})</button>
          <button onClick={() => go('My plans')}>My plans ({plans.length})</button>
        </div>
      )}

      {/* HOME */}
      {page === 'Home' && (
        <>
          <section className="hero">
            <div className="heroimg" />
            <div className="herooverlay" />
            <div className="herocontent">
              <div className="eyebrow light">
                <span /> YOUR CITY, REIMAGINED
              </div>
              <h1>
                Your next experience
                <br />
                <em>starts here.</em>
              </h1>
              <p>
                Tell us where you are, what you're feeling and who you're with. Explore live places
                on OpenStreetMap, discover matches, and build a day worth remembering.
              </p>
              <div className="heroactions">
                <button className="primary" onClick={() => beginDiscover()}>
                  Discover my experience <ArrowRight size={17} />
                </button>
                <button className="ghost" onClick={() => go('Live Map')}>
                  Open live map <MapIcon size={17} />
                </button>
              </div>
              <div className="trust">
                <span className="avatars">●●●</span> {apiStatus.published} live curated places across
                5 Mumbai discovery areas
              </div>
            </div>
            <div className="hero-note">
              <span>01 / 05</span>
              <b>THE CITY IS YOURS</b>
              <span>SCROLL TO EXPLORE ↓</span>
            </div>
          </section>

          <section className="quicksearch wrap">
            <div className="searchintro">
              <span className="eyebrow">START SOMEWHERE</span>
              <h2>
                Where's the vybe
                <br />
                taking you?
              </h2>
            </div>
            <div className="searchbox">
              <label>
                <MapPin size={18} /> I'M EXPLORING
              </label>
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                {areas.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name} ({a.place_count ?? 0})
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  setExploreArea(area);
                  go('Explore');
                }}
              >
                Explore live <ArrowUpRight size={18} />
              </button>
            </div>
          </section>

          <section className="section wrap">
            <div className="sectionhead">
              <div>
                <span className="eyebrow">FIVE WAYS TO GET OUT THERE</span>
                <h2>
                  Your city, your <em>playground.</em>
                </h2>
                <p>Start with a place. Find a feeling. Let the day unfold.</p>
              </div>
              <button
                className="textlink"
                onClick={() => {
                  setExploreArea('All');
                  go('Live Map');
                }}
              >
                Open OpenStreetMap view <ArrowRight size={16} />
              </button>
            </div>
            <div className="areagrid">
              {areas.map((a, i) => (
                <article
                  key={a.name}
                  className={`areacard area${i}`}
                  onClick={() => {
                    setArea(a.name);
                    setExploreArea(a.name);
                    go('Explore');
                  }}
                >
                  <img src={a.img} alt={a.name} />
                  <div className="cardshade" />
                  <div className="areatext">
                    <span>
                      {a.tag} · {a.place_count ?? 0} PLACES
                    </span>
                    <h3>{a.name}</h3>
                    <p>{a.sub}</p>
                    <b>
                      Explore area <ArrowUpRight size={15} />
                    </b>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="moodband">
            <div className="wrap moodinner">
              <div>
                <span className="eyebrow light">IT'S ALL ABOUT THE FEELING</span>
                <h2>
                  What's your
                  <br />
                  <em>mood today?</em>
                </h2>
                <p>Pick a mood to jump straight into live ranked recommendations.</p>
                <button className="lightbtn" onClick={() => beginDiscover()}>
                  Find my vybe <ArrowRight size={17} />
                </button>
              </div>
              <div className="moodtiles">
                {moods.slice(0, 8).map((m) => (
                  <button
                    key={m.name}
                    onClick={() => {
                      setMood([m.name]);
                      fetchRecommendations({ moods: [m.name], area: 'All' });
                      go('Recommendations');
                    }}
                    className="moodtile"
                  >
                    <span>{m.glyph}</span>
                    {m.name}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="section wrap featurestrip">
            <div>
              <span className="eyebrow">A LITTLE HELP FROM YOUR CITY SIDEKICK</span>
              <h2>
                Good plans.
                <br />
                <em>Less planning.</em>
              </h2>
              <p>
                Tell VYBE what you're in the mood for. We score live listings by mood, companion,
                proximity, and highlights — and route your itinerary on OpenStreetMap.
              </p>
              <button className="primary dark" onClick={() => beginDiscover()}>
                Meet your experience finder <ArrowRight size={17} />
              </button>
            </div>
            <div className="featurevisual">
              <div className="orbit o1" />
              <div className="orbit o2" />
              <div className="featurecenter">
                <Sparkles size={34} />
                <b>
                  YOUR
                  <br />
                  VYBE
                </b>
              </div>
              <div className="floatpill f1">
                <Sun size={16} /> Golden hour
              </div>
              <div className="floatpill f2">
                <Coffee size={16} /> Slow mornings
              </div>
              <div className="floatpill f3">
                <PartyPopper size={16} /> Big energy
              </div>
            </div>
          </section>
        </>
      )}

      {/* EXPLORE & LIVE MAP */}
      {(page === 'Explore' || page === 'Live Map') && (
        <section className="pagewrap wrap">
          <div className="pagehero split-head">
            <div>
              <span className="eyebrow">
                {page === 'Live Map' ? 'REAL-TIME OPENSTREETMAP EXPLORER' : 'THE LIVE NEIGHBOURHOOD GUIDE'}
              </span>
              <h1>
                {page === 'Live Map' ? (
                  <>
                    Explore the city <em>live on the map.</em>
                  </>
                ) : (
                  <>
                    Explore your <em>side of town.</em>
                  </>
                )}
              </h1>
              <p>
                Powered by OpenStreetMap & real-time updates — filter, locate nearby spots, and add
                places directly to your itinerary.
              </p>
            </div>
            <div className="view-switch-row">
              {page === 'Explore' && (
                <div className="segmented">
                  <button
                    className={exploreView === 'grid' ? 'active' : ''}
                    onClick={() => setExploreView('grid')}
                  >
                    <LayoutGrid size={14} /> Grid
                  </button>
                  <button
                    className={exploreView === 'split' ? 'active' : ''}
                    onClick={() => setExploreView('split')}
                  >
                    <Columns size={14} /> Split
                  </button>
                  <button
                    className={exploreView === 'map' ? 'active' : ''}
                    onClick={() => setExploreView('map')}
                  >
                    <MapIcon size={14} /> Map
                  </button>
                </div>
              )}
              <button type="button" className="primary dark small-btn" onClick={() => setSuggestOpen(true)}>
                <Plus size={15} /> Add place
              </button>
            </div>
          </div>

          <div className="filterbar dynamic-filters">
            <div className="searchfield">
              <Search size={17} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search places, localities, beaches, cafés..."
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="filter-selects">
              <select value={exploreCategory} onChange={(e) => setExploreCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.short || c.name}
                  </option>
                ))}
              </select>

              <select value={exploreMood} onChange={(e) => setExploreMood(e.target.value)}>
                <option value="">All moods</option>
                {moods.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`outline small-btn ${userLocation ? 'active-save' : ''}`}
                onClick={handleLocateMe}
              >
                <LocateFixed size={14} /> {userLocation ? 'Near me on' : 'Near me'}
              </button>
            </div>
          </div>

          <div className="pill-tabs">
            <button
              className={exploreArea === 'All' ? 'active' : ''}
              onClick={() => setExploreArea('All')}
            >
              All areas ({apiStatus.published})
            </button>
            {areas.map((a) => (
              <button
                key={a.name}
                className={exploreArea === a.name ? 'active' : ''}
                onClick={() => setExploreArea(a.name)}
              >
                {a.name} ({a.place_count ?? 0})
              </button>
            ))}
          </div>

          <div className="results-bar">
            <span>
              {exploreLoading
                ? 'Syncing live places...'
                : `${explorePlaces.length} published ${
                    explorePlaces.length === 1 ? 'place' : 'places'
                  }${userLocation ? ' · sorted by distance' : ''}`}
            </span>
            {(exploreArea !== 'All' || exploreCategory || exploreMood || query) && (
              <button
                className="textlink"
                onClick={() => {
                  setExploreArea('All');
                  setExploreCategory('');
                  setExploreMood('');
                  setQuery('');
                }}
              >
                Reset filters
              </button>
            )}
          </div>

          {page === 'Live Map' ? (
            <div className="livemap-page-grid">
              <LiveMap
                places={explorePlaces}
                itineraryStops={itinerary?.stops || []}
                selectedPlaceId={focusedMapId}
                userLocation={userLocation}
                height={560}
                onSelectPlace={setSelectedPlace}
                onAddToItinerary={handleAddStopToItinerary}
                onLocateMe={handleLocateMe}
                savedIds={savedKeys}
                onToggleSave={handleToggleWishlist}
              />
              <div className="map-side-list">
                {explorePlaces.map((p) => (
                  <div
                    key={p.id}
                    className={`map-side-item ${focusedMapId === p.id ? 'active' : ''}`}
                    onClick={() => setFocusedMapId(p.id)}
                  >
                    <div className="map-side-top">
                      <span>{p.area}</span>
                      {p.distance_km != null && <b>{p.distance_km} km</b>}
                    </div>
                    <h4>{p.name}</h4>
                    <small>
                      {p.category}
                      {p.locality ? ` · ${p.locality}` : ''}
                    </small>
                    <div className="map-side-actions">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPlace(p);
                        }}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddStopToItinerary(p);
                        }}
                      >
                        + Stop
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : exploreLoading ? (
            <div className="loading-box">
              <Loader2 className="spin" size={22} /> Loading live catalogue...
            </div>
          ) : explorePlaces.length ? (
            <div className={`explore-layout ${exploreView}`}>
              {(exploreView === 'split' || exploreView === 'map') && (
                <div className="explore-map-pane">
                  <LiveMap
                    places={explorePlaces}
                    itineraryStops={itinerary?.stops || []}
                    selectedPlaceId={focusedMapId}
                    userLocation={userLocation}
                    height={exploreView === 'map' ? 560 : 520}
                    onSelectPlace={setSelectedPlace}
                    onAddToItinerary={handleAddStopToItinerary}
                    onLocateMe={handleLocateMe}
                    savedIds={savedKeys}
                    onToggleSave={handleToggleWishlist}
                  />
                </div>
              )}
              {exploreView !== 'map' && (
                <div className={exploreView === 'split' ? 'placegrid two-col' : 'placegrid'}>
                  {explorePlaces.map((p) => (
                    <PlaceCard
                      key={p.id}
                      place={p}
                      isSaved={isPlaceSaved(p)}
                      onToggleSave={handleToggleWishlist}
                      onSelect={setSelectedPlace}
                      onFocusMap={handleFocusOnMap}
                      onAddToItinerary={handleAddStopToItinerary}
                      inItinerary={itinerary?.stops?.some((s) => s.place?.id === p.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="empty">
              <Compass size={28} />
              <h3>No places match those filters yet.</h3>
              <p>Try broadening your search or add a new place to this neighbourhood.</p>
              <button className="primary dark" onClick={() => setSuggestOpen(true)}>
                Suggest a place <Plus size={15} />
              </button>
            </div>
          )}

          {page === 'Explore' && exploreArea === 'All' && !query && !exploreCategory && !exploreMood && (
            <div className="areas-sub">
              <div className="sectionhead">
                <div>
                  <span className="eyebrow">BY NEIGHBOURHOOD</span>
                  <h2>Five launch areas</h2>
                </div>
              </div>
              <div className="areagrid exploregrid">
                {filteredAreas.map((a) => (
                  <article
                    key={a.name}
                    className="areacard"
                    onClick={() => {
                      setExploreArea(a.name);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <img src={a.img} alt={a.name} />
                    <div className="cardshade" />
                    <div className="areatext">
                      <span>
                        {a.tag} · {a.place_count ?? 0} PLACES
                      </span>
                      <h3>{a.name}</h3>
                      <p>{a.desc}</p>
                      <b>
                        Filter this area <ArrowUpRight size={15} />
                      </b>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* DISCOVER WIZARD */}
      {page === 'Discover' && (
        <section className="discover wrap">
          <div className="discoverhead">
            <span className="eyebrow">YOUR PERSONAL EXPERIENCE FINDER</span>
            <h1>
              Let's find your <em>kind of day.</em>
            </h1>
            <p>Your answers dynamically score and rank published spots across VYBE.</p>
            <div className="progress">
              <span style={{ width: `${((step + 1) / (advanced ? 5 : 3)) * 100}%` }} />
            </div>
            <small>
              STEP {step + 1} OF {advanced ? 5 : 3}
            </small>
          </div>

          <div className="wizard">
            <div className="wizardmain">
              {step === 0 ? (
                <>
                  <span className="eyebrow">01 — PICK YOUR PATCH</span>
                  <h2>
                    Where do you want to
                    <br />
                    find your next favourite?
                  </h2>
                  <div className="choicegrid areasel">
                    <button
                      className={area === 'All' ? 'chosen' : ''}
                      onClick={() => setArea('All')}
                    >
                      <Compass size={17} />
                      <span>Anywhere across all 5 areas</span>
                      {area === 'All' && <Check size={16} />}
                    </button>
                    {areas.map((a) => (
                      <button
                        key={a.name}
                        className={area === a.name ? 'chosen' : ''}
                        onClick={() => setArea(a.name)}
                      >
                        <MapPin size={17} />
                        <span>
                          {a.name} <small>({a.place_count ?? 0})</small>
                        </span>
                        {area === a.name && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                </>
              ) : step === 1 ? (
                <>
                  <span className="eyebrow">02 — SET THE TONE</span>
                  <h2>
                    What's the mood
                    <br />
                    you're going for?
                  </h2>
                  <p className="muted">Pick as many as you like.</p>
                  <div className="choicegrid moodselect">
                    {moods.map((m) => (
                      <button
                        key={m.name}
                        className={mood.includes(m.name) ? 'chosen' : ''}
                        onClick={() => toggleMood(m.name)}
                      >
                        <span className="moodglyph">{m.glyph}</span>
                        {m.name}
                        {mood.includes(m.name) && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                </>
              ) : step === 2 ? (
                <>
                  <span className="eyebrow">03 — WHO'S IN?</span>
                  <h2>
                    Who's coming
                    <br />
                    along for the ride?
                  </h2>
                  <div className="choicegrid companion">
                    {companions.map((c) => (
                      <button
                        key={c}
                        className={comp === c ? 'chosen' : ''}
                        onClick={() => setComp(c)}
                      >
                        <Users size={19} />
                        {c}
                        {comp === c && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                </>
              ) : step === 3 ? (
                <>
                  <span className="eyebrow">04 — MAKE IT WORK</span>
                  <h2>
                    What's your comfortable
                    <br />
                    spend for this plan?
                  </h2>
                  <div className="choicegrid budgetgrid">
                    {budgets.map((b) => (
                      <button
                        key={b}
                        className={budget === b ? 'chosen' : ''}
                        onClick={() => setBudget(b)}
                      >
                        <Wallet size={17} />
                        {b}
                        {budget === b && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                  <p className="muted">Budget is a preference, not a price quote.</p>
                </>
              ) : (
                <>
                  <span className="eyebrow">05 — WHEN'S THE PLAN?</span>
                  <h2>
                    What time are we
                    <br />
                    stepping out?
                  </h2>
                  <div className="choicegrid timegrid">
                    {timeSlots.map((t) => (
                      <button
                        key={t}
                        className={time === t ? 'chosen' : ''}
                        onClick={() => setTime(t)}
                      >
                        <Clock size={18} />
                        {t}
                        {time === t && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <aside className="wizardaside">
              <div className="asideicon">
                <Sparkles size={24} />
              </div>
              <h3>
                A day that feels
                <br />
                like <em>you.</em>
              </h3>
              <p>
                VYBE scores live places by mood overlap, companion fit, timing, proximity, and
                highlights — never inventing details.
              </p>
              <div className="asidefacts">
                <span>
                  <MapPin size={15} /> {area}
                </span>
                <span>
                  <Users size={15} /> {comp}
                </span>
                <span>
                  <Heart size={15} /> {mood.length ? mood.join(', ') : 'Any mood'}
                </span>
                <span>
                  <Clock size={15} /> {time}
                </span>
              </div>
            </aside>
          </div>

          <div className="wizardnav">
            <button className="backbtn" onClick={() => (step ? setStep(step - 1) : go('Home'))}>
              ← {step ? 'Back' : 'Exit'}
            </button>
            <button className="textlink" onClick={() => setAdvanced(!advanced)}>
              {advanced ? 'Use quick discovery' : 'Add budget & time preferences'}
            </button>
            <button
              className="primary dark"
              onClick={async () => {
                if (step < (advanced ? 4 : 2)) {
                  setStep(step + 1);
                } else {
                  await fetchRecommendations();
                  go('Recommendations');
                }
              }}
            >
              {step < (advanced ? 4 : 2) ? 'Continue' : 'Find my experience'}{' '}
              <ArrowRight size={17} />
            </button>
          </div>
        </section>
      )}

      {/* RECOMMENDATIONS */}
      {page === 'Recommendations' && (
        <section className="pagewrap wrap">
          <div className="pagehero split-head">
            <div>
              <span className="eyebrow">YOUR LIVE VYBE SHORTLIST</span>
              <h1>
                Matches shaped around <em>you.</em>
              </h1>
              <p>
                {area} · {mood.join(', ') || 'Open to anything'} · {comp} · {time}
              </p>
            </div>
            <div className="segmented">
              <button
                className={recsView === 'grid' ? 'active' : ''}
                onClick={() => setRecsView('grid')}
              >
                <LayoutGrid size={14} /> Cards
              </button>
              <button
                className={recsView === 'split' ? 'active' : ''}
                onClick={() => setRecsView('split')}
              >
                <MapIcon size={14} /> Split map
              </button>
            </div>
          </div>

          <div className="live-rerank-bar">
            <div className="rerank-controls">
              <select
                value={area}
                onChange={(e) => {
                  const val = e.target.value;
                  setArea(val);
                  fetchRecommendations({ area: val });
                }}
              >
                <option value="All">All areas</option>
                {areas.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                value={comp}
                onChange={(e) => {
                  const val = e.target.value;
                  setComp(val);
                  fetchRecommendations({ companion: val });
                }}
              >
                {companions.map((c) => (
                  <option key={c} value={c}>
                    With: {c}
                  </option>
                ))}
              </select>

              <select
                value={time}
                onChange={(e) => {
                  const val = e.target.value;
                  setTime(val);
                  fetchRecommendations({ time_of_day: val });
                }}
              >
                {timeSlots.map((t) => (
                  <option key={t} value={t}>
                    Time: {t}
                  </option>
                ))}
              </select>

              <select
                value={indoorOutdoor}
                onChange={(e) => {
                  const val = e.target.value;
                  setIndoorOutdoor(val);
                  fetchRecommendations({ indoor_outdoor: val });
                }}
              >
                <option value="Any">Setting: Any</option>
                <option value="Outdoor">Outdoor</option>
                <option value="Indoor">Indoor</option>
              </select>
            </div>

            <div className="rerank-actions">
              <button
                className="primary dark"
                onClick={() => {
                  buildDynamicItinerary();
                  go('AI Trip Planner');
                }}
              >
                <Wand2 size={15} /> Build itinerary
              </button>
              <button className="outline" onClick={() => beginDiscover()}>
                <RefreshCw size={15} /> Wizard
              </button>
            </div>
          </div>

          {recsMeta.loading ? (
            <div className="loading-box">
              <Loader2 className="spin" size={22} /> Scoring matching experiences...
            </div>
          ) : recs.length ? (
            <>
              <div className="results-bar">
                <span>
                  Showing {recs.length} ranked {recs.length === 1 ? 'match' : 'matches'} ·{' '}
                  {recsMeta.message}
                </span>
              </div>
              <div className={`explore-layout ${recsView}`}>
                {recsView === 'split' && (
                  <div className="explore-map-pane">
                    <LiveMap
                      places={recs.map((r) => r.place)}
                      itineraryStops={itinerary?.stops || []}
                      selectedPlaceId={focusedMapId}
                      userLocation={userLocation}
                      height={520}
                      onSelectPlace={setSelectedPlace}
                      onAddToItinerary={handleAddStopToItinerary}
                      onLocateMe={handleLocateMe}
                      savedIds={savedKeys}
                      onToggleSave={handleToggleWishlist}
                    />
                  </div>
                )}
                <div className={recsView === 'split' ? 'placegrid two-col' : 'placegrid'}>
                  {recs.map((item) => (
                    <PlaceCard
                      key={item.place.id}
                      place={item.place}
                      matchScore={item.match_score}
                      reasons={item.why}
                      isSaved={isPlaceSaved(item.place)}
                      onToggleSave={handleToggleWishlist}
                      onSelect={setSelectedPlace}
                      onFocusMap={(p) => setFocusedMapId(p.id)}
                      onAddToItinerary={handleAddStopToItinerary}
                      inItinerary={itinerary?.stops?.some((s) => s.place?.id === item.place.id)}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="empty">
              <Sparkles size={28} />
              <h3>No exact matches for that combination.</h3>
              <p>Try switching area to "All areas", loosening Indoor/Outdoor, or adding a spot.</p>
              <div className="resultactions center">
                <button
                  className="primary dark"
                  onClick={() => {
                    setArea('All');
                    setIndoorOutdoor('Any');
                    fetchRecommendations({ area: 'All', indoor_outdoor: 'Any' });
                  }}
                >
                  Show matches across all areas
                </button>
                <button className="outline" onClick={() => setSuggestOpen(true)}>
                  Suggest a place
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* AI TRIP PLANNER */}
      {page === 'AI Trip Planner' && (
        <section className="pagewrap wrap">
          <div className="pagehero">
            <span className="eyebrow">DYNAMIC DAY BUILDER & OPEN-SOURCE ROUTING</span>
            <h1>
              Your day, <em>your way.</em>
            </h1>
            <p>
              Generate a time-slotted itinerary from live curated places, inspect your route on
              OpenStreetMap, customize stops, and save your plan.
            </p>
          </div>

          <div className="planner">
            <div className="plannerform">
              <label>DISCOVERY AREA</label>
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                {areas.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name} ({a.place_count ?? 0} places)
                  </option>
                ))}
              </select>

              <label>WHAT ARE YOU IN THE MOOD FOR?</label>
              <div className="inlinechoices">
                {moods.slice(0, 8).map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    className={mood.includes(m.name) ? 'selected' : ''}
                    onClick={() => toggleMood(m.name)}
                  >
                    {m.name}
                  </button>
                ))}
              </div>

              <div className="form-row two">
                <div>
                  <label>WHO'S JOINING?</label>
                  <select value={comp} onChange={(e) => setComp(e.target.value)}>
                    {companions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>WHEN?</label>
                  <select value={time} onChange={(e) => setTime(e.target.value)}>
                    {timeSlots.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label>YOUR BUDGET PREFERENCE</label>
              <select value={budget} onChange={(e) => setBudget(e.target.value)}>
                {budgets.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <label>PERSONAL NOTES (OPTIONAL)</label>
              <input
                className="text-input"
                value={planNotes}
                onChange={(e) => setPlanNotes(e.target.value)}
                placeholder="e.g. Meet at 4:30 PM near Bandstand, sunset photos..."
              />

              <div className="planner-btns">
                <button
                  type="button"
                  className="primary full"
                  onClick={() => buildDynamicItinerary()}
                  disabled={itineraryLoading}
                >
                  <Wand2 size={17} />
                  {itineraryLoading ? 'Building itinerary...' : 'Generate smart itinerary'}
                </button>
                <button
                  type="button"
                  className="primary dark full"
                  onClick={() => handleSavePlan()}
                >
                  <Check size={17} /> Save this plan to My space
                </button>
              </div>
            </div>

            <div className="plannerpreview">
              <div className="eyebrow">LIVE GENERATED ITINERARY</div>
              <h3>
                {area} · <em>{time}</em>
              </h3>

              {itineraryLoading ? (
                <div className="itinerary-loading">
                  <Loader2 className="spin" size={20} /> Matching stops for your mood...
                </div>
              ) : itinerary?.stops?.length ? (
                <div className="itinerary-list">
                  {itinerary.stops.map((stop, idx) => (
                    <div key={`${stop.place?.id || idx}`} className="itinerary-stop">
                      <div className="stop-num">{idx + 1}</div>
                      <div className="stop-time">
                        <span>{stop.slot}</span>
                        <small>{stop.suggested_time}</small>
                      </div>
                      <div className="stop-body">
                        <strong onClick={() => stop.place && setSelectedPlace(stop.place)}>
                          {stop.place?.name || stop.name}
                        </strong>
                        <p>
                          {stop.place?.locality || stop.place?.area} · {stop.place?.category}
                        </p>
                        {stop.why?.length > 0 && (
                          <small className="stop-why">{stop.why.slice(0, 2).join(' · ')}</small>
                        )}
                      </div>
                      <button
                        type="button"
                        className="stop-remove"
                        onClick={() => handleRemoveStop(stop.place?.id)}
                        aria-label="Remove stop"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted-light">
                  Click "Generate smart itinerary" to assemble stops from published places in{' '}
                  {area}.
                </p>
              )}

              {areaPool.length > 0 && (
                <div className="add-stop-box">
                  <small>ADD ANOTHER STOP IN {area.toUpperCase()}</small>
                  <div className="add-stop-chips">
                    {areaPool
                      .filter((p) => !itinerary?.stops?.some((s) => s.place?.id === p.id))
                      .slice(0, 6)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleAddStopToItinerary(p)}
                        >
                          <Plus size={12} /> {p.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="planner-map-section">
            <div className="sectionhead">
              <div>
                <span className="eyebrow">OPEN-SOURCE ROUTE MAP</span>
                <h2>
                  Your stops on <em>OpenStreetMap.</em>
                </h2>
              </div>
              <span className="muted">Numbered pins follow your itinerary order with live OSRM routing.</span>
            </div>
            <LiveMap
              places={plannerMapPlaces}
              itineraryStops={itinerary?.stops || []}
              userLocation={userLocation}
              height={400}
              onSelectPlace={setSelectedPlace}
              onAddToItinerary={handleAddStopToItinerary}
              onLocateMe={handleLocateMe}
              savedIds={savedKeys}
              onToggleSave={handleToggleWishlist}
            />
          </div>
        </section>
      )}

      {/* EXPERIENCES */}
      {page === 'Experiences' && (
        <section className="pagewrap wrap">
          <div className="pagehero">
            <span className="eyebrow">FIND YOUR NEXT FAVOURITE</span>
            <h1>
              Explore by <em>experience.</em>
            </h1>
            <p>Choose a category to browse live curated places across the city.</p>
          </div>
          <div className="categorygrid">
            {categories.map((c) => {
              const IconComp = ICON_MAP[c.icon] || Compass;
              return (
                <button
                  key={c.name}
                  onClick={() => {
                    setInterest(c.name);
                    setCatArea('All');
                    setCatSearch('');
                    go('Category');
                  }}
                  className="categorycard"
                >
                  <span className="caticon">
                    <IconComp size={24} />
                  </span>
                  <span>
                    <b>{c.short || c.name}</b>
                    <small>
                      {c.place_count ?? 0} live {c.place_count === 1 ? 'place' : 'places'} ·{' '}
                      {c.desc}
                    </small>
                  </span>
                  <ArrowUpRight />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* CATEGORY LISTING */}
      {page === 'Category' && (
        <section className="pagewrap wrap">
          <button className="backbtn" onClick={() => go('Experiences')}>
            ← All experiences
          </button>
          <div className="pagehero">
            <span className="eyebrow">EXPERIENCE COLLECTION</span>
            <h1>
              {interest || 'Experiences'} <em>in your city.</em>
            </h1>
            <p>Filter by area, inspect on the map, or search within this collection.</p>
          </div>

          <div className="filterbar">
            <div className="searchfield">
              <Search size={17} />
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder={`Search ${interest.toLowerCase()}...`}
              />
            </div>
            <button className="outline small-btn" onClick={() => setSuggestOpen(true)}>
              <Plus size={15} /> Add to this category
            </button>
          </div>

          <div className="pill-tabs">
            <button className={catArea === 'All' ? 'active' : ''} onClick={() => setCatArea('All')}>
              All areas
            </button>
            {areas.map((a) => (
              <button
                key={a.name}
                className={catArea === a.name ? 'active' : ''}
                onClick={() => setCatArea(a.name)}
              >
                {a.name}
              </button>
            ))}
          </div>

          {catLoading ? (
            <div className="loading-box">
              <Loader2 className="spin" size={22} /> Loading {interest}...
            </div>
          ) : catPlaces.length ? (
            <div className="explore-layout split">
              <div className="explore-map-pane">
                <LiveMap
                  places={catPlaces}
                  itineraryStops={itinerary?.stops || []}
                  selectedPlaceId={focusedMapId}
                  userLocation={userLocation}
                  height={480}
                  onSelectPlace={setSelectedPlace}
                  onAddToItinerary={handleAddStopToItinerary}
                  onLocateMe={handleLocateMe}
                  savedIds={savedKeys}
                  onToggleSave={handleToggleWishlist}
                />
              </div>
              <div className="placegrid two-col">
                {catPlaces.map((p) => (
                  <PlaceCard
                    key={p.id}
                    place={p}
                    isSaved={isPlaceSaved(p)}
                    onToggleSave={handleToggleWishlist}
                    onSelect={setSelectedPlace}
                    onFocusMap={(pl) => setFocusedMapId(pl.id)}
                    onAddToItinerary={handleAddStopToItinerary}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="empty">
              <Compass size={28} />
              <h3>
                No published places in {interest} for {catArea} yet.
              </h3>
              <p>You can submit a verified local place right now and publish it live.</p>
              <button className="primary dark" onClick={() => setSuggestOpen(true)}>
                Add a place <Plus size={15} />
              </button>
            </div>
          )}
        </section>
      )}

      {/* HIDDEN GEMS & CURATOR STUDIO */}
      {page === 'Hidden Gems' && (
        <section className="pagewrap wrap">
          <div className="pagehero split-head">
            <div>
              <span className="eyebrow">THE PLACES BETWEEN THE POSTCARDS</span>
              <h1>
                Find the <em>unexpected.</em>
              </h1>
              <p>Lesser-known corners, community submissions, and live publication curation.</p>
            </div>
            <button className="primary dark" onClick={() => setSuggestOpen(true)}>
              <Plus size={16} /> Suggest a place
            </button>
          </div>

          <div className="pill-tabs">
            <button className={gemsTab === 'gems' ? 'active' : ''} onClick={() => setGemsTab('gems')}>
              <Flower2 size={14} /> Hidden Gems ({hiddenGems.length})
            </button>
            <button
              className={gemsTab === 'curator' ? 'active' : ''}
              onClick={() => setGemsTab('curator')}
            >
              <SlidersHorizontal size={14} /> Curator Studio ({apiStatus.published} published ·{' '}
              {apiStatus.drafts} drafts)
            </button>
          </div>

          {gemsTab === 'gems' ? (
            gemsLoading ? (
              <div className="loading-box">
                <Loader2 className="spin" size={22} /> Loading hidden gems...
              </div>
            ) : hiddenGems.length ? (
              <div className="explore-layout split">
                <div className="explore-map-pane">
                  <LiveMap
                    places={hiddenGems}
                    itineraryStops={itinerary?.stops || []}
                    selectedPlaceId={focusedMapId}
                    userLocation={userLocation}
                    height={500}
                    onSelectPlace={setSelectedPlace}
                    onAddToItinerary={handleAddStopToItinerary}
                    onLocateMe={handleLocateMe}
                    savedIds={savedKeys}
                    onToggleSave={handleToggleWishlist}
                  />
                </div>
                <div className="placegrid two-col">
                  {hiddenGems.map((p) => (
                    <PlaceCard
                      key={p.id}
                      place={p}
                      isSaved={isPlaceSaved(p)}
                      onToggleSave={handleToggleWishlist}
                      onSelect={setSelectedPlace}
                      onFocusMap={(pl) => setFocusedMapId(pl.id)}
                      onAddToItinerary={handleAddStopToItinerary}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="empty">
                <Flower2 size={28} />
                <h3>No hidden gems published yet.</h3>
                <p>Submit the first lesser-known local favourite.</p>
                <button className="primary dark" onClick={() => setSuggestOpen(true)}>
                  Suggest a place
                </button>
              </div>
            )
          ) : (
            <div className="curator-panel">
              <div className="results-bar">
                <div className="pill-tabs compact">
                  {['all', 'published', 'draft'].map((st) => (
                    <button
                      key={st}
                      className={curatorStatusFilter === st ? 'active' : ''}
                      onClick={() => setCuratorStatusFilter(st)}
                    >
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
                <span>Changes broadcast live to Explore & OpenStreetMap</span>
              </div>

              <div className="curator-table">
                {curatorPlaces.map((p) => (
                  <div key={p.id} className="curator-row">
                    <div className="curator-info">
                      <div className="curator-title">
                        <strong onClick={() => setSelectedPlace(p)}>{p.name}</strong>
                        <span className={`status-pill ${p.publication_status}`}>
                          {p.publication_status}
                        </span>
                        {p.is_hidden_gem && <span className="status-pill gem">hidden gem</span>}
                      </div>
                      <small>
                        {p.area}
                        {p.locality ? ` · ${p.locality}` : ''} · {p.category} · Source:{' '}
                        {p.data_source || 'Directory'}
                      </small>
                    </div>
                    <div className="curator-actions">
                      <button
                        type="button"
                        className="outline small-btn"
                        onClick={() => handleTogglePublish(p)}
                      >
                        {p.publication_status === 'published' ? (
                          <>
                            <EyeOff size={14} /> Unpublish
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={14} /> Publish
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="danger-btn"
                        onClick={() => handleDeletePlace(p)}
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* WISHLIST */}
      {page === 'Wishlist' && (
        <section className="pagewrap wrap">
          <div className="pagehero">
            <span className="eyebrow">YOUR LITTLE BLACK BOOK</span>
            <h1>
              Saved for <em>another day.</em>
            </h1>
            <p>Synced with your VYBE space so your shortlisted spots stay ready.</p>
          </div>
          {wishlist.length ? (
            <div className="savedlist">
              {wishlist.map((w) => (
                <div key={w.item_key || w.name} className="saveditem">
                  <Heart size={18} fill="currentColor" />
                  <div
                    className="saveditem-info"
                    onClick={async () => {
                      if (w.place_id) {
                        try {
                          const p = await api.getPlace(w.place_id);
                          setSelectedPlace(p);
                        } catch {
                          // ignore if deleted
                        }
                      }
                    }}
                  >
                    <b>{w.name}</b>
                    <small>
                      {[w.area, w.category].filter(Boolean).join(' · ') || 'Saved discovery'}
                    </small>
                  </div>
                  <button
                    onClick={() =>
                      handleToggleWishlist({
                        id: w.place_id || w.item_key,
                        name: w.name,
                        area: w.area,
                        category: w.category,
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              <Bookmark size={28} />
              <h3>Your wishlist is waiting.</h3>
              <p>Tap the heart on any place card to save it here.</p>
              <button className="primary dark" onClick={() => go('Explore')}>
                Explore places
              </button>
            </div>
          )}
        </section>
      )}

      {/* MY PLANS */}
      {page === 'My plans' && (
        <section className="pagewrap wrap">
          <div className="pagehero split-head">
            <div>
              <span className="eyebrow">YOUR PLANS, ALL IN ONE PLACE</span>
              <h1>
                Make room for <em>good days.</em>
              </h1>
              <p>Saved outing briefs and custom itineraries synced to your VYBE space.</p>
            </div>
            <button
              className="primary dark"
              onClick={() => {
                setItinerary(null);
                go('AI Trip Planner');
              }}
            >
              <Plus size={16} /> New itinerary
            </button>
          </div>

          {plans.length ? (
            <div className="plansgrid">
              {plans.map((p) => (
                <article key={p.id} className="plancard">
                  <div className="plancard-top">
                    <span className="eyebrow">VYBE PLAN</span>
                    <button
                      className="icon-trash"
                      onClick={() => handleDeletePlan(p.id)}
                      aria-label="Delete plan"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <h3>{p.title || p.area}</h3>
                  <p>{Array.isArray(p.moods) ? p.moods.join(', ') || 'Open mood' : p.mood}</p>
                  <div className="planmeta">
                    <span>
                      <MapPin size={15} />
                      {p.area}
                    </span>
                    <span>
                      <Users size={15} />
                      {p.companion || p.comp}
                    </span>
                    <span>
                      <Clock size={15} />
                      {p.time_of_day || p.time}
                    </span>
                    <span>
                      <Wallet size={15} />
                      {p.budget}
                    </span>
                  </div>
                  {p.stops?.length > 0 && (
                    <div className="plan-stops">
                      <small>PLANNED STOPS ({p.stops.length})</small>
                      <ul>
                        {p.stops.map((st, idx) => (
                          <li key={idx}>
                            <b>{st.slot}:</b> {st.name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {p.notes && <p className="plan-notes">“{p.notes}”</p>}
                  <button
                    className="outline small-btn full"
                    onClick={() => {
                      setArea(p.area);
                      setMood(Array.isArray(p.moods) ? p.moods : mood);
                      setComp(p.companion || p.comp || 'Friends');
                      setTime(p.time_of_day || p.time || 'Evening');
                      setBudget(p.budget || '₹500–₹1,000');
                      setItinerary(null);
                      go('AI Trip Planner');
                    }}
                  >
                    Re-open in Planner <ArrowRight size={14} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty">
              <CalendarDays size={28} />
              <h3>No plans just yet.</h3>
              <p>Start with a mood or generate an itinerary in the Trip Planner.</p>
              <button className="primary dark" onClick={() => beginDiscover()}>
                Create a plan <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      )}

      <footer>
        <div className="wrap footgrid">
          <div>
            <a className="brand footbrand" onClick={() => go('Home')}>
              <span className="brandmark">v.</span>
              <span>
                VYBE<small>FIND YOUR KIND OF DAY</small>
              </span>
            </a>
            <p>
              Your city. Your mood.
              <br />
              Your perfect experience.
            </p>
          </div>
          <div>
            <b>DISCOVER</b>
            {['Explore', 'Live Map', 'Experiences', 'AI Trip Planner', 'Hidden Gems'].map((n) => (
              <button key={n} onClick={() => go(n)}>
                {n}
              </button>
            ))}
          </div>
          <div>
            <b>YOUR VYBE</b>
            {['Wishlist', 'My plans'].map((n) => (
              <button key={n} onClick={() => go(n)}>
                {n}
              </button>
            ))}
            <button onClick={() => setSuggestOpen(true)}>Suggest a place</button>
          </div>
          <div>
            <b>STAY IN THE LOOP</b>
            <p>Good days are worth sharing.</p>
            <div className="socials">
              <Globe />
              <Mail />
            </div>
          </div>
        </div>
        <div className="wrap footbottom">
          <span>© 2026 VYBE. Maps by OpenStreetMap contributors · Routing via OSRM.</span>
          <span>
            API: {apiStatus.connected ? `Connected (${apiStatus.mode})` : 'Offline fallback'}
          </span>
        </div>
      </footer>

      <PlaceModal
        place={selectedPlace}
        isSaved={selectedPlace ? isPlaceSaved(selectedPlace) : false}
        onToggleSave={handleToggleWishlist}
        onPlanAround={handlePlanAroundPlace}
        onClose={() => setSelectedPlace(null)}
      />

      <SuggestPlaceModal
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        areas={areas}
        categories={categories}
        moods={moods}
        companions={companions}
        timeSlots={timeSlots}
        onSubmit={handleSuggestSubmit}
      />

      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  );
}
