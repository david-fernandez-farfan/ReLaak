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

  const { esc } = ReData;
  const $ = id => root.querySelector('#' + id);
  const saveKey = 'relaak.saved.locations';
  function savedLocations() {
    const ids = ReAuth.storage.get(saveKey, []);
    return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
  }

  function html() {
    return `<div class="wrap mp"><div class="head" style="margin:32px 0 20px"><h1 style="font-size:clamp(30px,5vw,46px);font-weight:800">Find reuse opportunities near you.</h1>
<p style="color:var(--muted);margin-top:10px">Discover second-hand shops, donation points and community reuse initiatives across The Hague and surrounding areas.</p></div>
<div class="mp-tabs" role="tablist"><button class="btn sec" id="tab-list" role="tab" aria-controls="side" aria-selected="true">List</button><button class="btn sec" id="tab-map" role="tab" aria-controls="mapwrap" aria-selected="false" tabindex="-1">Map</button></div>
<div class="mp-grid"><aside class="mp-side" id="side" aria-label="Search, filters and results">
<label class="sr" for="q">Search reuse locations</label><input id="q" type="search" class="mp-in" placeholder="Search reuse locations..." autocomplete="off">
<label class="mp-f" for="types"><span>Location type</span><select class="mp-in" id="types"><option value="">All locations</option>${Object.entries(TYPES).map(([key, value]) => `<option value="${key}">${value.label}</option>`).join('')}</select></label>
<label class="mp-f" for="item" id="item-filter" hidden><span>Household item with verified acceptance</span><select id="item" class="mp-in"><option value="">Any item</option></select></label>
<p><a class="lnk" id="saved-locations" href="#map?saved=1">Saved reuse locations</a></p>
<div class="mp-row"><button class="btn sec" id="clear" type="button">Clear filters</button><button class="btn sec" id="reset" type="button">Reset view</button><button class="btn" id="loc" type="button">My location</button></div>
<p id="msg" class="mp-msg" role="status" aria-live="polite"></p><p id="count" class="mp-count" aria-live="polite"></p><ul id="list" class="mp-list"></ul></aside>
<div class="mp-mapwrap" id="mapwrap"><div id="reuse-map" class="mp-map" role="application" aria-label="Interactive map of reuse locations in The Hague and surrounding areas"></div>
<div class="mp-legend" aria-label="Legend"><b>Legend</b>${Object.values(TYPES).map(v => `<span><i style="background:${v.color}">${v.glyph}</i>${v.label}</span>`).join('')}</div></div></div>
<p class="mp-src">Basemap © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Check opening hours and accepted donations with each location before visiting.</p></div>`;
  }

  const known = value => {
    const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
    return /^(unknown|not verified|not yet verified|unverified|n\/a|none|null|undefined|-)\.?$/i.test(text) ? '' : text;
  };
  const weekdayNames = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };
  function openingHours(value) {
    const hours = known(value);
    const simple = /^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:[-,](?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s+((?:[01]\d|2[0-4]):[0-5]\d-(?:[01]\d|2[0-4]):[0-5]\d(?:,\s*(?:[01]\d|2[0-4]):[0-5]\d-(?:[01]\d|2[0-4]):[0-5]\d)*)$/;
    const entries = hours.split(';').map(part => part.trim().match(simple));
    if (!entries.every(Boolean)) return esc(hours);
    return '<ul>' + entries.map(([, days, times]) => '<li>' +
      days.replace(/[A-Z][a-z]/g, day => weekdayNames[day]).replace(/-/g, ' – ').replace(/,/g, ', ') +
      ' · ' + times.replace(/-/g, ' – ') + '</li>').join('') + '</ul>';
  }
  const saveLabel = saved => saved ? 'Remove from saved locations' : 'Save location';

  function popup(l) {
    const t = TYPES[l.type], d = st.user ? dist(l) : '', isSaved = savedLocations().has(String(l.id));
    const address = [known(l.address), [known(l.postcode), known(l.city)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const hours = openingHours(l.hours), phone = known(l.phone), instructions = l.verified && known(l.instructions);
    const items = l.verified ? l.items.map(id => cats.find(c => c[0] === id)?.[1]).filter(Boolean) : [];
    const detail = (label, content) => content ? '<div><dt>' + label + '</dt><dd>' + content + '</dd></div>' : '';
    const fields = detail('Address', esc(address)) + detail('Opening hours', hours) + detail('Telephone', esc(phone)) +
      detail('Accepted items', items.map(esc).join(', '));
    return `<div class="mp-pop"><div class="mp-pop-head"><p class="mp-t">${t.label}</p><h3 tabindex="-1">${esc(l.name)}</h3>${d ? '<p class="mp-t">' + d + '</p>' : ''}</div>
${fields ? '<dl>' + fields + '</dl>' : ''}${instructions ? '<p>' + esc(instructions) + '</p>' : ''}
<div class="mp-pop-actions"><a class="btn sm2" href="https://www.google.com/maps/dir/?api=1&destination=${l.ll.lat},${l.ll.lng}" target="_blank" rel="noopener">Get directions</a>
${l.website ? `<a class="btn sec sm2" href="${esc(l.website)}" target="_blank" rel="noopener">Visit website</a>` : ''}
<button class="lnk" type="button" data-save-location="${esc(l.id)}" aria-pressed="${isSaved}">${saveLabel(isSaved)}</button></div><p class="dn-hint" data-save-status role="status"></p></div>`;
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
    const ids = st.savedOnly ? savedLocations() : null;
    return st.locs.filter(l => {
      if (ids && !ids.has(String(l.id))) return false;
      if (st.type && l.type !== st.type) return false;
      if (st.item && !(l.verified && l.items.includes(st.item))) return false;
      if (!q) return true;
      return [l.name, l.address, l.postcode, l.city, TYPES[l.type].label, ...l.items].join(' ').toLowerCase().includes(q);
    });
  }

  function refresh() {
    if (!map) return;
    st.layer.clearLayers();
    st.selectedRow = null;
    st.popups = new WeakMap();
    const res = filtered(), list = $('list');
    const popupOptions = { minWidth: 160, maxWidth: Math.min(290, Math.max(160, root.clientWidth - 80)), autoPanPaddingTopLeft: [16, 20], autoPanPaddingBottomRight: [16, 20] };
    res.forEach(l => { const m = L.marker(l.ll, { icon: icon(l), title: l.name, alt: l.name, keyboard: true }).bindPopup(() => popup(l), popupOptions);
      st.popups.set(m.getPopup(), { id: String(l.id), marker: m });
      l.marker = m; st.layer.addLayer(m); });
    list.innerHTML = res.map(l => `<li><button type="button" class="mp-item" data-id="${esc(l.id)}"><i style="background:${TYPES[l.type].color}" aria-hidden="true">${TYPES[l.type].glyph}</i><span><b>${esc(l.name)}</b><small>${TYPES[l.type].label}${l.address ? ' · ' + esc(l.address) : ''}${st.user ? ' · ' + dist(l) : ''}</small></span></button></li>`).join('');
    highlight();
    const msg = $('msg');
    if (st.state !== 'ok') { msg.textContent = st.state === 'invalid' ? 'The reuse location data could not be read.' : 'Reuse location data is currently being prepared.'; $('count').textContent = ''; }
    else { msg.textContent = res.length ? '' : 'No locations match your search or filters.'; $('count').textContent = `${res.length} of ${st.locs.length} locations`; }
  }

  function highlight(id, marker) {
    st.selectedRow?.removeAttribute('aria-current');
    st.selectedPin?.classList.remove('mp-pin-current');
    st.selectedRow = id ? $('list').querySelector('[data-id="' + CSS.escape(id) + '"]') : null;
    st.selectedPin = marker?.getElement();
    st.selectedRow?.setAttribute('aria-current', 'location');
    st.selectedPin?.classList.add('mp-pin-current');
  }

  function profileChanged() {
    if (!map || !st) return;
    if (st.savedOnly) refresh();
    else {
      const button = root.querySelector('[data-save-location]');
      if (!button) return;
      const isSaved = savedLocations().has(button.dataset.saveLocation);
      button.setAttribute('aria-pressed', isSaved);
      button.textContent = saveLabel(isSaved);
    }
  }

  function select(id, keyboard = false) {
    const l = st.locs.find(x => String(x.id) === id); if (!l) return;
    if (root.querySelector('.mp-tabs').offsetParent) tab('map');
    map.setView(l.ll, Math.max(map.getZoom(), 16));
    l.marker?.openPopup();
    if (keyboard) root.querySelector('.mp-pop h3')?.focus({ preventScroll: true });
  }
  function tab(w) {
    root.classList.toggle('show-map', w === 'map');
    for (const name of ['list', 'map']) {
      const button = $('tab-' + name);
      button.setAttribute('aria-selected', String(w === name));
      button.tabIndex = w === name ? 0 : -1;
    }
    if (w === 'map') map.invalidateSize({ pan: false });
  }

  async function init(container, CATS, opts) {
    cats = CATS || []; root = container.querySelector('.mp'); st = { locs: [], q: '', type: '', item: '', state: 'missing', user: null };
    const view = st;
    st.savedOnly = Boolean(opts?.saved);
    if (st.savedOnly) {
      $('saved-locations').href = '#map';
      $('saved-locations').textContent = 'Show all reuse locations';
    }
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-save-location]');
      if (!button) return;
      const ids = savedLocations(), id = button.dataset.saveLocation;
      if (ids.has(id)) ids.delete(id); else ids.add(id);
      const status = button.parentElement.querySelector('[data-save-status]');
      if (ReAuth.storage.set(saveKey, [...ids])) {
        profileChanged();
        if (status.isConnected) status.textContent = ids.has(id) ? 'Location saved on this device.' : 'Location removed from saved.';
      } else status.textContent = 'Could not save your changes on this device.';
    });
    map = L.map('reuse-map', { center: START.center, zoom: START.zoom });
    let warned = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
      .on('tileerror', () => { if (!warned && view === st) { warned = true; $('msg').textContent = 'Some map tiles could not be loaded. Check your connection.'; } }).addTo(map);
    st.layer = L.layerGroup().addTo(map);
    map.on('popupopen', event => {
      const selected = st.popups?.get(event.popup);
      if (selected) highlight(selected.id, selected.marker);
    });
    map.on('popupclose', () => highlight());
    const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
    on('q', 'input', e => { st.q = e.target.value; refresh(); });
    on('item', 'change', e => { st.item = e.target.value; refresh(); });
    on('types', 'change', e => { st.type = e.target.value; refresh(); });
    on('clear', 'click', () => { st.q = st.type = st.item = ''; $('q').value = ''; $('types').value = ''; $('item').value = ''; refresh(); });
    on('reset', 'click', fitAll);
    on('list', 'click', e => { const b = e.target.closest('.mp-item'); if (b) select(b.dataset.id, e.detail === 0); });
    on('tab-list', 'click', () => tab('list')); on('tab-map', 'click', () => tab('map'));
    root.querySelector('.mp-tabs').addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const target = event.key === 'Home' || (event.key !== 'End' && event.target.id === 'tab-map') ? 'list' : 'map';
      event.preventDefault();
      tab(target);
      $('tab-' + target).focus();
    });
    on('loc', 'click', () => {
      if (!navigator.geolocation) { $('msg').textContent = 'Location is not available in this browser.'; return; }
      navigator.geolocation.getCurrentPosition(p => {
        if (view !== st) return;
        st.user = { lat: p.coords.latitude, lng: p.coords.longitude }; // kept in memory only
        if (st.me) st.me.remove();
        st.me = L.layerGroup([L.circle(st.user, { radius: p.coords.accuracy, color: '#285D82', weight: 1, fillOpacity: .1 }), L.circleMarker(st.user, { radius: 7, color: '#fff', weight: 2, fillColor: '#285D82', fillOpacity: 1 }).bindPopup('You are here')]).addTo(map);
        map.setView(st.user, 15); $('msg').textContent = ''; refresh();
      }, () => { if (view !== st) return; $('msg').textContent = 'Location permission was denied or unavailable. You can still search and browse the map.'; }, { timeout: 10000 });
    });
    onResize = () => map && map.invalidateSize(); window.addEventListener('resize', onResize);
    setTimeout(onResize, 100);

    // Reuse locations
    const res = await ReData.loadLocations(cats);
    if (view !== st) return;
    const center = L.latLng(START.center);
    st.locs = res.locs.map(l => ({ ...l, overviewDistance: center.distanceTo(l.ll) }))
      .sort((a, b) => a.overviewDistance - b.overviewDistance);
    const availableItems = new Set(st.locs.filter(l => l.verified).flatMap(l => l.items));
    $('item-filter').hidden = !availableItems.size;
    $('item').insertAdjacentHTML('beforeend', cats.filter(([id]) => availableItems.has(id))
      .map(([id, name]) => '<option value="' + esc(id) + '">' + esc(name) + '</option>').join(''));
    st.state = res.state === 'ok' ? 'ok' : res.state === 'invalid' ? 'invalid' : 'missing';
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
    if (onResize) window.removeEventListener('resize', onResize);
    if (map) { map.off(); map.remove(); }
    map = st = root = onResize = null;
  }
  window.ReMap = { html, init, destroy, TYPES, profileChanged };
})();
