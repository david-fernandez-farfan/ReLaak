/* Browser-local profiles and atomic exchange state. No credentials are collected. */
(function () {
  const STATE = 'relaak.accounts.v1', SESSION = 'relaak.session.v1';
  const LISTINGS = 'relaak_exchange_listings', WANTED = 'relaak_exchange_wanted';
  const personal = ['relaak_exchange_saved', 'relaak_community_saved_events', 'relaak.saved.locations',
    'relaak_moveout_plan', 'relaak_exchange_requests', 'relaak.donations', 'relaak.wizard', 'relaak.prefill'];
  const demos = [
    { id: 'demo-emma', handle: 'emma', name: 'Emma', area: 'Laak', bio: 'International student', initials: 'EM' },
    { id: 'demo-lucas', handle: 'lucas', name: 'Lucas', area: 'Centrum', bio: 'Student', initials: 'LU' },
    { id: 'demo-sofia', handle: 'sofia', name: 'Sofia', area: 'Spoorwijk', bio: 'Student', initials: 'SO' }
  ].map(p => ({ ...p, demo: true }));
  const areas = ['Laak', 'Spoorwijk', 'Centrum', 'Stationsbuurt', 'Transvaalkwartier', 'Moerwijk', 'Escamp',
    'Segbroek', 'Scheveningen', 'Other area in The Hague', 'Other nearby area'];
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };
  const array = value => Array.isArray(value) ? value.filter(v => v != null) : [];
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const validProfile = p => typeof p?.id === 'string' && typeof p.name === 'string' && typeof p.handle === 'string';
  const validRecord = l => typeof l?.id === 'string';
  let raw, cached, invalidState = false, seeds = [], session = read(SESSION, ''), sessionOnly = false;
  const listeners = new Set();
  function state() {
    let value;
    try { value = localStorage.getItem(STATE); } catch { value = null; }
    if (cached && value === raw) return cached;
    raw = value;
    let data;
    try { data = JSON.parse(value); } catch { data = null; }
    invalidState = value !== null && (!data || typeof data !== 'object' || Array.isArray(data));
    cached = {
      profiles: array(data?.profiles).filter(validProfile), listings: array(data?.listings).filter(validRecord),
      wanted: array(data?.wanted).filter(validRecord), requests: array(data?.requests).filter(validRecord),
      transfers: array(data?.transfers).filter(validRecord), claims: array(data?.claims).filter(v => typeof v === 'string'),
      imported: array(data?.imported).filter(v => typeof v === 'string'), seeded: data?.seeded === true
    };
    return cached;
  }
  function mutate(change) {
    const data = state();
    if (invalidState) return 'Local account data could not be read. Existing storage has been retained.';
    const next = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]));
    const result = change(next);
    if (result !== true) return result;
    if (!write(STATE, next)) return 'Browser storage is unavailable or full. Your change was not saved.';
    raw = undefined;
    return true;
  }
  const profiles = () => [...demos, ...state().profiles];
  const profile = userId => profiles().find(p => p.id === userId);
  const current = () => profile(session);
  const activeId = () => current()?.id || '';
  const scopedKey = (key, userId = activeId()) => userId && personal.includes(key) ? key + '.profile.' + userId : key;
  const storage = {
    get(key, fallback, userId) { return read(scopedKey(key, userId), fallback); },
    set(key, value, userId) { return write(scopedKey(key, userId), value); },
    del(key, userId) {
      try { localStorage.removeItem(scopedKey(key, userId)); return true; } catch { return false; }
    },
    key: scopedKey
  };
  function signIn(userId) {
    if (userId && !profile(userId)) return 'This profile is unavailable.';
    session = userId || '';
    sessionOnly = session ? !write(SESSION, session) : !storage.del(SESSION, '');
    return true;
  }
  function profileFields(fields) {
    return { name: clean(fields.name, 50), area: areas.includes(fields.area) ? fields.area : '',
      bio: clean(fields.bio, 180), initials: clean(fields.initials, 3).toUpperCase() };
  }
  function create(fields) {
    const p = profileFields(fields), handle = clean(fields.handle, 32).toLowerCase();
    if (!p.name || !/^[a-z0-9][a-z0-9_-]{1,31}$/.test(handle)) return 'Enter a name and a local identifier of 2–32 letters, numbers, hyphens or underscores.';
    if (profiles().some(other => other.handle === handle)) return 'That local identifier is already in use.';
    const timestamp = Date.now(), userId = 'user-' + id();
    const result = mutate(data => {
      data.profiles.push({ ...p, id: userId, handle, createdAt: timestamp, updatedAt: timestamp });
      return true;
    });
    return result === true ? signIn(userId) : result;
  }
  function edit(fields) {
    const p = profileFields(fields), user = current();
    if (!user || user.demo || !p.name) return 'Enter a display name for your local profile.';
    return mutate(data => {
      data.profiles = data.profiles.map(record => record.id === user.id ? { ...record, ...p, updatedAt: Date.now() } : record);
      return true;
    });
  }
  function seed(listings) {
    seeds = listings;
    if (!state().seeded) mutate(data => {
      data.listings.push(...seeds.filter(l => !data.listings.some(existing => existing.id === l.id)));
      data.seeded = true;
      return true;
    });
  }
  function shared(key) {
    const data = state();
    const own = key === LISTINGS ? (data.seeded ? data.listings : [...data.listings, ...seeds]) : data.wanted;
    const claimed = new Set(data.claims);
    const ids = new Set(own.map(l => l.id));
    return own.concat(array(read(key, [])).filter(l => validRecord(l) && !ids.has(l.id) && !claimed.has(key + ':' + l.id)));
  }
  const listings = () => shared(LISTINGS);
  const wanted = () => shared(WANTED);
  const owns = record => Boolean(activeId()) && record?.ownerId === activeId();
  const liveRequest = r => r.status === 'pending' || r.status === 'accepted';
  const requests = () => {
    const userId = activeId();
    return userId ? state().requests.filter(r => r.ownerId === userId || r.requesterId === userId) : [];
  };
  const transfers = () => {
    const userId = activeId();
    return userId ? state().transfers.filter(r => r.giverId === userId || r.receiverId === userId) : [];
  };
  function saveListing(fields, editId) {
    const ownerId = activeId();
    if (!ownerId) return 'Sign in to publish an item.';
    if (!fields?.id || !clean(fields.title, 80) || !Number.isInteger(fields.quantity) || fields.quantity < 1 || fields.quantity > 99) return 'Enter a title and a quantity from 1 to 99.';
    return mutate(data => {
      const previous = data.listings.find(l => l.id === editId);
      if (editId && (!owns(previous) || previous.status === 'redistributed')) return 'You cannot edit this listing.';
      if (fields.plannerItemId && data.listings.some(l => l.ownerId === ownerId &&
          l.plannerItemId === fields.plannerItemId && l.id !== editId)) return 'This planner item already has a listing.';
      if (previous?.status === 'reserved' && previous.quantity !== fields.quantity) return 'Release the reservation before changing the quantity.';
      if (!editId && data.listings.some(l => l.id === fields.id)) return 'This listing has already been saved.';
      const listing = { ...previous, ...fields, ownerId, id: previous?.id || fields.id,
        status: previous?.status || 'available' };
      data.listings = data.listings.filter(l => l.id !== listing.id).concat(listing);
      return true;
    });
  }
  function manageListing(listingId, action) {
    return mutate(data => {
      const l = data.listings.find(x => x.id === listingId);
      if (!owns(l)) return 'You can only manage your own listings.';
      const accepted = data.requests.some(r => r.listingId === l.id && r.status === 'accepted');
      if (accepted && action !== 'delete') return 'Manage this reservation in My Requests.';
      if (action === 'delete') {
        data.listings = data.listings.filter(x => x.id !== l.id);
        data.requests = data.requests.map(r => r.listingId === l.id && liveRequest(r) ?
          { ...r, status: 'cancelled', updatedAt: Date.now() } : r);
        return true;
      }
      if (l.status === 'redistributed') return 'This transfer is already complete.';
      if (action === 'complete') return complete(data, l);
      if (!['reserved', 'available'].includes(action)) return 'That listing action is unavailable.';
      data.listings = data.listings.map(x => x === l ? { ...l, status: action, updatedAt: Date.now() } : x);
      return true;
    });
  }
  function saveWanted(record, remove = false) {
    const ownerId = activeId();
    if (!ownerId) return 'Sign in to manage wanted items.';
    return mutate(data => {
      if (remove) {
        if (!data.wanted.some(w => w.id === record.id && owns(w))) return 'You can only remove your own wanted items.';
        data.wanted = data.wanted.filter(w => w.id !== record.id);
      } else data.wanted.push({ ...record, ownerId });
      return true;
    });
  }
  function requestItem(listingId, message, collection) {
    const requesterId = activeId();
    return mutate(data => {
      const l = data.listings.find(x => x.id === listingId);
      if (!requesterId || !l || !profile(l.ownerId) || l.ownerId === requesterId || l.status !== 'available') return 'This item cannot be requested.';
      if (data.requests.some(r => r.listingId === l.id && r.requesterId === requesterId && liveRequest(r))) return 'You already have an active request for this item.';
      const now = Date.now();
      data.requests.push({ id: 'request-' + id(), listingId, ownerId: l.ownerId, requesterId,
        title: l.title, message: clean(message, 300), collection: clean(collection, 60), status: 'pending', createdAt: now, updatedAt: now });
      return true;
    });
  }
  function complete(data, listing, request) {
    const transferId = 'transfer-' + id();
    const now = Date.now();
    data.transfers.push({ id: transferId, listingId: listing.id, requestId: request?.id || null,
      giverId: listing.ownerId, receiverId: request?.requesterId || null, plannerItemId: listing.plannerItemId || null,
      title: listing.title, cat: listing.category, count: Math.max(1, Number(listing.quantity) || 1),
      method: 'Community Exchange', completedAt: now, simulation: true });
    data.listings = data.listings.map(l => l === listing ? { ...l, status: 'redistributed', updatedAt: now } : l);
    data.requests = data.requests.map(r => r === request ? { ...r, status: 'completed', updatedAt: now } :
      r.listingId === listing.id && liveRequest(r) ? { ...r, status: 'declined', updatedAt: now } : r);
    return true;
  }
  function transition(requestId, action) {
    return mutate(data => {
      const r = data.requests.find(entry => entry.id === requestId), userId = activeId();
      const l = r && data.listings.find(entry => entry.id === r.listingId);
      if (!userId || !r || !l || l.ownerId !== r.ownerId || !profile(r.requesterId)) return 'This request is unavailable.';
      const owner = userId === r.ownerId, requester = userId === r.requesterId;
      if (action === 'complete' && owner && r.status === 'accepted' && l.status === 'reserved') return complete(data, l, r);
      let next;
      if (action === 'accept' && owner && r.status === 'pending' && l.status === 'available' &&
          !data.requests.some(other => other.listingId === l.id && other.status === 'accepted')) next = 'accepted';
      if (action === 'decline' && owner && r.status === 'pending') next = 'declined';
      if (action === 'cancel' && (owner || requester) && liveRequest(r)) next = 'cancelled';
      if (!next) return 'That action is no longer available.';
      const now = Date.now();
      data.requests = data.requests.map(x => x === r ? { ...r, status: next, updatedAt: now } : x);
      if (next === 'accepted' || r.status === 'accepted') {
        data.listings = data.listings.map(x => x === l ? { ...l, status: next === 'accepted' ? 'reserved' : 'available', updatedAt: now } : x);
      }
      return true;
    });
  }
  function importGuest() {
    const user = current();
    if (!user || user.demo || state().imported.includes(user.id)) return 'Guest data has already been imported or cannot be imported into this profile.';
    for (const key of personal.filter(k => k !== 'relaak.prefill')) {
      const guest = storage.get(key, null, ''), own = storage.get(key, null, user.id);
      if (!guest) continue;
      let merged = own ?? guest;
      if (Array.isArray(guest) && (own === null || Array.isArray(own))) {
        const values = array(own);
        const identity = value => typeof value === 'object' ? value.id : value;
        const ids = new Set(values.map(identity));
        merged = values.concat(guest.filter(value => value != null && !ids.has(identity(value))));
      } else if (key === 'relaak_moveout_plan' && own?.items && guest.items && Array.isArray(own.items) && Array.isArray(guest.items)) {
        const ids = new Set(own.items.map(item => item?.id));
        merged = { ...own, items: own.items.concat(guest.items.filter(item => item?.id && !ids.has(item.id))) };
      }
      if (!storage.set(key, merged, user.id)) return 'Import paused because storage is unavailable or full. Guest originals are retained. You can retry.';
    }
    return mutate(data => {
      for (const [key, field] of [[LISTINGS, 'listings'], [WANTED, 'wanted']]) {
        for (const l of array(read(key, [])).filter(validRecord)) {
          const claim = key + ':' + l.id;
          if (data.claims.includes(claim) || data[field].some(x => x.id === l.id)) continue;
          data[field].push({ ...l, ownerId: user.id });
          data.claims.push(claim);
        }
      }
      data.imported.push(user.id);
      return true;
    });
  }
  function removePeople(ids, reset = false) {
    const affected = new Set(ids);
    const result = mutate(data => {
      data.profiles = data.profiles.filter(p => !affected.has(p.id));
      const removed = new Set(data.listings.filter(l => affected.has(l.ownerId)).map(l => l.id));
      const released = new Set(data.requests.filter(r => affected.has(r.requesterId) && r.status === 'accepted').map(r => r.listingId));
      data.listings = data.listings.filter(l => !removed.has(l.id)).map(l => released.has(l.id) && l.status === 'reserved' ?
        { ...l, status: 'available', updatedAt: Date.now() } : l);
      data.wanted = data.wanted.filter(w => !affected.has(w.ownerId));
      data.requests = data.requests.filter(r => !affected.has(r.ownerId) && !affected.has(r.requesterId));
      data.transfers = data.transfers.filter(t => (t.giverId && !affected.has(t.giverId)) || (t.receiverId && !affected.has(t.receiverId)))
        .map(t => ({ ...t, giverId: affected.has(t.giverId) ? null : t.giverId,
          receiverId: affected.has(t.receiverId) ? null : t.receiverId }));
      if (reset) data.listings.push(...seeds);
      return true;
    });
    if (result !== true) return result;
    const cleaned = ids.flatMap(userId => personal.map(key => storage.del(key, userId))).every(Boolean);
    if (!reset && affected.has(session)) signIn('');
    return cleaned ? true : 'Shared changes were saved. Some personal browser data could not be removed.';
  }
  function signInLink(destination, reason = '') {
    return '#sign-in?' + new URLSearchParams({ next: destination, reason });
  }
  window.addEventListener('storage', event => {
    if (event.key === SESSION || event.key === null) {
      session = read(SESSION, '');
      sessionOnly = false;
    }
    if ([STATE, SESSION, null].includes(event.key)) listeners.forEach(callback => callback(event.key));
  });
  window.ReAuth = { areas, storage, current, profiles, profile, owns, signIn, signInLink, create, edit, seed,
    sessionOnly: () => sessionOnly, listings, wanted, saveWanted, saveListing, manageListing,
    requests, transfers, requestItem, transition, importGuest,
    deleteProfile: () => current() && !current().demo ? removePeople([activeId()]) : 'Demonstration profiles can be reset.',
    reset: () => removePeople(demos.map(p => p.id), true),
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    isSessionChange: key => key === SESSION || key === null
  };
})();
