/* ReLaak shared data layer: one loader + normalizer used by the Reuse Map and the Donation Finder. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => { try { const x = new URL(u, 'https://x.invalid'); return /^https?:$/.test(x.protocol) && x.host !== 'x.invalid' ? x.href : ''; } catch { return ''; } };
  
  /* Accepts ArcGIS / OSM / ReLaak property names. Classification is separate from donation verification. */
  function normalize(f, i, cats) {
    const p = f.properties || {};
    const pick = (...k) => { for (const x of k) if (p[x] != null && p[x] !== '') return p[x]; return ''; };
    const raw = String(pick('category', 'type', 'shop', 'amenity')).toLowerCase();
    let type = 'other';
    if (/second|vintage|thrift/.test(raw)) type = 'second-hand';
    else if (/charity/.test(raw)) type = 'charity';
    else if (/donat|recycling/.test(raw)) type = 'donation';
    else if (/shar|communit/.test(raw)) type = 'sharing';
    else if (/reuse|repair/.test(raw)) type = 'reuse-centre';
    const street = pick('addr_street', 'addr:street'), no = pick('addr_housenumber', 'addr:housenumber');
    cats = cats || [];
    const toIds = v => (Array.isArray(v) ? v : String(v || '').split(/[;,]/)).map(s => s.trim().toLowerCase()).filter(Boolean).map(s => (cats.find(c => c[0] === s || c[1].toLowerCase() === s) || [])[0]).filter(Boolean);
    const yes = v => /^(1|true|yes|ja)$/i.test(String(v));
    const ids = toIds(pick('acceptedItems', 'accepted_items'));
    const ll = L.GeoJSON.coordsToLatLng(f.geometry.coordinates); // handles [lon, lat]
    return {
      id: pick('id', 'OBJECTID', '@id') || 'loc' + i, name: pick('name') || 'Unnamed location', type, ll,
      address: pick('address') || [street, no].filter(Boolean).join(' '), postcode: pick('postcode', 'addr_postcode', 'addr:postcode'),
      city: pick('city', 'addr_city', 'addr:city'), phone: pick('phone', 'contact:phone'),
      website: safeUrl(pick('website', 'contact:website')), hours: pick('openingHours', 'opening_hours'),
      items: ids, instructions: pick('donationInstructions'), verified: String(pick('verificationStatus')).toLowerCase() === 'verified',
      lastVerified: pick('lastVerified'), source: pick('source'),
      rejected: toIds(pick('rejectedItems', 'rejected_items')), acceptsBroken: yes(pick('acceptsBroken')), collection: yes(pick('collectionAvailable'))
    };
  }
  const validPoint = f => f && f.geometry && f.geometry.type === 'Point' && Array.isArray(f.geometry.coordinates) &&
    f.geometry.coordinates.length >= 2 && f.geometry.coordinates.every(Number.isFinite);

  async function loadJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return r.json(); }


  let cache;
  // Returns {state: ok|empty|missing|invalid|error, locs}. 'error' (network) is not cached so it can be retried.
  async function loadLocations(cats, force) {
    if (cache && !force) return cache;
    let res;
    try {
      const d = await loadJSON('data/reuse_locations.geojson');
      const fs = d && d.type === 'FeatureCollection' && Array.isArray(d.features) ? d.features : null;
      if (!fs) res = { state: 'invalid', locs: [] };
      else { const locs = fs.filter(validPoint).map((f, i) => normalize(f, i, cats)); res = { state: locs.length ? 'ok' : 'empty', locs }; }
    } catch (e) { res = { state: e && e.message === '404' ? 'missing' : e instanceof SyntaxError ? 'invalid' : 'error', locs: [] }; }
    if (res.state !== 'error') cache = res;
    return res;
  }
  window.ReData = { esc, safeUrl, normalize, validPoint, loadJSON, loadLocations };
})();
