/* ReLaak Phase 02 — interactive reuse map. Exposes window.ReMap {html, init, destroy}. */
(function () {
  const START = { center: [52.0705, 4.3007], zoom: 12 }; // fallback overview of The Hague
  const TYPES = {
    'second-hand': { label: 'Second-hand shops', color: '#192C35', glyph: 'S' },
    charity: { label: 'Charity shops', color: '#7A4B2A', glyph: 'C' },
    donation: { label: 'Donation points', color: '#285D82', glyph: 'D' },
    sharing: { label: 'Community sharing spaces', color: '#C65325', glyph: 'G' },
    'reuse-centre': { label: 'Reuse centers', color: '#7B4FA3', glyph: 'R' },
    other: { label: 'Other reuse initiatives', color: '#58666C', glyph: '?' }
  };
  let map, st, root, cats = [], onResize;

  const { esc, safeUrl, validPoint, loadJSON } = ReData;
  const normalize = (f, i) => ReData.normalize(f, i, cats);
  const $ = id => root.querySelector('#' + id);

  function html() {
    return `<div class="wrap mp"><div class="head" style="margin:32px 0 20px"><h1 style="font-size:clamp(30px,5vw,46px);font-weight:800">Find reuse opportunities near you.</h1>
<p style="color:var(--muted);margin-top:10px">Discover second-hand shops, donation points and community reuse initiatives across The Hague and surrounding areas.</p></div>
<div class="mp-tabs" role="tablist"><button class="btn sec" id="tab-list" role="tab" aria-selected="true">List</button><button class="btn sec" id="tab-map" role="tab" aria-selected="false">Map</button></div>
<div class="mp-grid"><aside class="mp-side" id="side" aria-label="Search, filters and results">
<label class="sr" for="q">Search reuse locations</label><input id="q" type="search" class="mp-in" placeholder="Search reuse locations..." autocomplete="off">
<fieldset class="mp-f"><legend>Location type</legend><div class="mp-chips" id="types"><button type="button" class="chip" data-t="" aria-pressed="true">All locations</button>${Object.entries(TYPES).filter(e => e[0] !== 'other').map(([k, v]) => `<button type="button" class="chip" data-t="${k}" aria-pressed="false">${v.label}</button>`).join('')}</div></fieldset>
<label class="mp-f" for="item"><span>Household item</span><select id="item" class="mp-in"><option value="">Any item</option>${cats.map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join('')}</select></label>
<label class="mp-chk"><input type="checkbox" id="unv" checked> Include locations whose acceptance is not yet verified</label>
<div class="mp-row"><button class="btn sec" id="clear" type="button">Clear filters</button><button class="btn sec" id="reset" type="button">Reset view</button><button class="btn" id="loc" type="button">My location</button></div>
<p id="msg" class="mp-msg" role="status" aria-live="polite"></p><p id="count" class="mp-count" aria-live="polite"></p><ul id="list" class="mp-list"></ul></aside>
<div class="mp-mapwrap" id="mapwrap"><div id="reuse-map" class="mp-map" role="application" aria-label="Interactive map of reuse locations in Laak"></div>
<div class="mp-legend" aria-label="Legend"><b>Legend</b>${Object.values(TYPES).map(v => `<span><i style="background:${v.color}">${v.glyph}</i>${v.label}</span>`).join('')}</div></div></div>
<p class="mp-src">Basemap © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Location data may be incomplete or out of date; a shop being second-hand does not mean it accepts donations. Distances are straight-line, not walking distances. Contact the organization before visiting.</p></div>`;
  }

  function popup(l) {
    const t = TYPES[l.type], d = st.user ? dist(l) : '';
    return `<div class="mp-pop"><h3>${esc(l.name)}</h3><p class="mp-t">${t.label}</p>
<p>${esc([l.address, l.postcode].filter(Boolean).join(', ') || 'Address not available.')}</p>
<p><b>Accepted items:</b> ${l.items.length ? l.items.map(i => esc((cats.find(c => c[0] === i) || [, i])[1])).join(', ') : 'Not yet verified.'}</p>
<p><b>Opening hours:</b> ${esc(l.hours) || 'Opening hours not available.'}</p>
<p>${esc(l.instructions) || 'Donation acceptance has not yet been verified.'}</p>
<p class="mp-t">${l.verified ? 'Verified' + (l.lastVerified ? ' on ' + esc(l.lastVerified) : '') : 'Not verified. Contact the organization before visiting.'}${d ? ' · ' + d : ''}</p>
<p><a href="https://www.google.com/maps/dir/?api=1&destination=${l.ll.lat},${l.ll.lng}" target="_blank" rel="noopener">Get directions</a>${l.website ? ` · <a href="${esc(l.website)}" target="_blank" rel="noopener">Visit website</a>` : ''}</p></div>`;
  }
  function dist(l) {
    const R = 6371000, r = x => x * Math.PI / 180, a = st.user;
    const h = Math.sin(r(l.ll.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(l.ll.lat)) * Math.sin(r(l.ll.lng - a.lng) / 2) ** 2;
    const m = 2 * R * Math.asin(Math.sqrt(h));
    return (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km') + ' straight-line';
  }
  function icon(l) {
    const t = TYPES[l.type];
    return L.divIcon({ className: 'mp-pin', html: `<span style="background:${t.color}">${t.glyph}</span>`, iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
  }

  function filtered() {
    const q = st.q.trim().toLowerCase();
    return st.locs.filter(l => {
      if (st.type && l.type !== st.type) return false;
      if (st.item && !(l.items.includes(st.item) || (st.unv && !l.items.length))) return false;
      if (!q) return true;
      return [l.name, l.address, l.postcode, TYPES[l.type].label, ...l.items].join(' ').toLowerCase().includes(q);
    });
  }

  function refresh() {
    if (!map) return;
    st.layer.clearLayers();
    const res = filtered(), list = $('list');
    res.forEach(l => { const m = L.marker(l.ll, { icon: icon(l), title: l.name, alt: l.name, keyboard: true }).bindPopup(() => popup(l)); l.marker = m; st.layer.addLayer(m); });
    list.innerHTML = res.map(l => `<li><button type="button" class="mp-item" data-id="${esc(l.id)}"><i style="background:${TYPES[l.type].color}" aria-hidden="true">${TYPES[l.type].glyph}</i><span><b>${esc(l.name)}</b><small>${TYPES[l.type].label}${l.address ? ' · ' + esc(l.address) : ''}${st.user ? ' · ' + dist(l) : ''}</small></span></button></li>`).join('');
    const msg = $('msg');
    if (st.state !== 'ok') { msg.textContent = st.state === 'invalid' ? 'The reuse location data could not be read.' : 'Reuse location data is currently being prepared.'; $('count').textContent = ''; }
    else { msg.textContent = res.length ? '' : 'No locations match your search or filters.'; $('count').textContent = `${res.length} of ${st.locs.length} locations`; }
  }

  function select(id) {
    const l = st.locs.find(x => String(x.id) === id); if (!l) return;
    if (root.querySelector('.mp-tabs').offsetParent) tab('map');
    map.setView(l.ll, Math.max(map.getZoom(), 16)); l.marker && l.marker.openPopup();
  }
  function tab(w) {
    root.classList.toggle('show-map', w === 'map');
    $('tab-list').setAttribute('aria-selected', w === 'list'); $('tab-map').setAttribute('aria-selected', w === 'map');
    setTimeout(() => map && map.invalidateSize(), 50);
  }

  async function init(container, CATS, opts) {
    cats = CATS || []; root = container.querySelector('.mp'); st = { locs: [], q: '', type: '', item: '', unv: true, state: 'missing', user: null, gone: false };
    map = L.map('reuse-map', { center: START.center, zoom: START.zoom });
    let warned = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
      .on('tileerror', () => { if (!warned && !st.gone) { warned = true; $('msg').textContent = 'Some map tiles could not be loaded. Check your connection.'; } }).addTo(map);
    st.layer = L.layerGroup().addTo(map);
    const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
    on('q', 'input', e => { st.q = e.target.value; refresh(); });
    on('item', 'change', e => { st.item = e.target.value; refresh(); });
    on('unv', 'change', e => { st.unv = e.target.checked; refresh(); });
    on('types', 'click', e => { const b = e.target.closest('.chip'); if (!b) return; st.type = b.dataset.t; root.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === b)); refresh(); });
    on('clear', 'click', () => { st.q = st.type = st.item = ''; st.unv = true; $('q').value = ''; $('item').value = ''; $('unv').checked = true; root.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.t === '')); refresh(); });
    on('reset', 'click', fitAll);
    on('list', 'click', e => { const b = e.target.closest('.mp-item'); if (b) select(b.dataset.id); });
    on('tab-list', 'click', () => tab('list')); on('tab-map', 'click', () => tab('map'));
    on('loc', 'click', () => {
      if (!navigator.geolocation) { $('msg').textContent = 'Location is not available in this browser.'; return; }
      navigator.geolocation.getCurrentPosition(p => {
        st.user = { lat: p.coords.latitude, lng: p.coords.longitude }; // kept in memory only
        if (st.me) st.me.remove();
        st.me = L.layerGroup([L.circle(st.user, { radius: p.coords.accuracy, color: '#285D82', weight: 1, fillOpacity: .1 }), L.circleMarker(st.user, { radius: 7, color: '#fff', weight: 2, fillColor: '#285D82', fillOpacity: 1 }).bindPopup('You are here')]).addTo(map);
        map.setView(st.user, 15); $('msg').textContent = ''; refresh();
      }, () => { $('msg').textContent = 'Location permission was denied or unavailable. You can still search and browse the map.'; }, { timeout: 10000 });
    });
    onResize = () => map && map.invalidateSize(); window.addEventListener('resize', onResize);
    setTimeout(onResize, 100);

    // Reuse locations
    const res = await ReData.loadLocations(cats);
    if (st.gone) return;
    st.locs = res.locs; st.state = res.state === 'ok' ? 'ok' : res.state === 'invalid' ? 'invalid' : 'missing';
    refresh();
    fitAll();
    if (opts && opts.loc) { // deep link from the Donation Finder: #map?loc=ID
      if (st.locs.some(l => String(l.id) === opts.loc)) select(opts.loc);
      else $('msg').textContent = 'That location could not be found. You can still explore the map.';
    }
  }

  // Fit the view to the loaded locations (no boundary file involved); fall back to The Hague overview.
  function fitAll() {
    if (!map) return;
    const pts = st.locs.map(l => l.ll);
    if (!pts.length) return map.setView(START.center, START.zoom);
    if (pts.length === 1) return map.setView(pts[0], 15);
    const b = L.latLngBounds(pts);
    if (b.getSouthWest().distanceTo(b.getNorthEast()) > 80000) return map.setView(START.center, START.zoom); // implausible spread: use overview
    map.fitBounds(b, { padding: [40, 40], maxZoom: 15 });
  }

  function destroy() {
    if (st) st.gone = true;
    if (onResize) window.removeEventListener('resize', onResize);
    if (map) { map.off(); map.remove(); }
    map = st = root = onResize = null;
  }
  window.ReMap = { html, init, destroy, TYPES };
})();
