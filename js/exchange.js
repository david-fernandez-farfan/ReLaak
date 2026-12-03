/* ReLaak Phase 04 — Community Exchange (saved on this device). Exposes window.ReExchange {html, init, destroy, homeCards}. */
(function () {
  // Storage keys. Redistribution records reuse the Donation Finder's key so there is one impact-record store.
  const K = { L: 'relaak_exchange_listings', W: 'relaak_exchange_wanted', S: 'relaak_exchange_saved', R: 'relaak_exchange_requests', D: 'relaak.donations', P: 'relaak.prefill' };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { } }
  };
  const arr = k => { const v = store.get(k, []); return Array.isArray(v) ? v : []; };
  const HOODS = ['Laak', 'Spoorwijk', 'Transvaalkwartier', 'Moerwijk', 'Centrum', 'Escamp', 'Segbroek', 'Scheveningen', 'Other area in The Hague', 'Other nearby area'];
  const COND = { 'like-new': 'Like new', good: 'Good', fair: 'Fair' };
  const STAT = { available: 'Available', reserved: 'Reserved', redistributed: 'Redistributed' };
  const COLL = ['Flexible collection', 'Weekdays', 'Weekends', 'By arrangement'];
  const DAY = 864e5, NOW = Date.now();
  // Fictional demonstration data: kept in code, never mixed into the user's stored listings.
  const DEMO = [['d1', 'Ceramic mug set', 'kitchenware', 'Four ceramic mugs, clean and in good condition.', 'good', 4, 'Laak', 'available', 1], ['d2', 'Desk lamp', 'home-decor', 'Simple desk lamp that works well. Bulb included.', 'good', 1, 'Spoorwijk', 'available', 2], ['d3', 'Study books', 'books', 'A small pile of first-year study books.', 'fair', 6, 'Transvaalkwartier', 'available', 3], ['d4', 'Cooking utensils', 'kitchenware', 'Spatulas, a ladle and a whisk.', 'good', 5, 'Laak', 'available', 4], ['d5', 'Small bedside table', 'furniture', 'Light wooden bedside table with one drawer.', 'good', 1, 'Moerwijk', 'reserved', 5], ['d6', 'USB charging cables', 'electronics', 'Three USB cables, all tested.', 'like-new', 3, 'Laak', 'available', 6], ['d7', 'Bedding set', 'textiles', 'Single duvet cover and pillowcase, washed.', 'good', 1, 'Spoorwijk', 'available', 7], ['d8', 'Plates and bowls', 'kitchenware', 'Six plates and four bowls.', 'fair', 10, 'Other nearby area', 'redistributed', 8], ['d9', 'Small bookshelf', 'furniture', 'Three-shelf bookshelf, easy to carry.', 'good', 1, 'Transvaalkwartier', 'available', 9], ['d10', 'Picture frames', 'home-decor', 'Assorted frames, A5 to A4.', 'like-new', 5, 'Laak', 'available', 10]]
    .map(d => ({ id: d[0], title: d[1], category: d[2], description: d[3], condition: d[4], quantity: d[5], neighborhood: d[6], status: d[7], createdAt: NOW - d[8] * DAY, images: [], collectionPreferences: 'Flexible collection', availability: '', isDemo: true, isLocalListing: false }));
  const WDEMO = [['w1', 'Looking for a desk lamp', 'home-decor', 'Moving into a room without lighting.', 'Laak', 'Soon', 1], ['w2', 'Looking for kitchen utensils', 'kitchenware', 'Need basics for a first shared kitchen.', 'Spoorwijk', '', 1], ['w3', 'Looking for textbooks', 'books', 'Any first-year computer science books.', 'Transvaalkwartier', '', 3]]
    .map(w => ({ id: w[0], title: w[1], category: w[2], description: w[3], neighborhood: w[4], urgency: w[5], quantity: w[6], createdAt: NOW - 2 * DAY, isDemo: true }));

  let F = { q: '', cat: '', cond: '', stat: 'available', hood: '', sort: 'new' }; // filters survive route changes
  let root, cats = [], P, gone, imgs = [], pending = null;
  const esc = s => ReData.esc(s), $ = id => root.querySelector('#' + id);
  const cat = id => (Array.isArray(cats) ? cats : []).find(c => Array.isArray(c) && c[0] === id);
  const cn = id => (cat(id) || [, 'Other Items'])[1];
  const okL = l => l && typeof l.id === 'string' && typeof l.title === 'string' && cat(l.category) && COND[l.condition] && STAT[l.status];
  const local = () => arr(K.L).filter(okL).map(l => ({ ...l, images: (Array.isArray(l.images) ? l.images : []).filter(i => typeof i === 'string' && i.startsWith('data:image/')), isDemo: false, isLocalListing: true }));
  const localW = () => arr(K.W).filter(w => w && typeof w.id === 'string' && typeof w.title === 'string' && cat(w.category));
  const all = () => local().concat(DEMO);
  const find = id => all().find(l => l.id === id);
  const saved = () => arr(K.S).filter(x => typeof x === 'string');
  const fdate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const heart = on => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="${on ? 'fill:currentColor' : ''}"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0016.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.700-2-4.500-2A5.500 5.500 0 002 8.500c0 2.300 1.500 4.050 3 5.500l7 7z"/></svg>`;
  const thumb = l => l.images && l.images[0] ? `<img src="${esc(l.images[0])}" alt="Photo of ${esc(l.title)}" loading="lazy">` : `<span class="xc-ph" role="img" aria-label="${esc(cn(l.category))} illustration">${ic((cat(l.category) || [, , 'pkg'])[2], 'width:44px;height:44px;stroke-width:1.5')}</span>`;
  const tags = l => `<span class="tag free">Free</span><span class="tag">${STAT[l.status]}</span>${l.isDemo ? '<span class="tag">Example</span>' : ''}`;
  const live = t => { const e = $('live'); if (e) e.textContent = t; };

  function card(l) {
    const on = saved().includes(l.id);
    return `<article class="xc"><a class="xc-img" href="#exchange?item=${encodeURIComponent(l.id)}" tabindex="-1" aria-hidden="true">${thumb(l)}</a><button class="xc-save" data-save="${esc(l.id)}" aria-pressed="${on}" aria-label="Save item: ${esc(l.title)}" type="button">${heart(on)}</button>
<div class="xc-b"><h3><a href="#exchange?item=${encodeURIComponent(l.id)}">${esc(l.title)}</a></h3><p class="xc-m">${esc(cn(l.category))} · ${COND[l.condition]}</p><div class="tags">${tags(l)}</div><p class="xc-m">${esc(l.neighborhood)} (approx.) · ${fdate(l.createdAt)}</p></div></article>`;
  }
  const tabs = cur => `<nav class="xc-tabs" aria-label="Marketplace">${[['available', 'Available items'], ['wanted', 'Wanted items'], ['saved', `Saved items (${saved().length})`], ['mine', 'My listings']].map(t => `<a href="#exchange${t[0] === 'available' ? '' : '?tab=' + t[0]}" ${t[0] === cur ? 'aria-current="page"' : ''}>${t[1]}</a>`).join('')}</nav>`;

  function html() {
    return `<div class="wrap xc-page"><div class="head" style="margin:32px 0 16px;max-width:760px"><span class="pill">${ic('pin', 'width:16px;height:16px')}The Hague and surrounding areas</span><h1 style="font-size:clamp(30px,5vw,46px);font-weight:800;margin-top:14px">Good things deserve a second home.</h1><p style="color:var(--muted);margin-top:10px">Give away items you no longer need, or discover something useful from your local community. Always free, always local.</p>
<div class="cta"><a class="btn" href="#exchange?action=create">Give an item ${ic('arrow')}</a><a class="btn sec" href="#exchange">Browse items</a></div></div>
<p class="demo">Your listings are saved on this device. Example listings are marked as examples.</p>
<div id="ex"></div><p id="live" class="sr" role="status" aria-live="polite"></p>
<section class="dn-sec"><h2 class="t" style="font-size:28px">How it works</h2><div class="grid g3" style="margin-top:16px">${[['pkg', 'Post an item', 'Share something useful that you no longer need.'], ['users', 'Connect', 'Find someone in your local community who could use it.'], ['rep', 'Pass it on', 'Arrange a collection and give your item a second life.']].map((s, i) => `<div class="card"><div class="ic">${ic(s[0])}</div><h3 style="font-size:18px">${i + 1}. ${s[1]}</h3><p style="color:var(--muted)">${s[2]}</p></div>`).join('')}</div></section>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Community guidelines</h2><ul class="xc-gl"><li>All items must be free.</li><li>Items should be safe, clean and usable.</li><li>Describe item condition accurately.</li><li>Respect other users.</li><li>Avoid publishing personal contact information publicly.</li><li>Arrange collections in appropriate safe locations.</li><li>Do not publish hazardous, illegal or restricted items.</li><li>Do not share exact private addresses publicly.</li></ul><p class="dn-hint">ReLaak does not verify participants and makes no guarantees about identity or collection safety.</p></section>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Frequently asked questions</h2><div style="margin-top:16px">${[['Is everything free?', 'Yes. Community Exchange is designed exclusively for free redistribution.'], ['Can I publish more than one item?', 'Yes. Create several listings, or use the quantity field for identical items.'], ['Can I request an item I need?', 'Yes. Use the Wanted items tab to describe what you are looking for.'], ['Where do collections take place?', 'In a future operational platform, participants would agree a safe collection arrangement. ReLaak does not arrange collections.'], ['Are listings visible to other users?', 'No. Listings are saved in this browser on this device only.'], ['What happens when an item is redistributed?', 'You can voluntarily record a completed redistribution. It is stored locally and is self-reported.'], ['Is ReLaak responsible for the items?', 'No. ReLaak does not handle, inspect or guarantee items or exchanges.']].map(q => `<details class="faq"><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('')}</div></section>
<dialog id="dlg" class="xc-dlg" aria-labelledby="dt"></dialog></div>`;
  }

  /* ---------- views ---------- */
  function viewList() {
    const opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${l}</option>`).join('');
    return `${tabs('available')}<div class="xc-ctl"><div class="xc-s"><label class="sr" for="q">Search items</label><input id="q" class="mp-in" type="search" data-f="q" placeholder="Search for mugs, lamps, books..." value="${esc(F.q)}"><button class="btn sec sm2" data-act="clearq" type="button">Clear search</button></div>
<div class="mp-chips" id="chips">${[['', 'All items']].concat(cats.map(c => [c[0], c[1]])).map(([v, l]) => `<button type="button" class="chip" data-c="${v}" aria-pressed="${F.cat === v}">${esc(l)}</button>`).join('')}</div>
<div class="xc-sel"><label>Condition<select class="mp-in" data-f="cond"><option value="">Any condition</option>${opt(COND, F.cond)}</select></label><label>Availability<select class="mp-in" data-f="stat">${opt(STAT, F.stat)}</select></label>
<label>Neighborhood<select class="mp-in" data-f="hood"><option value="">All areas</option>${HOODS.map(h => `<option${F.hood === h ? ' selected' : ''}>${h}</option>`).join('')}</select></label>
<label>Sort<select class="mp-in" data-f="sort"><option value="new"${F.sort === 'new' ? ' selected' : ''}>Newest first</option><option value="old"${F.sort === 'old' ? ' selected' : ''}>Oldest first</option><option value="alpha"${F.sort === 'alpha' ? ' selected' : ''}>Alphabetical</option></select></label></div>
<p class="dn-hint">Area labels are approximate and are not official administrative boundaries.</p><p id="xcount" class="mp-count" aria-live="polite"></p></div><div id="xgrid" class="xc-grid"></div>
<p style="margin-top:20px"><button class="lnk" data-act="resetdemo" type="button">Reset saved items and requests</button> <span class="dn-hint">(example items stay available)</span></p>`;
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
    const mine = !w.isDemo;
    return `<article class="card xw"><span class="tag">${w.isDemo ? 'Example · ' : ''}Wanted</span><h3 style="font-size:18px;margin:8px 0">${esc(w.title)}</h3><p class="xc-m">${esc(cn(w.category))} · Qty ${w.quantity} · ${esc(w.neighborhood)} (approx.)${w.urgency ? ' · ' + esc(w.urgency) : ''}</p><p style="font-size:15px">${esc(w.description)}</p>
${mine ? `<button class="btn sec sm2" data-delw="${esc(w.id)}" type="button">Delete</button>` : `<button class="btn sm2" data-have="${esc(w.id)}" type="button">I have this item</button>`}</article>`;
  }
  const viewWanted = () => `${tabs('wanted')}<div class="cta" style="margin-top:0"><a class="btn" href="#exchange?action=wanted">Request an item</a></div><div class="xc-grid">${localW().concat(WDEMO).map(wantedCard).join('')}</div>`;
  function viewSaved() {
    const ids = saved();
    return `${tabs('saved')}${ids.length ? `<div class="xc-grid">${ids.map(id => { const l = find(id); return l ? card(l) : `<article class="card"><p><b>This listing is no longer available.</b></p><button class="btn sec sm2" data-save="${esc(id)}" type="button">Remove from saved</button></article>`; }).join('')}</div>` : '<p class="mp-msg">No saved items yet. Use the heart on any listing.</p>'}`;
  }
  function viewMine() {
    const L = local(), W = localW(), R = arr(K.D).filter(r => r && r.listingId);
    const act = l => `<a class="btn sec sm2" href="#exchange?item=${encodeURIComponent(l.id)}">View</a>${l.status !== 'redistributed' ? `<a class="btn sec sm2" href="#exchange?edit=${encodeURIComponent(l.id)}">Edit</a>` : ''}${l.status === 'available' ? `<button class="btn sec sm2" data-st="reserved" data-id="${esc(l.id)}" type="button">Mark as reserved</button>` : ''}${l.status === 'reserved' ? `<button class="btn sec sm2" data-st="available" data-id="${esc(l.id)}" type="button">Mark as available</button>` : ''}${l.status !== 'redistributed' ? `<button class="btn sm2" data-redis="${esc(l.id)}" type="button">Mark as redistributed</button>` : ''}<button class="btn sec sm2" data-del="${esc(l.id)}" type="button">Delete</button>`;
    return `${tabs('mine')}<h2 class="dn-h3">My listings</h2>${L.length ? L.map(l => `<div class="rc"><h4>${esc(l.title)}</h4><p class="rc-s">${STAT[l.status]} · ${esc(cn(l.category))} · ${fdate(l.createdAt)}</p><div class="rc-a">${act(l)}</div></div>`).join('') : '<p class="mp-msg">You haven’t published any items yet. <a href="#exchange?action=create">Give an item</a></p>'}
<h2 class="dn-h3">My wanted requests</h2>${W.length ? W.map(wantedCard).join('') : '<p class="mp-msg">No wanted requests.</p>'}
<h2 class="dn-h3">Local redistribution records</h2><p class="dn-hint">Self-reported and stored on this device only. Not independently verified.</p>${R.length ? `<ul class="mp-list">${R.map(r => `<li class="rec"><span>${esc(cn(r.cat))} · ${esc(r.date)}</span><input class="mp-in" style="width:80px" type="number" min="1" max="999" value="${+r.count || 1}" data-rec="${esc(r.id)}" aria-label="Items transferred"><button class="btn sec sm2" data-delr="${esc(r.id)}" type="button">Delete record</button></li>`).join('')}</ul>` : '<p class="dn-hint">No records yet.</p>'}`;
  }
  function viewItem(id) {
    const l = find(id);
    if (!l) return `<p class="mp-msg">This listing could not be found.</p><a class="btn" href="#exchange">Back to listings</a>`;
    const rq = arr(K.R).find(r => r.listingId === l.id), on = saved().includes(l.id), can = l.status === 'available' && !rq;
    return `<p><a class="lnk" href="#exchange">← Back to listings</a></p>${P.get('published') ? '<p class="mp-msg" role="status">Your item is published locally on this device. It is not visible to other people.</p>' : ''}
<div class="xc-det"><div class="xc-big">${thumb(l)}${(l.images || []).slice(1).map(i => `<img src="${esc(i)}" alt="Another photo of ${esc(l.title)}">`).join('')}</div><div><div class="tags">${tags(l)}</div><h2 style="font-size:clamp(24px,4vw,34px);margin:10px 0">${esc(l.title)}</h2><p>${esc(l.description)}</p>
<dl class="xc-dl"><dt>Category</dt><dd>${esc(cn(l.category))}</dd><dt>Condition</dt><dd>${COND[l.condition]}</dd><dt>Quantity</dt><dd>${+l.quantity || 1}</dd><dt>Area</dt><dd>${esc(l.neighborhood)} (approximate)</dd><dt>Collection</dt><dd>${esc(l.collectionPreferences || 'By arrangement')}${l.availability ? ' · ' + esc(l.availability) : ''}</dd><dt>Published</dt><dd>${fdate(l.createdAt)}</dd><dt>Price</dt><dd>Free</dd></dl>
${l.isDemo ? '<p class="dn-hint">Example listing.</p>' : ''}
<div class="rc-a"><button class="btn" data-req="${esc(l.id)}" type="button"${can ? '' : ' disabled'}>${rq ? 'Request saved' : 'Request this item'}</button><button class="btn sec" data-save="${esc(l.id)}" aria-pressed="${on}" type="button">${on ? 'Saved' : 'Save item'}</button><button class="btn sec" data-report="${esc(l.id)}" type="button">Report listing</button></div>
${l.status !== 'available' ? `<p class="mp-msg">This item is ${STAT[l.status].toLowerCase()}, so it can’t be requested.</p>` : ''}
${rq ? `<div class="rc"><b>Your request</b> <span class="tag">Saved on this device</span><p class="rc-s">Status: saved. Quantity ${+rq.qty}. No message has been sent, so no reply will arrive.</p>${rq.message ? `<p>“${esc(rq.message)}”</p>` : ''}</div>` : ''}</div></div>`;
  }

  /* ---------- forms ---------- */
  const radios = (k, o, v) => `<div class="dn-opts">${Object.entries(o).map(([a, b]) => `<label class="dc${v === a ? ' sel' : ''}"><input class="sr" type="radio" name="${k}" value="${a}"${v === a ? ' checked' : ''}><span class="dc-t"><b>${b}</b></span><span class="dc-ck">${ic('check')}</span></label>`).join('')}</div>`;
  const field = (id, label, inner, hint) => `<div class="xf"><label class="dn-l" for="${id}">${label}</label>${inner}${hint ? `<p class="dn-hint">${hint}</p>` : ''}<p class="err" id="e-${id}"></p></div>`;
  const catSel = v => `<select id="f-cat" class="mp-in"><option value="">Choose a category</option>${cats.map(c => `<option value="${c[0]}"${v === c[0] ? ' selected' : ''}>${esc(c[1])}</option>`).join('')}</select>`;
  const hoodSel = v => `<select id="f-hood" class="mp-in"><option value="">Choose an area</option>${HOODS.map(h => `<option${v === h ? ' selected' : ''}>${h}</option>`).join('')}</select>`;
  function viewForm(edit) {
    let v = { title: '', category: '', description: '', condition: '', quantity: 1, neighborhood: '', collectionPreferences: 'Flexible collection', availability: '' };
    if (edit) { const l = local().find(x => x.id === edit); if (!l) return '<p class="mp-msg">Listing not found.</p>'; v = l; imgs = l.images.slice(); pending = { editId: edit, createdAt: l.createdAt, status: l.status }; }
    else { imgs = []; pending = null; const pf = P.get('prefill') && store.get(K.P, null); if (pf && typeof pf === 'object') { Object.assign(v, pf); store.del(K.P); } if (P.get('mo')) pending = { mo: P.get('mo') }; }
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
  const shrink = f => new Promise((res, rej) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const s = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .72)); }; im.onerror = () => { URL.revokeObjectURL(u); rej(); }; im.src = u; });
  async function addImages(files) {
    for (const f of files) {
      if (imgs.length >= 2) break;
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 5 * 1024 * 1024) { $('e-f-img').textContent = 'Only JPEG, PNG or WebP images up to 5 MB are accepted.'; continue; }
      try { if (gone) return; imgs.push(await shrink(f)); $('e-f-img').textContent = ''; } catch { $('e-f-img').textContent = 'That image could not be read.'; }
    }
    if (!gone) renderPrev();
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
  const today = () => new Date().toISOString().slice(0, 10);

  function show() {
    const ex = $('ex');
    if (P.get('action') === 'create') ex.innerHTML = viewForm(''); else if (P.get('edit')) ex.innerHTML = viewForm(P.get('edit'));
    else if (P.get('action') === 'wanted') ex.innerHTML = viewWantedForm();
    else if (P.get('item')) ex.innerHTML = viewItem(P.get('item'));
    else { const t = P.get('tab'); ex.innerHTML = t === 'wanted' ? viewWanted() : t === 'saved' ? viewSaved() : t === 'mine' ? viewMine() : viewList(); if (!t) grid(); }
    renderPrev();
  }
  function toggleSave(id) {
    let s = saved(); const on = s.includes(id); s = on ? s.filter(x => x !== id) : s.concat(id); store.set(K.S, s);
    live(on ? 'Removed from saved items' : 'Saved item');
    const t = P.get('tab'); if (t === 'saved' || P.get('item')) show(); else root.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', !on); b.innerHTML = heart(!on); });
  }

  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.save) return toggleSave(d.save);
    if (d.c != null) { F.cat = d.c; root.querySelectorAll('#chips .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.c === F.cat)); return grid(); }
    if (d.act === 'clearq') { F.q = ''; $('q').value = ''; return grid(); }
    if (d.act === 'clearf') { F = { q: '', cat: '', cond: '', stat: 'available', hood: '', sort: 'new' }; return show(); }
    if (d.act === 'resetdemo') { store.set(K.S, saved().filter(i => !DEMO.some(x => x.id === i))); store.set(K.R, arr(K.R).filter(r => !String(r.listingId).startsWith('d') && !String(r.wantedId || '').startsWith('w'))); return live('Saved items and requests reset'); }
    if (d.close != null) return close();
    if (d.rmimg) { imgs.splice(+d.rmimg, 1); return renderPrev(); }
    if (d.req) { const l = find(d.req); return dlg(`<h2 id="dt">Request this item</h2><p><b>${esc(l.title)}</b></p><form data-form="request" data-id="${esc(l.id)}"><label class="dn-l" for="rq">Quantity requested (max ${+l.quantity})</label><input id="rq" class="mp-in" type="number" min="1" max="${+l.quantity}" value="1"><label class="dn-l" for="rm">Message (optional)</label><textarea id="rm" class="mp-in" rows="3" maxlength="300">Hi! I am interested in this item. Is it still available?</textarea><label class="dn-l" for="rc">Collection preference</label><select id="rc" class="mp-in">${COLL.map(c => `<option>${c}</option>`).join('')}</select><p class="dn-hint">Your request is saved on this device. No message is sent.</p><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">Save request</button></div></form>`); }
    if (d.report) return dlg(`<h2 id="dt">Report listing</h2><form data-form="report"><label class="dn-l" for="rr">What is wrong with this listing?</label><textarea id="rr" class="mp-in" rows="3" maxlength="300"></textarea><p class="dn-hint">Saved on this device only. No moderation team is notified.</p><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">Save report</button></div></form>`);
    if (d.have) { const w = WDEMO.find(x => x.id === d.have), done = arr(K.R).some(r => r.wantedId === w.id); return dlg(`<h2 id="dt">I have this item</h2><p><b>${esc(w.title)}</b></p><p>No message will be sent to anyone.</p>${done ? '<p class="mp-msg">Response already saved.</p>' : ''}<div class="rc-a"><button class="btn" data-mklist="${esc(w.id)}" type="button">Create a matching listing</button><button class="btn sec" data-sim="${esc(w.id)}" type="button"${done ? ' disabled' : ''}>Save a response</button><button class="btn sec" data-close type="button">Close</button></div>`); }
    if (d.mklist) { const w = WDEMO.find(x => x.id === d.mklist); store.set(K.P, { title: w.title.replace(/^Looking for (a |an )?/i, ''), category: w.category, quantity: w.quantity, neighborhood: '', description: '' }); location.hash = '#exchange?action=create&prefill=1'; return; }
    if (d.sim) { store.set(K.R, arr(K.R).concat({ id: 'q' + Date.now(), wantedId: d.sim, createdAt: Date.now() })); dlg('<h2 id="dt">Response saved</h2><p>This is only stored locally. Nobody has been notified.</p><button class="btn" data-close type="button">Close</button>'); return; }
    if (d.delw) { store.set(K.W, arr(K.W).filter(w => w.id !== d.delw)); return show(); }
    if (d.st) { store.set(K.L, arr(K.L).map(l => l.id === d.id ? { ...l, status: d.st, updatedAt: Date.now() } : l)); return show(); }
    if (d.del) { const l = find(d.del); return dlg(`<h2 id="dt">Delete this listing?</h2><p>“${esc(l.title)}” will be removed from this device.</p><div class="rc-a"><button class="btn" data-confdel="${esc(l.id)}" type="button">Delete</button><button class="btn sec" data-close type="button">Cancel</button></div>`); }
    if (d.confdel) { store.set(K.L, arr(K.L).filter(l => l.id !== d.confdel)); store.set(K.S, saved().filter(i => i !== d.confdel)); close(); return show(); }
    if (d.redis) { const l = find(d.redis); return dlg(`<h2 id="dt">Mark as redistributed</h2><p>Only confirm if the item was successfully handed over.</p><form data-form="redis" data-id="${esc(l.id)}"><label class="dn-l" for="rn">Items actually transferred</label><input id="rn" class="mp-in" type="number" min="1" max="999" value="${+l.quantity}"><label class="mp-chk"><input type="checkbox" id="rcf"> I confirm the item was successfully transferred</label><label class="mp-chk"><input type="checkbox" id="rrec" checked> Also keep a local redistribution record</label><p class="dn-hint">Records are self-reported, stored on this device and not independently verified.</p><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">Confirm</button></div></form>`); }
    if (d.delr) { store.set(K.D, arr(K.D).filter(r => r.id !== d.delr)); return show(); }
  }
  function onSubmit(e) {
    const f = e.target.closest('form'); if (!f) return; e.preventDefault(); const t = f.dataset.form;
    if (t === 'listing') {
      const v = validate(); if (!v) return;
      pending = Object.assign({}, pending || {}, { v }); if (!pending.mo && P.get('mo')) pending.mo = P.get('mo');
      dlg(`<h2 id="dt">Preview</h2><div class="xc-pv">${card({ id: 'preview', title: v.title, category: v.category, condition: v.condition, neighborhood: v.neighborhood, status: 'available', createdAt: Date.now(), images: imgs, isDemo: false }).replace(/href="[^"]*"/g, '').replace(/<button[^>]*xc-save[\s\S]*?<\/button>/, '')}</div><p>${esc(v.description)}</p><p class="dn-hint">Stored on this device only.</p><p id="perr" class="err" role="alert"></p><div class="dn-nav"><button class="btn sec" data-close type="button">Keep editing</button><button class="btn" data-pub type="button">Publish item</button></div>`);
      $('dlg').querySelector('[data-pub]').onclick = publish;
    } else if (t === 'wanted') {
      const v = { title: getv('f-title'), category: getv('f-cat'), description: getv('f-desc'), neighborhood: getv('f-hood'), urgency: getv('f-urg'), quantity: parseInt(getv('f-qty'), 10) }, s = $('esum');
      if (!v.title || !v.category || !v.description || !v.neighborhood || !(v.quantity >= 1)) { s.hidden = false; s.textContent = 'Please complete the title, category, description, area and a valid quantity.'; return s.focus(); }
      if (!store.set(K.W, arr(K.W).concat({ id: 'w' + Date.now().toString(36), ...v, createdAt: Date.now() }))) { s.hidden = false; return void (s.textContent = 'Could not save on this device (storage unavailable or full).'); }
      location.hash = '#exchange?tab=mine';
    } else if (t === 'request') {
      const l = find(f.dataset.id); if (!l || l.status !== 'available' || arr(K.R).some(r => r.listingId === l.id)) return close();
      const qty = Math.max(1, Math.min(+l.quantity || 1, parseInt($('rq').value, 10) || 1));
      store.set(K.R, arr(K.R).concat({ id: 'q' + Date.now(), listingId: l.id, qty, message: $('rm').value.trim().slice(0, 300), collection: $('rc').value, createdAt: Date.now() }));
      dlg('<h2 id="dt">Request saved.</h2><p>Your request is saved on this device. No message has been sent and nothing has been accepted.</p><button class="btn" data-close type="button">Close</button>');
      show(); live('Request saved');
    } else if (t === 'report') dlg('<h2 id="dt">Thanks</h2><p>Saved on this device only. No moderation team has been notified.</p><button class="btn" data-close type="button">Close</button>');
    else if (t === 'redis') {
      if (!$('rcf').checked) return void $('rcf').focus();
      const id = f.dataset.id, l = find(id), n = Math.max(1, parseInt($('rn').value, 10) || 1);
      store.set(K.L, arr(K.L).map(x => x.id === id ? { ...x, status: 'redistributed', updatedAt: Date.now() } : x));
      const R = arr(K.D); // shared record store; one record per listing
      const handled = window.ReMoveOut && ReMoveOut.onListingRedistributed(id, n, $('rrec').checked); // linked planner item owns the record
      if (!handled && $('rrec').checked && l && !R.some(r => r.listingId === id)) store.set(K.D, R.concat({ id: 'r' + Date.now(), count: n, cat: l.category, method: 'Community Exchange', date: today(), listingId: id }));
      close(); show();
    }
  }
  function publish() {
    const v = pending.v, now = Date.now(), id = pending.editId || 'l' + now.toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = { id, title: v.title, category: v.category, description: v.description, condition: v.condition, quantity: v.quantity, neighborhood: v.neighborhood, images: imgs, collectionPreferences: v.collectionPreferences, availability: v.availability, status: pending.status || 'available', createdAt: pending.createdAt || now, updatedAt: now, isDemo: false, isLocalListing: true };
    const L = arr(K.L).filter(l => l.id !== id).concat(rec);
    if (!store.set(K.L, L)) { $('perr').textContent = 'Could not save: storage is full or unavailable. Try removing photos.'; return; }
    if (pending.mo && window.ReMoveOut && !pending.editId) ReMoveOut.linkListing(pending.mo, id);
    location.hash = '#exchange?item=' + encodeURIComponent(id) + '&published=1';
  }
  function onInput(e) {
    const t = e.target;
    if (t.dataset.f) { F[t.dataset.f] = t.value; return grid(); }
    if (t.dataset.rec) return void store.set(K.D, arr(K.D).map(r => r.id === t.dataset.rec ? { ...r, count: Math.max(1, Math.min(999, parseInt(t.value, 10) || 1)) } : r));
    if (t.id === 'f-img' && t.files) { addImages([...t.files]); t.value = ''; }
    if (t.type === 'radio') root.querySelectorAll(`input[name=${t.name}]`).forEach(i => i.closest('.dc').classList.toggle('sel', i.checked));
  }

  // Works without init(): categories are passed in by the Home Page (shared, never cleared by destroy()).
  function homeCards(c) {
    if (Array.isArray(c) && c.length) cats = c;
    const L = local().filter(l => l.status === 'available').sort((a, b) => b.createdAt - a.createdAt).concat(DEMO.filter(l => l.status === 'available')).slice(0, 3);
    return L.map(l => `<a class="card" href="#exchange?item=${encodeURIComponent(l.id)}" style="padding:16px;display:block"><div class="thumb">${thumb(l)}</div><h3 style="font-size:19px">${esc(l.title)}</h3><div class="tags"><span class="tag">${esc(cn(l.category))}</span><span class="tag">${COND[l.condition]}</span><span class="tag free">Free</span>${l.isDemo ? '<span class="tag">Example</span>' : ''}</div><p style="font-size:13px;color:var(--muted);margin-top:10px">${esc(l.neighborhood)} (approx.)</p></a>`).join('');
  }
  function init(container, CATS, params) {
    cats = CATS; P = params || new URLSearchParams(); gone = false; root = container.querySelector('.xc-page');
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); root.addEventListener('input', onInput); root.addEventListener('change', onInput);
    show();
  }
  function destroy() { gone = true; const d = root && root.querySelector('#dlg'); if (d && d.open) d.close(); root = null; imgs = []; pending = null; } // listeners are removed with the DOM
  window.ReExchange = { html, init, destroy, homeCards };
})();
