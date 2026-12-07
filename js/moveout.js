/* ReLaak Move-Out Planner. Exposes window.ReMoveOut.
   Independent module: storage lives in one versioned key; the shared redistribution record store (relaak.donations)
   is reused with a plannerItemId/listingId link so an item is never counted twice. destroy() never touches data. */
(function () {
  const KEY = 'relaak_moveout_plan', REC = 'relaak.donations', PF = 'relaak.prefill';
  const store = ReAuth.storage;
  const arr = k => { const v = store.get(k, []); return Array.isArray(v) ? v : []; };
  const esc = s => (window.ReData ? ReData.esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const C = () => (Array.isArray(cats) && cats.length ? cats : (typeof CATS !== 'undefined' && Array.isArray(CATS) ? CATS : []));
  const catName = id => (C().find(c => c[0] === id) || [, 'Other Items'])[1];
  const catIcon = id => (C().find(c => c[0] === id) || [, , 'pkg'])[2];
  const COND = { 'like-new': 'Like new', good: 'Good', fair: 'Fair', 'not-suitable': 'Not suitable for reuse' };
  const METH = { undecided: 'Not decided yet', donate: 'Donate to an organisation', exchange: 'Community Exchange', friend: 'Give to a friend or housemate', keep: 'Keep or take with me', recycle: 'Appropriate recycling or disposal' };
  const RECM = { donate: 'Donated to an organization', exchange: 'Community Exchange', friend: 'Given to another person' };
  const STAT = { 'not-started': 'Not started', planned: 'Planned', listed: 'Listed', collection: 'Collection arranged', partial: 'Partially redistributed', redistributed: 'Redistributed', keeping: 'Keeping', recycled: 'Recycled or disposed of' };
  const ALLOWED = { undecided: ['not-started'], donate: ['not-started', 'planned', 'collection'], exchange: ['not-started', 'planned', 'listed', 'collection'], friend: ['not-started', 'planned', 'collection'], keep: ['not-started', 'keeping'], recycle: ['not-started', 'recycled'] };
  const reuse = m => m === 'donate' || m === 'exchange' || m === 'friend';
  const TPL = [['Mugs', 'kitchenware'], ['Plates', 'kitchenware'], ['Bowls', 'kitchenware'], ['Cutlery', 'kitchenware'], ['Cooking utensils', 'kitchenware'], ['Books', 'books'], ['Desk lamp', 'home-decor'], ['Bedding', 'textiles'], ['Small furniture', 'furniture'], ['Decorations', 'home-decor']];
  const STAGES = [
    { t: '2–4 weeks before', a: 28, b: 15, k: ['Identify household items you no longer need.', 'Create your household item inventory.', 'Check which items are suitable for reuse.', 'Decide which items you want to keep.'], act: [['scroll', '', 'Review my inventory']] },
    { t: '1–2 weeks before', a: 14, b: 8, k: ['Find suitable donation locations.', 'Check which items organisations accept.', 'Create Community Exchange listings.', 'Identify friends or housemates who may need items.'], act: [['link', '#donate?from=moveout', 'Find donation locations'], ['link', '#exchange', 'Open Community Exchange']] },
    { t: '3–7 days before', a: 7, b: 3, k: ['Arrange collection times.', 'Confirm donation requirements.', 'Clean and prepare household items.', 'Group items going to the same destination.', 'Review items that still need a redistribution method.'], act: [['filter', 'open', 'Review remaining items']] },
    { t: '1–2 days before', a: 2, b: 1, k: ['Complete confirmed donations.', 'Complete arranged exchanges.', 'Check unresolved collection arrangements.', 'Identify appropriate alternatives for unsuitable items.'], act: [['filter', 'open', 'Review unfinished tasks']] },
    { t: 'Moving day', a: 0, b: 0, k: ['Check remaining household items.', 'Confirm completed transfers.', 'Avoid leaving unwanted objects in shared spaces without permission.', 'Use appropriate disposal services for items that cannot be reused.', 'Review your completed move-out plan.'], act: [] }
  ];
  let root, cats = [], gone, F = { filter: 'all', sort: 'recent' };

  /* ---------- dates ---------- */
  const pd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d : null; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const daysTo = s => { const d = pd(s); if (!d) return null; const n = new Date(); return Math.round((d - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
  const fd = (d, long) => d.toLocaleDateString('en-GB', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' });
  const plus = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return d; };
  const cd = n => n === null ? 'Set your move-out date' : n < 0 ? 'Your planned move-out date has passed.' : n === 0 ? 'Today is moving day' : n === 1 ? 'Tomorrow is moving day' : n + ' days left';
  const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, parseInt(v, 10) || a));

  /* ---------- storage (validated) ---------- */
  function fixItem(i) {
    const q = clamp(i.quantity, 1, 999), method = METH[i.redistributionMethod] ? i.redistributionMethod : 'undecided';
    return { id: i.id, title: String(i.title).slice(0, 80), category: typeof i.category === 'string' ? i.category : 'other', description: String(i.description || '').slice(0, 500), quantity: q, condition: COND[i.condition] ? i.condition : 'good', redistributionMethod: method,
      redistributedQuantity: Math.max(0, Math.min(q, parseInt(i.redistributedQuantity, 10) || 0)), status: STAT[i.status] && ALLOWED[method].includes(i.status) ? i.status : 'not-started', targetDate: pd(i.targetDate) ? i.targetDate : '', notes: String(i.notes || '').slice(0, 300),
      linkedLocationId: String(i.linkedLocationId || ''), linkedLocationName: String(i.linkedLocationName || '').slice(0, 120), linkedExchangeListingId: String(i.linkedExchangeListingId || ''),
      arrangement: i.arrangement && typeof i.arrangement === 'object' ? { date: pd(i.arrangement.date) ? i.arrangement.date : '', time: String(i.arrangement.time || '').slice(0, 5), notes: String(i.arrangement.notes || '').slice(0, 200) } : null, createdAt: +i.createdAt || Date.now(), updatedAt: +i.updatedAt || Date.now() };
  }
  function plan() {
    const p = store.get(KEY, null); if (!p || typeof p !== 'object') return null;
    return { schemaVersion: 1, id: String(p.id || uid()), moveOutDate: pd(p.moveOutDate) ? p.moveOutDate : '', createdAt: +p.createdAt || Date.now(), updatedAt: +p.updatedAt || Date.now(),
      items: (Array.isArray(p.items) ? p.items : []).filter(i => i && typeof i.id === 'string' && typeof i.title === 'string').map(fixItem), completedTasks: (Array.isArray(p.completedTasks) ? p.completedTasks : []).filter(x => typeof x === 'string') };
  }
  const save = p => { p.updatedAt = Date.now(); const ok = store.set(KEY, p); if (!ok) toast('Could not save on this device (storage unavailable or full).'); return ok; };
  const eff = it => it.redistributedQuantity >= it.quantity ? 'redistributed' : (it.status === 'keeping' || it.status === 'recycled') ? it.status : it.redistributedQuantity > 0 ? 'partial' : it.status;
  function stats(p) {
    const s = { total: 0, red: 0, kept: 0, rec: 0, awaiting: 0, decide: 0 };
    p.items.forEach(it => { const e = eff(it), left = it.quantity - it.redistributedQuantity; s.total += it.quantity; s.red += it.redistributedQuantity; if (e === 'keeping') s.kept += left; if (e === 'recycled') s.rec += left; if (e === 'collection') s.awaiting += left; if (it.redistributionMethod === 'undecided' && e !== 'redistributed') s.decide++; });
    s.left = s.total - s.red - s.kept - s.rec; s.pct = s.total ? Math.round(s.red / s.total * 100) : 0; return s;
  }
  // One shared record per planner item (matched by plannerItemId or linked listing id), never a duplicate.
  function upsertRecord(it) {
    const R = arr(REC), i = R.findIndex(r => r && (r.plannerItemId === it.id || (it.linkedExchangeListingId && r.listingId === it.linkedExchangeListingId)));
    if (it.redistributedQuantity <= 0) { if (i >= 0) R.splice(i, 1); }
    else { const rec = { id: i >= 0 ? R[i].id : 'r' + Date.now(), count: it.redistributedQuantity, cat: it.category, method: RECM[it.redistributionMethod] || 'Other', date: iso(new Date()), plannerItemId: it.id }; if (it.linkedExchangeListingId) rec.listingId = it.linkedExchangeListingId; if (i >= 0) R[i] = { ...R[i], ...rec }; else R.push(rec); }
    store.set(REC, R);
  }
  const listing = id => ReAuth.current() ? ReAuth.listings().find(l => l.id === id && ReAuth.owns(l)) :
    arr('relaak_exchange_listings').find(l => l?.id === id);
  // Listing -> planner sync only (one direction), so there are no update loops.
  function sync(p) {
    let ch = false;
    const user = ReAuth.current();
    const transfers = ReAuth.transfers().filter(t => t.giverId === user?.id);
    p.items.forEach(it => {
      const transfer = transfers.find(t => t.plannerItemId === it.id || t.listingId === it.linkedExchangeListingId);
      if (transfer) {
        it.linkedExchangeListingId = transfer.listingId;
        it.redistributedQuantity = Math.min(it.quantity, Math.max(it.redistributedQuantity, transfer.count));
        return;
      }
      const l = it.linkedExchangeListingId ? listing(it.linkedExchangeListingId) :
        ReAuth.listings().find(candidate => ReAuth.owns(candidate) && candidate.plannerItemId === it.id);
      if (!it.linkedExchangeListingId && l) { it.linkedExchangeListingId = l.id; ch = true; }
      if (!it.linkedExchangeListingId) return;
      if (!l) { it.linkedExchangeListingId = ''; if (it.status === 'listed' || it.status === 'collection') it.status = 'planned'; ch = true; return; }
      if (it.redistributedQuantity >= it.quantity) return;
      const want = l.status === 'reserved' ? 'collection' : l.status === 'available' ? 'listed' : null;
      if (want && it.status !== want && ['not-started', 'planned', 'listed', 'collection'].includes(it.status) && ALLOWED[it.redistributionMethod].includes(want)) { it.status = want; ch = true; }
    });
    if (ch) save(p); return p;
  }

  /* ---------- public API used by other modules ---------- */
  const api = {
    remaining() { const p = plan(); return p ? stats(sync(p)).left : null; },
    getItem(id) { const p = plan(); return p && p.items.find(i => i.id === id) || null; },
    linkListing(itemId, listingId) { const p = plan(); const it = p && p.items.find(i => i.id === itemId); if (!it) return false; it.linkedExchangeListingId = listingId; it.redistributionMethod = 'exchange'; if (['not-started', 'planned'].includes(it.status)) it.status = 'listed'; it.updatedAt = Date.now(); return save(p); },
    linkLocation(itemId, locId, name) { const p = plan(); const it = p && p.items.find(i => i.id === itemId); if (!it) return false; it.linkedLocationId = String(locId); it.linkedLocationName = String(name || ''); it.redistributionMethod = 'donate'; if (it.status === 'not-started') it.status = 'planned'; it.updatedAt = Date.now(); return save(p); },
    onListingRedistributed(listingId, count, record) { const p = plan(); const it = p && p.items.find(i => i.linkedExchangeListingId === listingId); if (!it) return false; it.redistributedQuantity = Math.min(it.quantity, Math.max(it.redistributedQuantity, clamp(count, 1, 999))); it.updatedAt = Date.now(); save(p); if (record) upsertRecord(it); return !!record; },
    homeSummary() {
      try { const p = plan(); if (!p) return ''; const s = stats(sync(p)), n = daysTo(p.moveOutDate);
        return `<div class="mo-home"><b>Your move-out plan</b><p>${esc(n === null ? 'No move-out date set' : cd(n))}</p><p>${s.red} of ${s.total} items redistributed</p></div>`; } catch (e) { console.error('Move-out summary failed', e); return ''; }
    },
    hasPlan() { try { return !!plan(); } catch { return false; } }
  };

  /* ---------- views ---------- */
  function toast(m) { if (!root) return; const t = root.querySelector('#mo-toast'); if (t) t.textContent = m; }
  function html() {
    return `<div class="wrap mo"><div class="head" style="margin:32px 0 20px;max-width:720px"><p class="mo-eyebrow">YOUR SUSTAINABLE MOVE-OUT</p><h1 style="font-size:clamp(30px,5vw,46px);font-weight:800;margin-top:8px">Move out. Leave less behind.</h1><p style="color:var(--muted);margin-top:10px">Plan your departure, redistribute your belongings and give your household items a second life.</p></div>
<p id="mo-toast" class="sr" role="status" aria-live="polite"></p><div id="mo-body"></div><dialog id="mdlg" class="xc-dlg" aria-labelledby="mdt"></dialog></div>`;
  }
  const storageNote = () => ReAuth.current() ? 'Your move-out plan is saved locally to your profile.' : 'Your guest plan is saved in this browser.';
  function empty() {
    return `<div class="card mo-empty"><h2 style="font-size:28px">Let’s plan your move-out.</h2><ul class="xc-gl"><li>Set your moving date.</li><li>Add household items.</li><li>Choose how to redistribute them.</li><li>Track your progress.</li></ul>
<label class="dn-l" for="mdate0">Move-out date (optional)</label><input id="mdate0" class="mp-in" type="date" style="max-width:260px"><div class="cta"><button class="btn" data-act="start" type="button">Start my plan</button></div><p class="dn-hint">${storageNote()}</p></div>`;
  }
  function guide(n) {
    if (n === null) return 'Set your move-out date to see suggestions that fit your timing.';
    if (n < 0) return 'Your planned move-out date has passed. Update the date, or review what is still unresolved.';
    if (n >= 15) return 'You have time. Review all unwanted items, explore donation organisations and publish exchange listings early.';
    if (n >= 8) return 'Confirm what organisations accept and arrange collection times for the items that are still open.';
    if (n >= 4) return 'Your move-out date is approaching. Prioritise items that still need a collection arrangement.';
    return 'Check your confirmed donation options, contact people with existing arrangements and prepare alternatives for what remains.';
  }
  function top(p) {
    const s = stats(p), n = daysTo(p.moveOutDate), steps = [];
    if (!p.items.length) steps.push(['', 'Add your first household item.']);
    if (s.decide) steps.push(['decide', `${s.decide} ${s.decide === 1 ? 'item still needs' : 'items still need'} a redistribution method.`]);
    if (s.awaiting) steps.push(['collection', `${s.awaiting} ${s.awaiting === 1 ? 'item is' : 'items are'} waiting for collection.`]);
    if (n !== null && n >= 0 && n <= 7 && s.left > 0) steps.push(['open', `Your move-out date is ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'}. Review remaining items.`]);
    const soon = p.items.filter(i => i.targetDate && eff(i) !== 'redistributed' && eff(i) !== 'keeping' && eff(i) !== 'recycled' && daysTo(i.targetDate) <= 3).length;
    if (soon) steps.push(['open', 'Review items with upcoming deadlines.']);
    return `<section class="mo-count" aria-label="Move-out countdown"><p class="mo-cl">Your move-out countdown</p><p class="mo-big">${esc(cd(n))}</p>${p.moveOutDate ? `<p>Move-out date: ${fd(pd(p.moveOutDate), true)}</p>` : ''}<label class="mo-cl" for="mdate">${p.moveOutDate ? 'Change date' : 'Move-out date'}</label><input id="mdate" class="mp-in" type="date" value="${esc(p.moveOutDate)}" style="max-width:240px"><p class="mo-g">${esc(guide(n))}</p></section>
<div class="mo-stats"><div class="card"><b>${s.total}</b><span>Total items</span></div><div class="card"><b>${s.red}</b><span>Redistributed</span></div><div class="card"><b>${s.left}</b><span>Remaining</span></div></div>
<section class="card" aria-labelledby="pgh"><h2 id="pgh" style="font-size:20px">Your redistribution progress</h2><div class="mo-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct}" aria-label="Redistribution progress"><i style="width:${s.pct}%"></i></div><p>${s.red} of ${s.total} items redistributed (${s.pct}%)</p><p class="dn-hint">Based on your recorded completed transfers.</p></section>
<section class="card"><h2 style="font-size:20px">Your next steps</h2>${steps.length ? `<ul class="mo-steps">${steps.map(x => `<li>${x[0] ? `<button class="lnk" data-filter="${x[0]}" type="button">${esc(x[1])}</button>` : esc(x[1])}</li>`).join('')}</ul>` : '<p>You’re up to date for now.</p>'}</section>`;
  }
  const FILTERS = { all: 'All items', decide: 'Needs a decision', planned: 'Planned', collection: 'Awaiting collection', redistributed: 'Redistributed', open: 'Unfinished' };
  function pass(it) {
    const e = eff(it), done = ['redistributed', 'keeping', 'recycled'].includes(e);
    return F.filter === 'all' || (F.filter === 'decide' && it.redistributionMethod === 'undecided' && !done) || (F.filter === 'planned' && e === 'planned') || (F.filter === 'collection' && e === 'collection') || (F.filter === 'redistributed' && e === 'redistributed') || (F.filter === 'open' && !done);
  }
  function why(it) {
    if (it.condition === 'not-suitable') return 'Items that are unsafe, broken or unsuitable for reuse should not go to ordinary donation or exchange.';
    const c = it.category, g = it.condition === 'like-new' || it.condition === 'good';
    if (c === 'electronics') return 'Only working, safe electronics should be reused. Ask an organisation before bringing them.';
    return `${catName(c)} in ${COND[it.condition].toLowerCase()} condition may be suitable for ${g ? 'local donation, direct exchange or a housemate' : 'organisations that accept used items. Confirm first'}.`;
  }
  function card(it) {
    const e = eff(it), m = it.redistributionMethod, enc = encodeURIComponent, ex = it.linkedExchangeListingId && listing(it.linkedExchangeListingId);
    let a = '';
    if (m === 'undecided') a = `<a class="btn sec sm2" href="#donate?category=${enc(it.category)}&from=moveout&mo=${enc(it.id)}">Explore reuse options</a>`;
    if (m === 'donate') a = `<a class="btn sec sm2" href="#donate?category=${enc(it.category)}&from=moveout&mo=${enc(it.id)}">Find donation locations</a>${it.linkedLocationId ? `<a class="btn sec sm2" href="#map?loc=${enc(it.linkedLocationId)}">View on map</a>` : `<a class="btn sec sm2" href="#map">Open the map</a>`}`;
    if (m === 'exchange') a = ex ? `<a class="btn sec sm2" href="#exchange?item=${enc(it.linkedExchangeListingId)}">View exchange listing</a>` : `<button class="btn sec sm2" data-mkex="${esc(it.id)}" type="button">Create exchange listing</button>`;
    if (m === 'friend') a = `<button class="btn sec sm2" data-arr="${esc(it.id)}" type="button">Record collection arrangement</button>`;
    if (m === 'keep' && e !== 'keeping') a = `<button class="btn sec sm2" data-res="${esc(it.id)}|keeping" type="button">Mark as keeping</button>`;
    if (m === 'recycle') a = `<a class="btn sec sm2" target="_blank" rel="noopener" href="https://www.denhaag.nl">Gemeente Den Haag website</a>${e !== 'recycled' ? `<button class="btn sec sm2" data-res="${esc(it.id)}|recycled" type="button">Mark as recycled or disposed of</button>` : ''}`;
    const recorded = ReAuth.transfers().some(t => t.giverId === ReAuth.current()?.id && (t.plannerItemId === it.id || t.listingId === it.linkedExchangeListingId));
    const trk = recorded ? '<p class="dn-hint">Redistribution recorded through Community Exchange.</p>' : reuse(m) ? `<details class="mo-trk"><summary>Track progress</summary><label class="dn-l" for="st-${esc(it.id)}">Status</label><select id="st-${esc(it.id)}" class="mp-in" data-status="${esc(it.id)}">${ALLOWED[m].map(s => `<option value="${s}"${it.status === s ? ' selected' : ''}>${STAT[s]}</option>`).join('')}</select>
<form data-form="tr" data-id="${esc(it.id)}"><label class="dn-l" for="tr-${esc(it.id)}">Items actually handed over (of ${it.quantity})</label><div class="xc-s"><input id="tr-${esc(it.id)}" class="mp-in" type="number" min="0" max="${it.quantity}" value="${it.redistributedQuantity}"><button class="btn sm2" type="submit">Save</button></div><p class="dn-hint">Only record items that were successfully transferred. You can correct this later.</p></form><button class="lnk" data-arr="${esc(it.id)}" type="button">Collection details</button></details>` : '';
    return `<article class="rc mo-item"><div class="mo-ih"><span class="ic" style="margin:0">${ic(catIcon(it.category))}</span><div><h3 style="font-size:17px">${esc(it.title)}</h3><p class="rc-s">${it.quantity} ${it.quantity === 1 ? 'item' : 'items'} · ${COND[it.condition]} · ${esc(catName(it.category))}</p></div></div>
<p><b>Method:</b> ${METH[m]}</p><p><span class="tag${e === 'redistributed' ? ' free' : ''}">Status: ${STAT[e]}</span>${it.redistributedQuantity ? ` <span class="tag">${it.redistributedQuantity} of ${it.quantity} redistributed</span>` : ''}${it.targetDate ? ` <span class="tag">By ${fd(pd(it.targetDate))}</span>` : ''}</p>
${it.linkedLocationName ? `<p class="rc-s">Destination: ${esc(it.linkedLocationName)}</p>` : ''}${it.arrangement && (it.arrangement.date || it.arrangement.notes) ? `<p class="rc-s">Collection: ${it.arrangement.date ? fd(pd(it.arrangement.date)) : ''} ${esc(it.arrangement.time)} ${esc(it.arrangement.notes)}</p>` : ''}${it.notes ? `<p class="rc-s">${esc(it.notes)}</p>` : ''}${m === 'undecided' ? `<p class="dn-hint">${esc(why(it))}</p>` : ''}
<div class="rc-a">${a}<button class="btn sec sm2" data-edit="${esc(it.id)}" type="button">Edit</button><button class="lnk danger xc-delete" data-del="${esc(it.id)}" type="button">Delete</button></div>${trk}</article>`;
  }
  function inv(p) {
    const sorts = { recent: 'Recently added', deadline: 'Earliest deadline', category: 'Category', remaining: 'Remaining items first' };
    let L = p.items.filter(pass);
    const open = i => ['redistributed', 'keeping', 'recycled'].includes(eff(i)) ? 1 : 0;
    L.sort((a, b) => F.sort === 'deadline' ? (a.targetDate || '9999').localeCompare(b.targetDate || '9999') : F.sort === 'category' ? a.category.localeCompare(b.category) : F.sort === 'remaining' ? open(a) - open(b) : open(a) - open(b) || b.createdAt - a.createdAt);
    const dest = {}; p.items.forEach(i => { if (i.linkedLocationId) (dest[i.linkedLocationId] = dest[i.linkedLocationId] || { n: i.linkedLocationName, items: [] }).items.push(i); });
    return `<section id="mo-inv" aria-labelledby="ih"><div class="mo-row"><div><h2 id="ih" style="font-size:26px">My household items</h2><p class="dn-p">Add the items you no longer need and decide how to give them a second life.</p></div><button class="btn" data-act="add" type="button">+ Add item</button></div>
<div class="mp-chips" aria-label="Quick add"><span class="dn-hint" style="align-self:center">Quick add:</span>${TPL.map((t, i) => `<button class="chip" data-tpl="${i}" type="button">${t[0]}</button>`).join('')}</div>
<div class="mo-ctl"><label>Show <select class="mp-in" data-f="filter">${Object.entries(FILTERS).map(([k, v]) => `<option value="${k}"${F.filter === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label>Sort <select class="mp-in" data-f="sort">${Object.entries(sorts).map(([k, v]) => `<option value="${k}"${F.sort === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
${Object.keys(dest).length ? `<div class="card" style="margin-bottom:12px"><h3 style="font-size:17px">Donation destinations</h3>${Object.entries(dest).map(([id, d]) => `<p><b>${esc(d.n || 'Selected location')}</b>: ${d.items.reduce((s, i) => s + i.quantity, 0)} items (${d.items.map(i => esc(i.title)).join(', ')}) <a class="lnk" href="#map?loc=${encodeURIComponent(id)}">View on map</a></p>`).join('')}<p class="dn-hint">Check that each organisation accepts every item before you go.</p></div>` : ''}
${L.length ? L.map(card).join('') : `<p class="mp-msg">${p.items.length ? 'No items match this filter.' : 'No items yet. Add what you no longer need, or pick a quick-add item above.'}</p>`}</section>`;
  }
  function timeline(p) {
    const n = daysTo(p.moveOutDate), cur = n === null ? -1 : n >= 15 ? 0 : n >= 8 ? 1 : n >= 3 ? 2 : n >= 1 ? 3 : 4;
    return `<section aria-labelledby="th"><h2 id="th" style="font-size:26px;margin-bottom:12px">Your move-out timeline</h2><ol class="mo-tl">${STAGES.map((s, si) => {
      const ids = s.k.map((_, ti) => `s${si}t${ti}`), done = ids.filter(x => p.completedTasks.includes(x)).length;
      return `<li class="card${si === cur ? ' now' : ''}"><h3 style="font-size:18px">${s.t}${si === cur ? ' <span class="tag free">Current stage</span>' : ''}</h3>${p.moveOutDate ? `<p class="rc-s">${s.a === s.b ? fd(plus(p.moveOutDate, -s.a), true) : fd(plus(p.moveOutDate, -s.a)) + ' – ' + fd(plus(p.moveOutDate, -s.b))}</p>` : ''}<p class="rc-s">${done} of ${s.k.length} tasks completed</p>
${s.k.map((k, ti) => `<label class="mp-chk"><input type="checkbox" data-task="${ids[ti]}"${p.completedTasks.includes(ids[ti]) ? ' checked' : ''}> ${k}</label>`).join('')}<div class="rc-a">${s.act.map(a => a[0] === 'link' ? `<a class="btn sec sm2" href="${a[1]}">${a[2]}</a>` : `<button class="btn sec sm2" data-${a[0] === 'scroll' ? 'scroll' : 'filter'}="${a[1] || '1'}" type="button">${a[2]}</button>`).join('')}</div></li>`;
    }).join('')}</ol><p class="dn-hint">Completing a planning task does not count as a redistributed item.</p></section>`;
  }
  function summary(p) {
    const s = stats(p), tasks = STAGES.reduce((a, st) => a + st.k.length, 0);
    return `<section class="card mo-noprint-btn" aria-labelledby="sh"><h2 id="sh" style="font-size:22px">Your plan summary</h2><dl class="xc-dl"><dt>Move-out date</dt><dd>${p.moveOutDate ? fd(pd(p.moveOutDate), true) : 'Not set'}</dd><dt>Total household items</dt><dd>${s.total}</dd><dt>Redistributed</dt><dd>${s.red}</dd><dt>Still requiring action</dt><dd>${s.left}</dd><dt>Being kept</dt><dd>${s.kept}</dd><dt>Recycled or disposed of</dt><dd>${s.rec}</dd><dt>Planning tasks completed</dt><dd>${p.completedTasks.length} of ${tasks}</dd></dl>
<p class="dn-hint">Keeping, recycling and disposal are not counted as redistribution. ${storageNote()}</p><div class="rc-a mo-np"><button class="btn sec" data-act="print" type="button">Print my plan</button><button class="btn sec" data-act="reset" type="button">Reset move-out plan</button></div></section>`;
  }
  function body() {
    if (gone || !root) return; const b = root.querySelector('#mo-body'); let p = plan();
    if (!p) { b.innerHTML = empty(); return; }
    p = sync(p); b.innerHTML = `<div class="mo-grid"><div class="mo-main">${top(p)}</div></div><div class="mo-two"><div>${inv(p)}</div><div>${timeline(p)}${summary(p)}</div></div>`;
  }
  const part = () => { const p = plan(); if (!p) return body(); const e = root.querySelector('#mo-inv'); if (e) e.outerHTML = inv(sync(p)); };

  /* ---------- dialogs ---------- */
  function dlg(inner) { const d = root.querySelector('#mdlg'); d.innerHTML = `<div class="xc-dc">${inner}</div>`; if (!d.open) d.showModal(); const f = d.querySelector('input,select,button'); f && f.focus(); }
  const close = () => { const d = root && root.querySelector('#mdlg'); d && d.open && d.close(); };
  function itemForm(it, pre) {
    const v = it || Object.assign({ title: '', category: '', quantity: 1, condition: '', description: '', redistributionMethod: 'undecided', targetDate: '', notes: '' }, pre || {});
    return dlg(`<h2 id="mdt">${it ? 'Edit item' : 'Add item'}</h2><form data-form="item" data-id="${it ? esc(it.id) : ''}" novalidate><p id="ierr" class="err" role="alert"></p>
<label class="dn-l" for="i-t">Item name *</label><input id="i-t" class="mp-in" maxlength="80" value="${esc(v.title)}" placeholder="Set of ceramic mugs">
<label class="dn-l" for="i-c">Category *</label><select id="i-c" class="mp-in"><option value="">Choose a category</option>${C().map(c => `<option value="${c[0]}"${v.category === c[0] ? ' selected' : ''}>${esc(c[1])}</option>`).join('')}</select>
<label class="dn-l" for="i-q">Quantity *</label><input id="i-q" class="mp-in" type="number" min="1" max="999" value="${+v.quantity || 1}">
<label class="dn-l" for="i-o">Condition *</label><select id="i-o" class="mp-in"><option value="">Choose a condition</option>${Object.entries(COND).map(([k, l]) => `<option value="${k}"${v.condition === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
<label class="dn-l" for="i-d">Description (optional)</label><textarea id="i-d" class="mp-in" rows="2" maxlength="500">${esc(v.description)}</textarea>
<label class="dn-l" for="i-m">Preferred redistribution method</label><select id="i-m" class="mp-in">${Object.entries(METH).map(([k, l]) => `<option value="${k}"${v.redistributionMethod === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
<label class="dn-l" for="i-g">Target completion date (optional)</label><input id="i-g" class="mp-in" type="date" value="${esc(v.targetDate)}">
<label class="dn-l" for="i-n">Notes (optional)</label><input id="i-n" class="mp-in" maxlength="300" value="${esc(v.notes)}" placeholder="Available for collection during the weekend.">
<div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">${it ? 'Save changes' : 'Add item'}</button></div></form>`);
  }
  const val = id => root.querySelector('#' + id).value.trim();

  function go(hash) { location.hash = hash; }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; let p;
    if (d.act === 'start') { const v = root.querySelector('#mdate0').value; save({ schemaVersion: 1, id: uid(), moveOutDate: pd(v) ? v : '', createdAt: Date.now(), updatedAt: Date.now(), items: [], completedTasks: [] }); return body(); }
    if (d.act === 'add') return itemForm(null);
    if (d.tpl != null) { const t = TPL[+d.tpl]; return itemForm(null, { title: t[0], category: t[1] }); }
    if (d.edit) { p = plan(); const it = p && p.items.find(i => i.id === d.edit); return it && itemForm(it); }
    if (d.close != null) return close();
    if (d.del) { p = plan(); const it = p.items.find(i => i.id === d.del); return dlg(`<h2 id="mdt">Delete this item?</h2><p>“${esc(it.title)}” will be removed from your plan.${it.redistributedQuantity ? ' Transfers you already recorded stay in your redistribution records.' : ''}</p><div class="rc-a"><button class="btn sec danger" data-cdel="${esc(it.id)}" type="button">Delete</button><button class="btn sec" data-close type="button">Cancel</button></div>`); }
    if (d.cdel) { p = plan(); p.items = p.items.filter(i => i.id !== d.cdel); if (!save(p)) return; close(); body(); return toast('Item removed.'); }
    if (d.res) { const [id, st] = d.res.split('|'); p = plan(); const it = p.items.find(i => i.id === id); it.status = st; it.updatedAt = Date.now(); save(p); return body(); }
    if (d.mkex) { p = plan(); const it = p.items.find(i => i.id === d.mkex); if (it.condition === 'not-suitable') return toast('Items not suitable for reuse should not be listed on Community Exchange.'); if (it.linkedExchangeListingId && listing(it.linkedExchangeListingId)) return go('#exchange?item=' + encodeURIComponent(it.linkedExchangeListingId));
      store.set(PF, { title: it.title, category: it.category, condition: it.condition === 'not-suitable' ? '' : it.condition, quantity: it.quantity, description: it.description, availability: it.targetDate ? 'Until ' + fd(pd(it.targetDate), true) : '', neighborhood: '' }); return go('#exchange?action=create&prefill=1&mo=' + encodeURIComponent(it.id)); }
    if (d.arr) { p = plan(); const it = p.items.find(i => i.id === d.arr), a = it.arrangement || {}; return dlg(`<h2 id="mdt">Collection arrangement</h2><p class="dn-hint">A personal planning note. No contact details needed, and nobody is notified.</p><form data-form="arr" data-id="${esc(it.id)}"><label class="dn-l" for="a-d">Collection date</label><input id="a-d" class="mp-in" type="date" value="${esc(a.date || '')}"><label class="dn-l" for="a-t">Approximate time</label><input id="a-t" class="mp-in" type="time" value="${esc(a.time || '')}"><label class="dn-l" for="a-n">Notes (optional)</label><input id="a-n" class="mp-in" maxlength="200" value="${esc(a.notes || '')}"><div class="dn-nav"><button type="button" class="btn sec" data-close>Cancel</button><button class="btn" type="submit">Save</button></div></form>`); }
    if (d.filter) { F.filter = d.filter === '1' ? 'open' : d.filter; part(); const s = root.querySelector('#mo-inv'); return s && s.scrollIntoView({ behavior: 'smooth' }); }
    if (d.scroll != null) { const s = root.querySelector('#mo-inv'); return s && s.scrollIntoView({ behavior: 'smooth' }); }
    if (d.act === 'print') return window.print();
    if (d.act === 'reset') return dlg('<h2 id="mdt">Reset move-out plan?</h2><p>This removes your move-out date, items and checklist from this device. Your Community Exchange listings, donation records and saved places are not deleted.</p><div class="rc-a"><button class="btn sec danger" data-act="creset" type="button">Reset plan</button><button class="btn sec" data-close type="button">Cancel</button></div>');
    if (d.act === 'creset') { store.del(KEY); close(); body(); toast('Move-out plan reset.'); }
  }
  function onSubmit(e) {
    const f = e.target.closest('form'); if (!f) return; e.preventDefault(); const t = f.dataset.form, p = plan(); if (!p) return;
    if (t === 'item') {
      const o = { title: val('i-t'), category: val('i-c'), quantity: parseInt(val('i-q'), 10), condition: val('i-o'), description: val('i-d'), redistributionMethod: val('i-m'), targetDate: val('i-g'), notes: val('i-n') }, er = root.querySelector('#ierr');
      if (!o.title || !o.category || !o.condition || !(o.quantity >= 1 && o.quantity <= 999)) return void (er.textContent = 'Please enter a name, category, condition and a quantity from 1 to 999.');
      const id = f.dataset.id, ex = id && p.items.find(i => i.id === id);
      if (ex) { const m = o.redistributionMethod !== ex.redistributionMethod; Object.assign(ex, o, { updatedAt: Date.now() }); if (m || !ALLOWED[ex.redistributionMethod].includes(ex.status)) ex.status = ex.redistributionMethod !== 'undecided' && !['keep', 'recycle'].includes(ex.redistributionMethod) ? 'planned' : 'not-started'; ex.redistributedQuantity = Math.min(ex.redistributedQuantity, ex.quantity); if (ex.redistributedQuantity > 0) upsertRecord(ex); }
      else p.items.unshift(fixItem(Object.assign({ id: uid(), status: ['undecided', 'keep', 'recycle'].includes(o.redistributionMethod) ? 'not-started' : 'planned', createdAt: Date.now() }, o)));
      if (!save(p)) return; close(); body(); toast(ex ? 'Item updated.' : 'Item added to your move-out plan.');
    } else if (t === 'tr') {
      if (ReAuth.transfers().some(r => r.giverId === ReAuth.current()?.id && (r.plannerItemId === f.dataset.id || r.listingId === p.items.find(i => i.id === f.dataset.id)?.linkedExchangeListingId))) return;
      const it = p.items.find(i => i.id === f.dataset.id), n = Math.max(0, Math.min(it.quantity, parseInt(f.querySelector('input').value, 10) || 0)); it.redistributedQuantity = n; it.updatedAt = Date.now(); if (!save(p)) return; upsertRecord(it); body(); toast(n ? 'Transfer recorded.' : 'Transfer record cleared.');
    } else if (t === 'arr') {
      const it = p.items.find(i => i.id === f.dataset.id); it.arrangement = { date: val('a-d'), time: val('a-t'), notes: val('a-n') }; if (ALLOWED[it.redistributionMethod].includes('collection') && eff(it) !== 'redistributed') it.status = 'collection'; save(p); close(); body();
    }
  }
  function onChange(e) {
    const t = e.target, p = plan();
    if (t.id === 'mdate' && p) { p.moveOutDate = pd(t.value) ? t.value : ''; save(p); return body(); }
    if (t.dataset.f) { F[t.dataset.f] = t.value; return part(); }
    if (t.dataset.status && p) { const it = p.items.find(i => i.id === t.dataset.status); it.status = t.value; it.updatedAt = Date.now(); save(p); return body(); }
    if (t.dataset.task && p) { p.completedTasks = t.checked ? [...new Set([...p.completedTasks, t.dataset.task])] : p.completedTasks.filter(x => x !== t.dataset.task); save(p); return body(); }
  }

  function init(container, CATS_, params) {
    cats = Array.isArray(CATS_) ? CATS_ : cats; gone = false; root = container.querySelector('.mo');
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); root.addEventListener('change', onChange);
    body();
  }
  function destroy() { gone = true; const d = root && root.querySelector('#mdlg'); if (d && d.open) d.close(); root = null; } // plan data and category data are untouched
  window.ReMoveOut = Object.assign({ html, init, destroy }, api);
})();
