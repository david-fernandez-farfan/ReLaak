/* ReLaak Phase 04 — Community Exchange (saved on this device). Exposes window.ReExchange {html, init, destroy, homeCards}. */
(function () {
  // Storage keys. Redistribution records reuse the Donation Finder's key so there is one impact-record store.
  const K = { L: 'relaak_exchange_listings', W: 'relaak_exchange_wanted', S: 'relaak_exchange_saved', R: 'relaak_exchange_requests', D: 'relaak.donations', P: 'relaak.prefill' };
  const store = ReAuth.storage;
  const arr = k => { const v = store.get(k, []); return Array.isArray(v) ? v : []; };
  const HOODS = ['Laak', 'Spoorwijk', 'Transvaalkwartier', 'Moerwijk', 'Centrum', 'Escamp', 'Segbroek', 'Scheveningen', 'Other area in The Hague', 'Other nearby area'];
  const COND = { 'like-new': 'Like new', good: 'Good', fair: 'Fair' };
  const STAT = { available: 'Available', reserved: 'Reserved', redistributed: 'Redistributed' };
  const COLL = ['Flexible collection', 'Weekdays', 'Weekends', 'By arrangement'];
  const DAY = 864e5, NOW = Date.now();
  // Fictional demonstration data: kept in code, never mixed into the user's stored listings.
  const DEMO = [['d1', 'Ceramic mug set', 'kitchenware', 'Four ceramic mugs, clean and in good condition.', 'good', 4, 'Laak', 'available', 1], ['d2', 'Desk lamp', 'home-decor', 'Simple desk lamp that works well. Bulb included.', 'good', 1, 'Spoorwijk', 'available', 2], ['d3', 'Study books', 'books', 'A small pile of first-year study books.', 'fair', 6, 'Transvaalkwartier', 'available', 3], ['d4', 'Cooking utensils', 'kitchenware', 'Spatulas, a ladle and a whisk.', 'good', 5, 'Laak', 'available', 4], ['d5', 'Small bedside table', 'furniture', 'Light wooden bedside table with one drawer.', 'good', 1, 'Moerwijk', 'reserved', 5], ['d6', 'USB charging cables', 'electronics', 'Three USB cables, all tested.', 'like-new', 3, 'Laak', 'available', 6], ['d7', 'Bedding set', 'textiles', 'Single duvet cover and pillowcase, washed.', 'good', 1, 'Spoorwijk', 'available', 7], ['d8', 'Plates and bowls', 'kitchenware', 'Six plates and four bowls.', 'fair', 10, 'Other nearby area', 'redistributed', 8], ['d9', 'Small bookshelf', 'furniture', 'Three-shelf bookshelf, easy to carry.', 'good', 1, 'Transvaalkwartier', 'available', 9], ['d10', 'Picture frames', 'home-decor', 'Assorted frames, A5 to A4.', 'like-new', 5, 'Laak', 'available', 10]]
    .map(d => ({ id: d[0], title: d[1], category: d[2], description: d[3], condition: d[4], quantity: d[5], neighborhood: d[6], status: d[7], createdAt: NOW - d[8] * DAY, images: [], collectionPreferences: 'Flexible collection', availability: '', isDemo: true, isLocalListing: false }));
  const demoOwners = ['demo-emma', 'demo-emma', 'demo-emma', 'demo-lucas', 'demo-lucas',
    'demo-sofia', 'demo-sofia', 'demo-lucas', 'demo-lucas', 'demo-sofia'];
  const seededListings = DEMO.map((listing, index) => {
    const ownerId = demoOwners[index];
    const sample = index === 9 ? { title: 'Plant pots', description: 'Five small pots for windowsill plants.' } :
      index === 4 ? { title: 'Small wooden chair', description: 'A sturdy chair with light signs of use.' } : {};
    return { ...listing, ...sample, ownerId, neighborhood: ReAuth.profile(ownerId).area, status: 'available' };
  });
  ReAuth.seed(seededListings);
  const WDEMO = [['w1', 'Looking for a desk lamp', 'home-decor', 'Moving into a room without lighting.', 'Laak', 'Soon', 1], ['w2', 'Looking for kitchen utensils', 'kitchenware', 'Need basics for a first shared kitchen.', 'Spoorwijk', '', 1], ['w3', 'Looking for textbooks', 'books', 'Any first-year computer science books.', 'Transvaalkwartier', '', 3]]
    .map(w => ({ id: w[0], title: w[1], category: w[2], description: w[3], neighborhood: w[4], urgency: w[5], quantity: w[6], createdAt: NOW - 2 * DAY, isDemo: true }));

  let F = { q: '', cat: '', cond: '', stat: 'available', hood: '', sort: 'new' }; // filters survive route changes
  let root, cats = [], P, imgs = [], pending = null;
  const esc = s => ReData.esc(s), $ = id => root.querySelector('#' + id);
  const cat = id => (Array.isArray(cats) ? cats : []).find(c => Array.isArray(c) && c[0] === id);
  const cn = id => (cat(id) || [, 'Other Items'])[1];
  const okL = l => l && typeof l.id === 'string' && typeof l.title === 'string' && cat(l.category) && Object.hasOwn(COND, l.condition) && Object.hasOwn(STAT, l.status);
  const photoAssets = new Map([
    ["d1","ceramic-mug-set.jpg","Group of assorted ceramic mugs"],
    ["d2","desk-lamp.jpg","Desk lamp with a metal shade"],
    ["d3","study-books.jpg","Stack of college textbooks"],
    ["d4","kitchen-utensils.jpg","Wooden spoons and kitchen utensils"],
    ["d5","small-wooden-chair.jpg","Wooden dining chair"],
    ["d6","usb-charging-cables.jpg","Coiled USB cable with a twist tie"],
    ["d7","bedding-set.jpg","Duvet and pillow on a bed"],
    ["d8","plates-and-bowls.jpg","Stack of ceramic dishes"],
    ["d9","small-bookshelf.jpg","Empty wooden bookcase"],
    ["d10","plant-pots.jpg","Stack of flowerpots"]
  ].map(([id, name, alt]) => [id, { url: './assets/images/exchange/' + name, alt }]));
  const seedById = new Map(seededListings.map(l => [l.id, l]));
  const example = l => {
    const seed = seedById.get(l.id);
    return seed && l.ownerId === seed.ownerId ? seed : null;
  };
  const uploadedImages = l => Array.isArray(l.images) ? l.images.filter(i => typeof i === 'string' && i.startsWith('data:image/')) : [];
  function imagesFor(l) {
    const uploads = uploadedImages(l);
    if (uploads.length) return uploads.map((url, index) => ({ url, alt: (index ? 'Another photo of ' : 'Photo of ') + l.title }));
    const seed = example(l);
    const photo = seed && l.title === seed.title && l.category === seed.category ? photoAssets.get(l.id) : null;
    return photo ? [photo] : [];
  }
  const local = () => ReAuth.listings().filter(okL).map(l => ({ ...l, images: uploadedImages(l), isDemo: Boolean(l.isDemo || example(l)), isLocalListing: true }));
  const localW = () => ReAuth.wanted().filter(w => w && typeof w.id === 'string' && typeof w.title === 'string' && cat(w.category));
  const all = local;
  const find = id => all().find(l => l.id === id);
  const saved = () => arr(K.S).filter(x => typeof x === 'string');
  const fdate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const heart = on => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="${on ? 'fill:currentColor' : ''}"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0016.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.700-2-4.500-2A5.500 5.500 0 002 8.500c0 2.300 1.500 4.050 3 5.500l7 7z"/></svg>`;
  function photo(l, media = imagesFor(l)[0]) {
    const category = cat(l.category) || CATS.find(c => c[0] === l.category);
    const image = media ? '<img data-exchange-photo src="' + esc(media.url) + '" alt="' +
      esc(media.alt) + '" loading="lazy" decoding="async">' : '';
    return '<span class="xc-photo">' + image + '<span class="xc-ph" role="img" aria-label="' +
      esc((category?.[1] || 'Item') + ' illustration') + '">' + ic(category?.[2] || 'pkg', 'stroke-width:1.5') + '</span></span>';
  }
  document.addEventListener('error', event => {
    const image = event.target;
    if (image.matches?.('img[data-exchange-photo]')) image.remove();
  }, true);
  const thumb = l => photo(l);
  const tags = l => `<span class="tag free">Free</span><span class="tag">${STAT[l.status]}</span>${l.isDemo ? '<span class="tag">Example</span>' : ''}`;
  const live = t => { const e = $('live'); if (e) e.textContent = t; };

  function card(l) {
    const on = saved().includes(l.id);
    return `<article class="xc"><a class="xc-img" href="#exchange?item=${encodeURIComponent(l.id)}" tabindex="-1">${thumb(l)}</a><button class="xc-save" data-save="${esc(l.id)}" aria-pressed="${on}" aria-label="Save item: ${esc(l.title)}" type="button">${heart(on)}</button>
<div class="xc-b"><h3><a href="#exchange?item=${encodeURIComponent(l.id)}">${esc(l.title)}</a></h3><p class="xc-m">${esc(cn(l.category))} · ${COND[l.condition]}</p><div class="tags">${tags(l)}</div><p class="xc-m">${esc(l.neighborhood)} (approx.) · ${fdate(l.createdAt)}</p></div></article>`;
  }
  const tabs = cur => `<nav class="xc-tabs" aria-label="Marketplace">${[['available', 'Available items'], ['wanted', 'Wanted items'], ['saved', `Saved items (${saved().length})`], ['mine', 'My listings']].map(t => `<a href="#exchange${t[0] === 'available' ? '' : '?tab=' + t[0]}" ${t[0] === cur ? 'aria-current="page"' : ''}>${t[1]}</a>`).join('')}</nav>`;

  function html() {
    return `<div class="wrap xc-page"><div class="xc-heading"><div>
<h1>Good things deserve a second home.</h1>
<p>Find and share useful household items for free. <span class="xc-area">${ic('pin')}The Hague and surrounding areas</span></p></div>
<a class="btn" href="#exchange?action=create">Give an item ${ic('arrow')}</a></div>
<div id="ex"></div><p class="xc-note">Listings stay in this browser. Example photographs illustrate the items. <a class="lnk" href="./assets/images/exchange/credits.html">Photo credits</a>.</p><p id="live" class="dn-hint" role="status" aria-live="polite"></p>
<section class="dn-sec"><h2 class="t" style="font-size:28px">How it works</h2><div class="grid g3" style="margin-top:16px">${[['pkg', 'Post an item', 'Share something useful that you no longer need.'], ['users', 'Connect', 'Find someone in your local community who could use it.'], ['rep', 'Pass it on', 'Arrange a collection and give your item a second life.']].map((s, i) => `<div class="card"><div class="ic">${ic(s[0])}</div><h3 style="font-size:18px">${i + 1}. ${s[1]}</h3><p style="color:var(--muted)">${s[2]}</p></div>`).join('')}</div></section>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Community guidelines</h2><ul class="xc-gl"><li>All items must be free.</li><li>Items should be safe, clean and usable.</li><li>Describe item condition accurately.</li><li>Respect other users.</li><li>Avoid publishing personal contact information publicly.</li><li>Arrange collections in appropriate safe locations.</li><li>Do not publish hazardous, illegal or restricted items.</li><li>Do not share exact private addresses publicly.</li></ul><p class="dn-hint">ReLaak does not verify participants and makes no guarantees about identity or collection safety.</p></section>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Frequently asked questions</h2><div style="margin-top:16px">${[['Is everything free?', 'Yes. Community Exchange is designed exclusively for free redistribution.'], ['Can I publish more than one item?', 'Yes. Create several listings, or use the quantity field for identical items.'], ['Can I request an item I need?', 'Yes. Use the Wanted items tab to describe what you are looking for.'], ['Where do collections take place?', 'In a future operational platform, participants would agree a safe collection arrangement. ReLaak does not arrange collections.'], ['Are listings visible to other users?', 'Listings are visible to other profiles in this browser.'], ['What happens when an item is redistributed?', 'Confirm the handover to add one completed transfer to your local history.'], ['Is ReLaak responsible for the items?', 'No. ReLaak does not handle, inspect or guarantee items or exchanges.']].map(q => `<details class="faq"><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('')}</div></section>
<dialog id="dlg" class="xc-dlg" aria-labelledby="dt"></dialog></div>`;
  }

  /* ---------- views ---------- */
  function viewList() {
    const opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${l}</option>`).join('');
    const categories = [['', 'All items'], ...cats.map(([id, name]) => [id, name])];
    const wide = matchMedia('(min-width: 760px)').matches;
    return `${tabs('available')}<div class="xc-ctl"><div class="xc-s"><label class="sr" for="q">Search items</label><input id="q" class="mp-in" type="search" data-f="q" placeholder="Search for mugs, lamps, books..." value="${esc(F.q)}"><button class="btn sec sm2" data-act="clearq" type="button">Clear search</button></div>
<label class="xc-category">Category<select class="mp-in" data-f="cat">${categories.map(([id, name]) => `<option value="${esc(id)}"${id === F.cat ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>
<div class="mp-chips" id="chips" role="group" aria-label="Item categories">${categories.map(([v, l]) => `<button type="button" class="chip" data-c="${v}" aria-pressed="${F.cat === v}">${esc(l)}</button>`).join('')}</div>
<details class="xc-advanced"${wide ? ' open' : ''}><summary>More filters</summary><div class="xc-sel"><label>Condition<select class="mp-in" data-f="cond"><option value="">Any condition</option>${opt(COND, F.cond)}</select></label><label>Availability<select class="mp-in" data-f="stat">${opt(STAT, F.stat)}</select></label>
<label>Neighborhood<select class="mp-in" data-f="hood"><option value="">All areas</option>${HOODS.map(h => `<option${F.hood === h ? ' selected' : ''}>${h}</option>`).join('')}</select></label>
<label>Sort<select class="mp-in" data-f="sort"><option value="new"${F.sort === 'new' ? ' selected' : ''}>Newest first</option><option value="old"${F.sort === 'old' ? ' selected' : ''}>Oldest first</option><option value="alpha"${F.sort === 'alpha' ? ' selected' : ''}>Alphabetical</option></select></label></div>
</details></div><p id="xcount" class="xc-count mp-count" aria-live="polite"></p><div id="xgrid" class="xc-grid"></div>
`;
  }
  function grid() {
    const el = $('xgrid'); if (!el) return;
    const q = F.q.trim().toLowerCase();
    let L = all().filter(l => (!F.cat || l.category === F.cat) && (!F.cond || l.condition === F.cond) && (!F.stat || l.status === F.stat) && (!F.hood || l.neighborhood === F.hood) && (!q || [l.title, l.description, cn(l.category), l.neighborhood].join(' ').toLowerCase().includes(q)));
    L.sort((a, b) => F.sort === 'alpha' ? a.title.localeCompare(b.title) : F.sort === 'old' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);
    $('xcount').textContent = `${L.length} matching ${L.length === 1 ? 'listing' : 'listings'}`;
    el.innerHTML = L.length ? L.map(card).join('') : `<div class="xc-empty"><p><b>No matching items found.</b></p><button class="btn sec" data-act="clearf" type="button">Clear filters</button> <a class="btn" href="#exchange?action=wanted">Create a wanted-item request</a></div>`;
  }
  function wantedCard(w) {
    const mine = ReAuth.owns(w);
    return `<article class="card xw"><span class="tag">${w.isDemo ? 'Example · ' : ''}Wanted</span><h3 style="font-size:18px;margin:8px 0">${esc(w.title)}</h3><p class="xc-m">${esc(cn(w.category))} · Qty ${+w.quantity || 1} · ${esc(w.neighborhood)} (approx.)${w.urgency ? ' · ' + esc(w.urgency) : ''}</p><p style="font-size:15px">${esc(w.description)}</p>
${mine ? `<button class="btn sec sm2" data-delw="${esc(w.id)}" type="button">Delete</button>` : w.isDemo ? `<button class="btn sm2" data-have="${esc(w.id)}" type="button">I have this item</button>` : `<a class="btn sec sm2" href="#exchange?action=create&wanted=${encodeURIComponent(w.id)}">Offer a matching item</a>`}</article>`;
  }
  const viewWanted = () => `${tabs('wanted')}<div class="cta" style="margin-top:0"><a class="btn" href="#exchange?action=wanted">Request an item</a></div><div class="xc-grid">${localW().concat(WDEMO).map(wantedCard).join('')}</div>`;
  function viewSaved() {
    const ids = saved();
    return `${tabs('saved')}${ids.length ? `<div class="xc-grid">${ids.map(id => { const l = find(id); return l ? card(l) : `<article class="card"><p><b>This listing is no longer available.</b></p><button class="btn sec sm2" data-save="${esc(id)}" type="button">Remove from saved</button></article>`; }).join('')}</div>` : '<p class="mp-msg">No saved items yet. Use the heart on any listing.</p>'}`;
  }
  function viewMine() {
    const allMine = local().filter(ReAuth.owns), status = P.get('status') || '';
    const L = allMine.filter(l => !status || l.status === status), W = localW().filter(ReAuth.owns), R = arr(K.D).filter(r => r && r.listingId);
    const act = l => `<a class="btn sec sm2" href="#exchange?item=${encodeURIComponent(l.id)}">View</a>${l.status !== 'redistributed' ? `<a class="btn sec sm2" href="#exchange?edit=${encodeURIComponent(l.id)}">Edit</a>` : ''}${l.status === 'available' ? `<button class="btn sec sm2" data-st="reserved" data-id="${esc(l.id)}" type="button">Mark as reserved</button>` : ''}${l.status === 'reserved' ? `<button class="btn sec sm2" data-st="available" data-id="${esc(l.id)}" type="button">Mark as available</button>` : ''}${l.status !== 'redistributed' ? `<button class="btn sm2" data-redis="${esc(l.id)}" type="button">Mark as redistributed</button>` : ''}<button class="lnk danger xc-delete" data-del="${esc(l.id)}" type="button">Delete</button>`;
    return `${tabs('mine')}<h2 class="dn-h3">My listings</h2><nav class="xc-tabs" aria-label="Listing status">${[['','All'],...Object.entries(STAT)].map(([key,label]) => `<a href="#exchange?tab=mine${key ? '&status=' + key : ''}"${key === status ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav><p><a class="lnk" href="#account?view=requests">Review incoming requests</a></p>${L.length ? L.map(l => `<article class="card xc-managed"><div class="xc-managed-thumb">${thumb(l)}</div><div class="xc-managed-info"><h3>${esc(l.title)}</h3><p class="xc-m">${esc(cn(l.category))} · ${+l.quantity || 1} items · ${fdate(l.createdAt)}</p><p class="xc-state" data-state="${l.status}">${STAT[l.status]}</p></div><div class="rc-a xc-managed-actions">${act(l)}</div></article>`).join('') : '<p class="mp-msg">You haven’t published any items yet. <a href="#exchange?action=create">Give an item</a></p>'}
<h2 class="dn-h3">My wanted requests</h2>${W.length ? W.map(wantedCard).join('') : '<p class="mp-msg xc-empty-note">No wanted requests.</p>'}
<h2 class="dn-h3">Local redistribution records</h2><p class="dn-hint">Self-reported and stored on this device only. Not independently verified.</p>${R.length ? `<ul class="mp-list">${R.map(r => `<li class="rec"><span>${esc(cn(r.cat))} · ${esc(r.date)}</span><input class="mp-in" style="width:80px" type="number" min="1" max="999" value="${+r.count || 1}" data-rec="${esc(r.id)}" aria-label="Items transferred"><button class="btn sec sm2" data-delr="${esc(r.id)}" type="button">Delete record</button></li>`).join('')}</ul>` : '<p class="dn-hint">No records yet.</p>'}`;
  }
  let returnTo = '#exchange';
  function viewItem(id) {
    const l = find(id);
    if (!l) return `<p class="mp-msg">This listing could not be found.</p><a class="btn" href="${esc(returnTo)}">Back to listings</a>`;
    const user = ReAuth.current(), owner = ReAuth.profile(l.ownerId);
    const rq = ReAuth.requests().find(r => r.listingId === l.id && r.requesterId === user?.id && ['pending','accepted'].includes(r.status));
    const gallery = imagesFor(l);
    const legacy = !l.ownerId && !user ? arr(K.R).find(r => r?.listingId === id) : null;
    const on = saved().includes(l.id), can = l.status === 'available' && owner && !ReAuth.owns(l) && !rq;
    return `<p><a class="lnk" href="${esc(returnTo)}">← Back to listings</a></p>${P.get('published') ? '<p class="mp-msg" role="status">Your item is published for other profiles in this browser.</p>' : ''}
<div class="card xc-det"><div class="xc-big">${gallery.length ? gallery.map(media => photo(l, media)).join('') : thumb(l)}</div><div><div class="tags">${tags(l)}</div><h2 style="font-size:clamp(24px,4vw,34px);margin:10px 0">${esc(l.title)}</h2><p>${esc(l.description)}</p>
<dl class="xc-dl"><dt>Offered by</dt><dd>${esc(owner ? (owner.initials || owner.name.slice(0, 2).toUpperCase()) + ' · ' + owner.name + (owner.demo ? ' · Demonstration profile' : '') : 'Legacy listing')}</dd><dt>Category</dt><dd>${esc(cn(l.category))}</dd><dt>Condition</dt><dd>${COND[l.condition]}</dd><dt>Quantity</dt><dd>${+l.quantity || 1}</dd><dt>Area</dt><dd>${esc(l.neighborhood)} (approximate)</dd><dt>Collection</dt><dd>${esc(l.collectionPreferences || 'By arrangement')}${l.availability ? ' · ' + esc(l.availability) : ''}</dd><dt>Published</dt><dd>${fdate(l.createdAt)}</dd><dt>Price</dt><dd>Free</dd></dl>
${l.isDemo ? '<p class="dn-hint">Example listing.</p>' : ''}
<div class="rc-a">${can ? `<button class="btn" data-req="${esc(l.id)}" type="button">Request this item</button>` : ''}<button class="btn sec" data-save="${esc(l.id)}" aria-pressed="${on}" type="button">${on ? 'Saved' : 'Save item'}</button><button class="btn sec" data-report="${esc(l.id)}" type="button">Report listing</button></div>
${l.status !== 'available' ? `<p class="mp-msg">This item is ${STAT[l.status].toLowerCase()}, so it can’t be requested.</p>` : ''}
${legacy ? `<p class="dn-hint">Previous local request: ${esc(legacy.message || "saved")}</p>` : ""}${rq ? `<div class="rc"><b>Your request</b> <span class="tag">Saved on this device</span><p class="rc-s">Status: ${esc(rq.status)}. <a class="lnk" href="#account?view=requests&tab=outgoing">My sent requests</a></p>${rq.message ? `<p>“${esc(rq.message)}”</p>` : ''}</div>` : ''}</div></div>`;
  }

  /* ---------- forms ---------- */
  const radios = (k, o, v) => `<div class="dn-opts">${Object.entries(o).map(([a, b]) => `<label class="dc${v === a ? ' sel' : ''}"><input class="sr" type="radio" name="${k}" value="${a}"${v === a ? ' checked' : ''}><span class="dc-t"><b>${b}</b></span><span class="dc-ck">${ic('check')}</span></label>`).join('')}</div>`;
  const field = (id, label, inner, hint) => `<div class="xf"><label class="dn-l" for="${id}">${label}</label>${inner}${hint ? `<p class="dn-hint">${hint}</p>` : ''}<p class="err" id="e-${id}"></p></div>`;
  const catSel = v => `<select id="f-cat" class="mp-in"><option value="">Choose a category</option>${cats.map(c => `<option value="${c[0]}"${v === c[0] ? ' selected' : ''}>${esc(c[1])}</option>`).join('')}</select>`;
  const hoodSel = v => `<select id="f-hood" class="mp-in"><option value="">Choose an area</option>${HOODS.map(h => `<option${v === h ? ' selected' : ''}>${h}</option>`).join('')}</select>`;
  function viewForm(edit) {
    let v = { title: '', category: '', description: '', condition: '', quantity: 1, neighborhood: '', collectionPreferences: 'Flexible collection', availability: '' };
    if (edit) { const l = local().find(x => x.id === edit && ReAuth.owns(x) && x.status !== 'redistributed'); if (!l) return '<p class="mp-msg">Listing not found.</p>'; v = l; imgs = l.images.slice(); pending = { editId: edit, createdAt: l.createdAt, status: l.status, isDemo: l.isDemo }; }
    else { imgs = []; pending = null; const pf = P.get('prefill') && store.get(K.P, null, P.get('guest') === '1' ? '' : undefined); if (pf && typeof pf === 'object') Object.assign(v, pf); const wanted = localW().find(w => w.id === P.get('wanted')); if (wanted) Object.assign(v, { title: wanted.title, category: wanted.category });
      if (P.get('mo')) pending = { mo: P.get('mo') }; }
    return `<p><a class="lnk" href="#exchange">← Back to listings</a>${P.get('mo') ? ' · <a class="lnk" href="#move-out">Back to my move-out plan</a>' : ''}</p><div class="card xc-form"><h2 style="font-size:28px">${edit ? 'Edit your listing' : 'Give your item a second life.'}</h2><p class="dn-p">Share something you no longer need with someone in your local community.</p>
<form id="lf" novalidate data-form="listing"><div id="esum" class="mp-msg" role="alert" tabindex="-1" hidden></div>
${field('f-title', 'Item title *', `<input id="f-title" class="mp-in" maxlength="80" value="${esc(v.title)}" placeholder="Set of ceramic mugs">`)}
${field('f-cat', 'Category *', catSel(v.category))}
${field('f-desc', 'Description *', `<textarea id="f-desc" class="mp-in" rows="3" maxlength="500" placeholder="Four ceramic mugs in good condition. Available because I am moving out.">${esc(v.description)}</textarea>`, 'Please don’t include phone numbers, emails or your address.')}
<fieldset class="dn-fs"><legend>Condition *</legend>${radios('cond', COND, v.condition)}<p class="dn-hint">Items should be safe, clean and usable. Broken or unsafe items should not be listed for ordinary reuse.</p><p class="err" id="e-cond"></p></fieldset>
${field('f-qty', 'Quantity *', `<input id="f-qty" class="mp-in" type="number" min="1" max="99" value="${+v.quantity || 1}">`)}
${field('f-img', 'Photographs (optional, up to 2)', `<input id="f-img" class="mp-in" type="file" accept="image/jpeg,image/png,image/webp" multiple><div id="prev" class="xc-prev"></div>`, 'JPEG, PNG or WebP, up to 5 MB each. Photos are resized and stored only in this browser.')}
${field('f-hood', 'Approximate neighborhood *', hoodSel(v.neighborhood), 'No exact address needed.')}
${field('f-coll', 'Collection preference', `<select id="f-coll" class="mp-in">${COLL.map(c => `<option${v.collectionPreferences === c ? ' selected' : ''}>${c}</option>`).join('')}</select>`)}
${field('f-av', 'Availability (optional)', `<input id="f-av" class="mp-in" maxlength="100" value="${esc(v.availability)}" placeholder="e.g. weekday evenings">`)}
<p><b>Price:</b> Free</p>
<label class="mp-chk"><input type="checkbox" id="f-ok"> I confirm this item is safe, usable and accurately described. *</label><p class="err" id="e-f-ok"></p>
<div class="dn-nav"><a class="btn sec" href="#exchange">Cancel</a><button class="btn" type="submit">Preview listing</button></div></form></div>`;
  }
  const getv = id => { const e = $(id); return e ? e.value.trim() : ''; };
  function validate() {
    const E = {}, v = { title: getv('f-title'), category: getv('f-cat'), description: getv('f-desc'), condition: (root.querySelector('input[name=cond]:checked') || {}).value || '', quantity: parseInt(getv('f-qty'), 10), neighborhood: getv('f-hood'), collectionPreferences: getv('f-coll'), availability: getv('f-av') };
    if (!v.title) E['f-title'] = 'Enter an item title.';
    if (!v.category) E['f-cat'] = 'Choose a category.';
    if (!v.description) E['f-desc'] = 'Add a short description.';
    if (!v.condition) E['cond'] = 'Choose a condition.';
    if (!(v.quantity >= 1 && v.quantity <= 99)) E['f-qty'] = 'Enter a quantity from 1 to 99.';
    if (!v.neighborhood) E['f-hood'] = 'Choose an approximate area.';
    if (!$('f-ok').checked) E['f-ok'] = 'Please confirm before publishing.';
    root.querySelectorAll('.err').forEach(e => e.textContent = '');
    Object.entries(E).forEach(([k, m]) => { const e = $('e-' + k); if (e) e.textContent = m; });
    const s = $('esum'); s.hidden = !Object.keys(E).length; if (!s.hidden) { s.textContent = 'Please fix the highlighted fields: ' + Object.values(E).join(' '); s.focus(); }
    return Object.keys(E).length ? null : v;
  }
  function renderPrev() { const p = $('prev'); if (p) p.innerHTML = imgs.map((s, i) => `<span><img src="${esc(s)}" alt="Selected photo ${i + 1}"><button type="button" class="btn sec sm2" data-rmimg="${i}">Remove</button></span>`).join(''); }
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), image = new Image();
      image.onload = () => {
        try {
          const scale = Math.min(1, 640 / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        } catch (error) { reject(error); }
        finally { URL.revokeObjectURL(url); }
      };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Invalid image')); };
      image.src = url;
    });
  }
  async function addImages(files) {
    const view = root, form = $('lf');
    if (!form || form.dataset.loadingImages === 'true') return;
    form.dataset.loadingImages = 'true';
    const input = $('f-img'), feedback = $('e-f-img');
    input.disabled = true;
    try {
      for (const file of files) {
        if (imgs.length >= 2 || view !== root || !form.isConnected) break;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
          feedback.textContent = 'Only JPEG, PNG or WebP images up to 5 MB are accepted.';
          continue;
        }
        try {
          const image = await shrink(file);
          if (view !== root || !form.isConnected) return;
          imgs.push(image);
          feedback.textContent = '';
        } catch { feedback.textContent = 'That image could not be read.'; }
      }
      if (view === root && form.isConnected) renderPrev();
    } finally {
      input.disabled = false;
      form.dataset.loadingImages = 'false';
    }
  }
  function viewWantedForm() {
    return `<p><a class="lnk" href="#exchange?tab=wanted">← Back to wanted items</a></p><div class="card xc-form"><h2 style="font-size:28px">Request an item</h2><p class="dn-p">Describe what you need. Your request is saved on this device; nobody is notified.</p><form novalidate data-form="wanted"><div id="esum" class="mp-msg" role="alert" tabindex="-1" hidden></div>
${field('f-title', 'Requested item *', '<input id="f-title" class="mp-in" maxlength="80" placeholder="Desk lamp">')}${field('f-cat', 'Category *', catSel(''))}${field('f-desc', 'Description *', '<textarea id="f-desc" class="mp-in" rows="3" maxlength="500"></textarea>')}${field('f-hood', 'Approximate neighborhood *', hoodSel(''))}
${field('f-urg', 'Urgency (optional)', '<select id="f-urg" class="mp-in"><option value="">Not specified</option><option>Not urgent</option><option>Soon</option><option>Urgent</option></select>')}${field('f-qty', 'Quantity *', '<input id="f-qty" class="mp-in" type="number" min="1" max="99" value="1">')}
<div class="dn-nav"><a class="btn sec" href="#exchange?tab=wanted">Cancel</a><button class="btn" type="submit">Publish request</button></div></form></div>`;
  }

  /* ---------- dialogs ---------- */
  function dlg(inner) { const d = $('dlg'); d.innerHTML = `<div class="xc-dc">${inner}</div>`; if (!d.open) d.showModal(); const f = d.querySelector('[autofocus],textarea,input,button'); f && f.focus(); }
  const close = () => { const d = $('dlg'); d && d.open && d.close(); };

  function show() {
    const ex = $('ex');
    if (!ReAuth.current() && ['create','wanted','mine','edit'].some(key => P.get('action') === key || P.get('tab') === key || (key === 'edit' && P.has('edit')))) {
      ex.innerHTML = '<p class="mp-msg">Choose a local profile to publish or manage listings.</p><a class="btn" href="' + esc(ReAuth.signInLink(location.hash + (P.get('prefill') ? '&guest=1' : ''), 'publish')) + '">Sign in</a>';
      return;
    }
    if (P.get('action') === 'create') ex.innerHTML = viewForm(''); else if (P.get('edit')) ex.innerHTML = viewForm(P.get('edit'));
    else if (P.get('action') === 'wanted') ex.innerHTML = viewWantedForm();
    else if (P.get('item')) ex.innerHTML = viewItem(P.get('item'));
    else { const t = P.get('tab'); ex.innerHTML = t === 'wanted' ? viewWanted() : t === 'saved' ? viewSaved() : t === 'mine' ? viewMine() : viewList(); if (!t || t === 'available') grid(); }
    renderPrev();
  }
  function toggleSave(id) {
    if (!ReAuth.current() && !saved().includes(id)) { location.hash = ReAuth.signInLink('#exchange?item=' + encodeURIComponent(id), 'save'); return; }
    let s = saved(); const on = s.includes(id); s = on ? s.filter(x => x !== id) : s.concat(id); if (!store.set(K.S, s)) return live("Could not save your changes on this device.");
    live(on ? 'Removed from saved items' : 'Saved item');
    const t = P.get('tab'); if (t === 'saved' || P.get('item')) show(); else root.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', !on); b.innerHTML = heart(!on); });
  }

  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.save) return toggleSave(d.save);
    if (d.c != null) { F.cat = d.c; root.querySelector('[data-f=cat]').value = F.cat; root.querySelectorAll('#chips .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.c === F.cat)); return grid(); }
    if (d.act === 'clearq') { F.q = ''; $('q').value = ''; return grid(); }
    if (d.act === 'clearf') { F = { q: '', cat: '', cond: '', stat: 'available', hood: '', sort: 'new' }; return show(); }
    if (d.close != null) return close();
    if (d.rmimg) { imgs.splice(+d.rmimg, 1); return renderPrev(); }
    if (d.req) {
      const l = find(d.req);
      if (!l || ReAuth.owns(l) || l.status !== 'available') return;
      if (!ReAuth.current()) { location.hash = ReAuth.signInLink('#exchange?item=' + encodeURIComponent(l.id) + '&request=1', 'request'); return; }
      return dlg(`<h2 id="dt">Request this item</h2><p><b>${esc(l.title)}</b> · ${+l.quantity || 1} items</p><form data-form="request" data-id="${esc(l.id)}"><label class="dn-l" for="rm">Collection message (optional)</label><textarea id="rm" class="mp-in" rows="3" maxlength="300"></textarea><label class="dn-l" for="rc">Collection preference</label><select id="rc" class="mp-in">${COLL.map(c => '<option>' + c + '</option>').join('')}</select><p class="dn-hint">The request covers the whole listing and is visible to the owner profile in this browser.</p><p id="request-error" class="err" role="alert"></p><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button type="submit" class="btn">Send local request</button></div></form>`);
    }
    if (d.report) return dlg(`<h2 id="dt">Report listing</h2><form data-form="report"><label class="dn-l" for="rr">What is wrong with this listing?</label><textarea id="rr" class="mp-in" rows="3" maxlength="300"></textarea><p class="dn-hint">Saved on this device only. No moderation team is notified.</p><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">Save report</button></div></form>`);
    if (d.have) { const w = WDEMO.find(x => x.id === d.have); if (!w) return; const done = arr(K.R).some(r => r.wantedId === w.id); return dlg(`<h2 id="dt">I have this item</h2><p><b>${esc(w.title)}</b></p><p>No message will be sent to anyone.</p>${done ? '<p class="mp-msg">Response already saved.</p>' : ''}<div class="rc-a"><button class="btn" data-mklist="${esc(w.id)}" type="button">Create a matching listing</button><button class="btn sec" data-sim="${esc(w.id)}" type="button"${done ? ' disabled' : ''}>Save a response</button><button class="btn sec" data-close type="button">Close</button></div>`); }
    if (d.mklist) { const w = WDEMO.find(x => x.id === d.mklist); if (!w) return; store.set(K.P, { title: w.title.replace(/^Looking for (a |an )?/i, ''), category: w.category, quantity: w.quantity, neighborhood: '', description: '' }); location.hash = '#exchange?action=create&prefill=1'; return; }
    if (d.sim) { store.set(K.R, arr(K.R).concat({ id: 'q' + Date.now(), wantedId: d.sim, createdAt: Date.now() })); dlg('<h2 id="dt">Response saved</h2><p>This is only stored locally. Nobody has been notified.</p><button class="btn" data-close type="button">Close</button>'); return; }
    if (d.delw) { const result = ReAuth.saveWanted({ id: d.delw }, true); return result === true ? show() : live(result); }
    if (d.st) { const result = ReAuth.manageListing(d.id, d.st); return result === true ? show() : live(result); }
    if (d.del || d.redis) {
      const l = find(d.del || d.redis);
      if (!ReAuth.owns(l)) return;
      const deleting = Boolean(d.del);
      const title = deleting ? 'Delete listing' : 'Confirm redistribution';
      const message = deleting ? 'This withdraws the listing and cancels open requests.' : 'Confirm only after all items in the listing have been handed over. If a request reserved this item, complete it in My Requests.';
      return dlg(`<h2 id="dt">${title}</h2><p>${esc(l.title)} · ${message}</p><p id="manage-error" class="err" role="alert"></p><div class="rc-a"><button class="btn ${deleting ? 'sec danger' : ''}" data-manage="${deleting ? 'delete' : 'complete'}" data-id="${esc(l.id)}" type="button">${title}</button><button class="btn sec" data-close type="button">Cancel</button></div>`);
    }
    if (d.manage) {
      const result = ReAuth.manageListing(d.id, d.manage);
      if (result !== true) { $('manage-error').textContent = result; return; }
      close(); return show();
    }
    if (d.delr) { store.set(K.D, arr(K.D).filter(r => r.id !== d.delr)); return show(); }
  }
  function onSubmit(e) {
    const f = e.target.closest('form'); if (!f) return; e.preventDefault(); const t = f.dataset.form;
    if (t === 'listing') {
      if (f.dataset.loadingImages === 'true') { $('e-f-img').textContent = 'Wait for your photos to finish preparing.'; return; }
      const v = validate(); if (!v) return;
      pending = Object.assign({}, pending || {}, { v }); if (!pending.mo && P.get('mo')) pending.mo = P.get('mo');
      dlg(`<h2 id="dt">Preview</h2><div class="xc-pv">${card({ id: 'preview', title: v.title, category: v.category, condition: v.condition, neighborhood: v.neighborhood, status: 'available', createdAt: Date.now(), images: imgs, isDemo: false }).replace(/href="[^"]*"/g, '').replace(/<button[^>]*xc-save[\s\S]*?<\/button>/, '')}</div><p>${esc(v.description)}</p><p class="dn-hint">Stored on this device only.</p><p id="perr" class="err" role="alert"></p><div class="dn-nav"><button class="btn sec" data-close type="button">Keep editing</button><button class="btn" data-pub type="button">Publish item</button></div>`);
      $('dlg').querySelector('[data-pub]').onclick = publish;
    } else if (t === 'wanted') {
      const v = { title: getv('f-title'), category: getv('f-cat'), description: getv('f-desc'), neighborhood: getv('f-hood'), urgency: getv('f-urg'), quantity: parseInt(getv('f-qty'), 10) }, s = $('esum');
      if (!v.title || !v.category || !v.description || !v.neighborhood || !(v.quantity >= 1)) { s.hidden = false; s.textContent = 'Please complete the title, category, description, area and a valid quantity.'; return s.focus(); }
      const result = ReAuth.saveWanted({ id: 'w-' + Date.now().toString(36) + Math.random().toString(36).slice(2), ...v, createdAt: Date.now() });
      if (result !== true) { s.hidden = false; return void (s.textContent = result); }
      location.hash = '#exchange?tab=mine';
    } else if (t === 'request') {
      const result = ReAuth.requestItem(f.dataset.id, $('rm').value, $('rc').value);
      if (result !== true) { $('request-error').textContent = result; return; }
      close(); show(); live('Request sent to the owner profile in this browser.');
    } else if (t === 'report') dlg('<h2 id="dt">Report noted</h2><p>Contact the project directly if you need your report reviewed.</p><button class="btn" data-close type="button">Close</button>');
  }
  function publish() {
    if (!pending?.v) return;
    const v = pending.v, now = Date.now(), id = pending.editId || 'l' + now.toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = { id, title: v.title, category: v.category, description: v.description, condition: v.condition, quantity: v.quantity, neighborhood: v.neighborhood, images: imgs, collectionPreferences: v.collectionPreferences, availability: v.availability, status: pending.status || 'available', createdAt: pending.createdAt || now, updatedAt: now, isDemo: Boolean(pending.isDemo), isLocalListing: true };
    const result = ReAuth.saveListing({ ...rec, ...(pending.mo && ReMoveOut.getItem(pending.mo) ? { plannerItemId: pending.mo } : {}) }, pending.editId);
    if (result !== true) { $('perr').textContent = result; return; }
    if (P.has('prefill')) store.del(K.P, P.get('guest') === '1' ? '' : undefined);
    if (pending.mo && window.ReMoveOut && !pending.editId) ReMoveOut.linkListing(pending.mo, id);
    pending = null;
    location.hash = '#exchange?item=' + encodeURIComponent(id) + '&published=1';
  }
  function onInput(e) {
    const t = e.target;
    if (t.dataset.f) {
      if (F[t.dataset.f] === t.value) return;
      F[t.dataset.f] = t.value;
      if (t.dataset.f === 'cat') root.querySelectorAll('#chips .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.c === F.cat));
      return grid();
    }
    if (t.dataset.rec) return void store.set(K.D, arr(K.D).map(r => r.id === t.dataset.rec ? { ...r, count: Math.max(1, Math.min(999, parseInt(t.value, 10) || 1)) } : r));
    if (t.id === 'f-img' && t.files) { addImages([...t.files]); t.value = ''; }
    if (t.type === 'radio') root.querySelectorAll(`input[name=${t.name}]`).forEach(i => i.closest('.dc').classList.toggle('sel', i.checked));
  }

  // Works without init(): categories are passed in by the Home Page (shared, never cleared by destroy()).
  function homeCards(c) {
    if (Array.isArray(c) && c.length) cats = c;
    const L = local().filter(l => l.status === 'available').sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
    return L.map(l => `<a class="card" href="#exchange?item=${encodeURIComponent(l.id)}" style="padding:16px;display:block"><div class="thumb">${thumb(l)}</div><h3 style="font-size:19px">${esc(l.title)}</h3><div class="tags"><span class="tag">${esc(cn(l.category))}</span><span class="tag">${COND[l.condition]}</span><span class="tag free">Free</span>${l.isDemo ? '<span class="tag">Example</span>' : ''}</div><p style="font-size:13px;color:var(--muted);margin-top:10px">${esc(l.neighborhood)} (approx.)</p></a>`).join('');
  }
  function init(container, CATS, params, options) {
    returnTo = options?.returnTo || '#exchange';
    cats = CATS; P = params || new URLSearchParams(); root = container.querySelector('.xc-page');
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); root.addEventListener('input', onInput); root.addEventListener('change', onInput);
    show();
    if (P.get('request') === '1' && ReAuth.current()) root.querySelector('[data-req]')?.click();
  }
  function destroy() { const d = root && root.querySelector('#dlg'); if (d && d.open) d.close(); root = null; imgs = []; pending = null; } // listeners are removed with the DOM
  window.ReExchange = { html, init, destroy, homeCards, photo };
})();
