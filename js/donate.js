/* ReLaak Phase 03 — item-first Donation Finder. Exposes window.ReDonate {html, init, destroy}. */
(function () {
  const WK = 'relaak.wizard', RK = 'relaak.donations';
  const STEPS = ['Choose your item', 'Item details', 'Find a match', 'Pass it on'];
  const KW = { mug: 'kitchenware', cup: 'kitchenware', plate: 'kitchenware', bowl: 'kitchenware', pan: 'kitchenware', pot: 'kitchenware', cutlery: 'kitchenware', glass: 'kitchenware', book: 'books', textbook: 'books', notebook: 'books', lamp: 'home-decor', vase: 'home-decor', frame: 'home-decor', charger: 'electronics', cable: 'electronics', kettle: 'electronics', toaster: 'electronics', shirt: 'textiles', jacket: 'textiles', towel: 'textiles', bedding: 'textiles', chair: 'furniture', table: 'furniture', shelf: 'furniture', stool: 'furniture' };
  const COND = [['like-new', 'Like new', 'Barely used'], ['good', 'Good', 'Fully usable'], ['fair', 'Fair', 'Visible signs of use'], ['broken', 'Broken or unusable', '']];
  const QTY = [['1', '1 item'], ['2-5', '2–5 items'], ['6-10', '6–10 items'], ['10+', 'More than 10 items']];
  const TRANS = [['walking', 'Walking'], ['bicycle', 'Bicycle'], ['public', 'Public transport'], ['car', 'Car'], ['collection', 'I need collection']];
  const CHECK = ['Make sure your items are clean and usable.', 'Confirm that the organization accepts your items.', 'Check opening hours before visiting.', 'Pack your items safely.', 'Arrange transportation.', 'Pass your items on.'];
  const FAQ = [['What can I donate?', 'Clean, usable household items may be suitable for redistribution, but what is accepted depends on each receiving organization.'], ['Do all second-hand shops accept donations?', 'No. Acceptance policies differ, so confirm with the shop before visiting.'], ['Can I donate broken items?', 'Ordinary donation services may not accept broken items. Repair or appropriate recycling may be better options.'], ['Can someone collect my items?', 'Collection depends on the organization and must be confirmed with them.'], ['What if I cannot find a suitable donation location?', 'Check other reuse opportunities, community redistribution and appropriate local services.'], ['Is ReLaak an official donation organization?', 'No. ReLaak helps people discover and understand local reuse opportunities. It does not receive donations.']];
  const fresh = () => ({ step: 0, cat: '', name: '', cond: '', qty: '', transport: '', notes: '', unv: true, sort: 'rec', choice: '', checks: [], recId: '' });
  let st, root, cats, data, user, loading, gone, mo = null;
  const esc = s => ReData.esc(s), $ = id => root.querySelector('#' + id);
  const store = ReAuth.storage;
  const records = () => { const items = store.get(RK, []); return Array.isArray(items) ? items.filter(r => r && typeof r.id === 'string') : []; };
  const save = () => store.set(WK, st);
  const cat = id => cats.find(c => c[0] === id);
  const catName = id => (cat(id) || [, 'Item'])[1];

  function html() {
    return `<div class="wrap dn"><div class="head" style="margin:32px 0 20px"><span class="pill">${ic('pin', 'width:16px;height:16px')}The Hague</span><h1 style="font-size:clamp(30px,5vw,46px);font-weight:800;margin-top:14px">Find where to donate.</h1><p id="mo-back"></p><p style="color:var(--muted);margin-top:10px">Give your unwanted household items a second life. Find suitable local reuse opportunities in just a few simple steps.</p></div>
<div class="dn-grid"><div><ol id="prog" class="prog" aria-label="Progress"></ol><section class="card dn-main" id="wz" aria-label="Donation wizard"></section></div><aside id="sum" class="card dn-sum" aria-label="Your donation summary"></aside></div>
<p id="live" class="sr" role="status" aria-live="polite"></p>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Other ways to give items a second life</h2><div class="grid g3" style="margin-top:16px">
<a class="card" href="#map"><h3 style="font-size:18px">Explore the reuse map</h3><p style="color:var(--muted);font-size:15px">Browse reuse locations and contact a second-hand shop to confirm what it accepts.</p></a>
<a class="card" href="#exchange"><h3 style="font-size:18px">Community Exchange</h3><p style="color:var(--muted);font-size:15px">Offer items to people nearby. Your listing is saved on this device and no message is sent.</p></a>
<a class="card" href="#move-out"><h3 style="font-size:18px">Moving out?</h3><p style="color:var(--muted);font-size:15px">The Move-Out Planner helps you organise many items before moving day.</p></a></div>
<p style="color:var(--muted);font-size:15px;margin-top:14px">Broken items: ordinary donation services may not accept them. Consider repair or appropriate recycling; check with your municipal waste service. Check your municipality’s guidance.</p></section>
<section class="dn-sec"><h2 class="t" style="font-size:28px">Frequently asked questions</h2><div style="margin-top:16px">${FAQ.map(q => `<details class="faq"><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('')}</div></section></div>`;
  }

  const rad = (k, opts) => `<div class="dn-opts">${opts.map(([v, l, s]) => `<label class="dc${st[k] === v ? ' sel' : ''}"><input class="sr" type="radio" name="${k}" data-k="${k}" value="${v}"${st[k] === v ? ' checked' : ''}><span class="dc-t"><b>${l}</b>${s ? `<small>${s}</small>` : ''}</span><span class="dc-ck">${ic('check')}</span></label>`).join('')}</div>`;
  const valid = () => st.step === 0 ? !!st.cat : st.step === 1 ? !!(st.cond && st.qty && st.transport) : st.step === 2 ? !!st.choice : false;
  const nav = () => `<div class="dn-nav">${st.step > 0 ? '<button class="btn sec" data-back type="button">Back</button>' : '<span></span>'}${st.step < 3 ? `<button class="btn" id="next" data-next type="button"${valid() ? '' : ' disabled'}>Continue ${ic('arrow')}</button>` : ''}</div>`;

  function step0() {
    return `<h2 tabindex="-1">What would you like to donate?</h2><p class="dn-p">Choose the category that best describes the household item you no longer need.</p>
<fieldset class="dn-fs"><legend class="sr">Item category</legend><div class="dn-cats">${cats.map(c => `<label class="dc dcat${st.cat === c[0] ? ' sel' : ''}"><input class="sr" type="radio" name="cat" data-k="cat" value="${c[0]}"${st.cat === c[0] ? ' checked' : ''}><span class="ic">${ic(c[2])}</span><span class="dc-t"><b>${esc(c[1])}</b><small>${esc(c[3])}</small></span><span class="dc-ck">${ic('check')}</span></label>`).join('')}</div></fieldset>
<label class="dn-l" for="nm">Optional: describe your item in your own words</label><input id="nm" class="mp-in" data-k="name" value="${esc(st.name)}" placeholder="e.g. Coffee mug, desk lamp, frying pan" maxlength="80" autocomplete="off"><p id="sug" class="dn-sug"></p>${nav()}`;
  }
  function step1() {
    return `<h2 tabindex="-1">Tell us about your item.</h2><p class="dn-p">Category: <b>${esc(catName(st.cat))}</b> <button class="lnk" data-go="0" type="button">Change</button></p>
<label class="dn-l" for="nm">Item name (optional)</label><input id="nm" class="mp-in" data-k="name" value="${esc(st.name)}" maxlength="80">
<fieldset class="dn-fs"><legend>Item condition</legend>${rad('cond', COND)}</fieldset>
<div id="brk" class="mp-msg">${st.cond === 'broken' ? 'Ordinary donation services may not accept broken or unusable items. We will only show places that explicitly accept them, and you may prefer repair or appropriate recycling.' : ''}</div>
<fieldset class="dn-fs"><legend>Quantity</legend>${rad('qty', QTY)}</fieldset>
<fieldset class="dn-fs"><legend>Transport preference</legend>${rad('transport', TRANS)}</fieldset>
<label class="dn-l" for="nt">Additional notes (optional)</label><textarea id="nt" class="mp-in" data-k="notes" rows="2" maxlength="200" placeholder="Two ceramic mugs and a small frying pan.">${esc(st.notes)}</textarea><p class="dn-hint">Please don’t enter personal details, phone numbers or home addresses.</p>${nav()}`;
  }

  // Transparent rules: verified acceptance first; unknown shown separately; explicit rejections excluded.
  function match() {
    const broken = st.cond === 'broken', A = [], B = [];
    data.locs.forEach(l => {
      if (l.rejected.includes(st.cat)) return;
      const accepts = l.items.includes(st.cat);
      if (broken) { if (!l.acceptsBroken) return; (l.verified ? A : B).push({ l, why: [l.verified ? 'Accepts broken items for repair or processing' : 'Listed as accepting broken items, not yet verified'] }); return; }
      const why = [];
      if (accepts && l.verified) { why.push('Accepts ' + catName(st.cat).toLowerCase()); A.push({ l, why }); }
      else { why.push(accepts ? `Listed as accepting ${catName(st.cat).toLowerCase()}, not yet verified` : 'Donation acceptance not yet verified'); B.push({ l, why }); }
    });
    const col = st.transport === 'collection';
    [A, B].forEach(g => g.forEach(x => { if (col && x.l.collection && x.l.verified) x.why.push('Collection service available'); if (g === B) x.why.push('Contact before visiting'); }));
    const cmp = (a, b) => st.sort === 'near' && user ? a.l.d - b.l.d : st.sort === 'alpha' ? a.l.name.localeCompare(b.l.name) : (col ? (b.l.collection - a.l.collection) : 0) || a.l.name.localeCompare(b.l.name);
    if (user) data.locs.forEach(l => { l.d = km(l); });
    return { A: A.sort(cmp), B: st.unv ? B.sort(cmp) : [] };
  }
  function km(l) {
    const r = x => x * Math.PI / 180, h = Math.sin(r(l.ll.lat - user.lat) / 2) ** 2 + Math.cos(r(user.lat)) * Math.cos(r(l.ll.lat)) * Math.sin(r(l.ll.lng - user.lng) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  const dTxt = l => user ? `${l.d < 1 ? Math.round(l.d * 1000) + ' m' : l.d.toFixed(1) + ' km'} straight-line` : '';
  function card(x, ok) {
    const l = x.l, T = ReMap.TYPES[l.type];
    return `<article class="rc ${ok ? 'ok' : ''}"><h4>${esc(l.name)}</h4><p class="rc-s">${T.label}${l.address ? ' · ' + esc([l.address, l.postcode].filter(Boolean).join(', ')) : ''}${user ? ' · ' + dTxt(l) : ''}</p>
<ul class="rc-why">${x.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
<p class="rc-s">${ok ? 'Verified' + (l.lastVerified ? ' on ' + esc(l.lastVerified) : '') : 'Not verified'}</p>
<details><summary>View donation details</summary><p><b>Accepted items:</b> ${l.items.length ? l.items.map(i => esc(catName(i))).join(', ') : 'Not yet verified.'}</p><p><b>Opening hours:</b> ${esc(l.hours) || 'Opening hours not available.'}</p><p>${esc(l.instructions) || 'No donation instructions available.'}</p></details>
<div class="rc-a"><button class="btn sm2" data-pick="${esc(l.id)}" type="button">Use this option</button>${mo ? `<button class="btn sec sm2" data-addmo="${esc(l.id)}" type="button">Add to my move-out plan</button>` : ''}<a class="btn sec sm2" href="#map?loc=${encodeURIComponent(l.id)}&cat=${st.cat}">View on map</a><a class="lnk" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${l.ll.lat},${l.ll.lng}">Get directions</a>${l.website ? `<a class="lnk" target="_blank" rel="noopener" href="${esc(l.website)}">Visit website</a>` : ''}</div></article>`;
  }
  function results() {
    const el = $('res'); if (!el) return;
    const gen = '<button class="btn sec" data-act="general" type="button">Continue with general guidance</button> <a class="btn sec" href="#map">Open the reuse map</a>' + (st.cond === 'broken' ? '' : ' <button class="btn sec" data-act="exch" type="button">Offer it on Community Exchange</button>');
    if (loading || !data) { el.innerHTML = '<p class="mp-msg" role="status">Loading locations…</p>'; return; }
    if (data.state === 'error') { el.innerHTML = `<p class="mp-msg">We couldn’t load location data. Check your connection and try again.</p><button class="btn sec" data-act="retry" type="button">Try again</button>`; return; }
    if (data.state === 'invalid') { el.innerHTML = `<p class="mp-msg">The location data could not be read.</p><div class="rc-a">${gen}</div>`; return; }
    if (data.state !== 'ok') { el.innerHTML = `<p class="mp-msg">Verified donation locations are currently being prepared. You can still explore general reuse options and prepare your items for redistribution.</p><div class="rc-a">${gen}</div>`; return; }
    const { A, B } = match();
    el.innerHTML = `<p class="mp-count" aria-live="polite">${A.length} with verified acceptance · ${B.length} to confirm</p>
${A.length ? '<h3 class="dn-h3">Verified for your item</h3>' + A.map(x => card(x, true)).join('') : ''}
${B.length ? '<h3 class="dn-h3">Acceptance not yet verified</h3>' + B.map(x => card(x, false)).join('') : ''}
${A.length + B.length ? '' : '<p class="mp-msg">No matching locations were found for these details.</p>'}
${st.transport === 'collection' && !A.some(x => x.l.collection) ? '<p class="mp-msg">No verified collection service was found in the data. Ask organizations directly.</p>' : ''}
<div class="rc-a" style="margin-top:12px">${gen}</div>`;
  }
  function step2() {
    return `<h2 tabindex="-1">Find a new home for your items.</h2><p class="dn-p">${summaryLine()} <button class="lnk" data-go="1" type="button">Edit</button></p>
<div class="dn-ctl"><label>Sort <select class="mp-in" data-k="sort"><option value="rec"${st.sort === 'rec' ? ' selected' : ''}>Recommended</option><option value="near"${st.sort === 'near' ? ' selected' : ''}${user ? '' : ' disabled'}>Nearest first${user ? '' : ' (needs your location)'}</option><option value="alpha"${st.sort === 'alpha' ? ' selected' : ''}>Alphabetical</option></select></label>
<label class="mp-chk"><input type="checkbox" data-k="unv"${st.unv ? ' checked' : ''}> Include locations with unverified acceptance</label><button class="btn sec" data-act="geo" type="button">Use my location</button></div><p id="gmsg" class="dn-hint" role="status"></p>
<div id="res"></div><aside class="card cb-related" id="related-events" hidden></aside>${nav()}`;
  }
  const summaryLine = () => `${esc(catName(st.cat))}${st.name ? ' — ' + esc(st.name) : ''}, ${(COND.find(c => c[0] === st.cond) || [, 'condition not set'])[1].toLowerCase()}, ${(QTY.find(c => c[0] === st.qty) || [, ''])[1]}, ${(TRANS.find(c => c[0] === st.transport) || [, ''])[1].toLowerCase()}.`;

  function step3() {
    const l = st.choice !== 'general' && data && data.locs.find(x => String(x.id) === st.choice);
    const trans = st.transport === 'collection' ? 'You asked for collection. Collection depends on the organization and must be confirmed with them.' : `You prefer: ${(TRANS.find(t => t[0] === st.transport) || [, ''])[1].toLowerCase()}. ReLaak does not provide travel times, so check your route before leaving.`;
    const plan = l ? `<div class="rc ok"><h4>${esc(l.name)}</h4><p class="rc-s">${esc([l.address, l.postcode].filter(Boolean).join(', ')) || 'Address not available.'}</p><p><b>Accepted items:</b> ${l.items.length ? l.items.map(i => esc(catName(i))).join(', ') : 'Not yet verified.'}</p><p><b>Opening hours:</b> ${esc(l.hours) || 'Opening hours not available.'}</p><p>${esc(l.instructions) || 'No donation instructions available. Contact the organization before visiting.'}</p><div class="rc-a"><a class="btn sec sm2" href="#map?loc=${encodeURIComponent(l.id)}&cat=${st.cat}">View on map</a><a class="lnk" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${l.ll.lat},${l.ll.lng}">Get directions</a></div></div>`
      : '<p class="mp-msg">No specific organization selected. Explore the <a href="#map">reuse map</a>, contact a second-hand shop to confirm what it accepts, or check Community Exchange.</p>';
    const recs = records();
    return `<h2 tabindex="-1">You’re ready for the next step.</h2><p class="dn-p">${summaryLine()}</p>${plan}<p class="dn-p">${trans}</p>
<fieldset class="dn-fs"><legend>Preparation checklist</legend>${CHECK.map((c, i) => `<label class="mp-chk"><input type="checkbox" data-chk="${i}"${st.checks.includes(i) ? ' checked' : ''}> ${c}</label>`).join('')}</fieldset>
<p class="dn-hint">Progress is saved on this device. Ticking the checklist does not record a donation.</p>
<div class="card" style="margin-top:16px"><h3 style="font-size:18px">After you’ve passed your items on</h3>${st.recId ? '<p class="mp-msg">Recorded on this device. To change it, edit or delete it below.</p>' : `<div class="dn-form"><label>Items actually donated<input id="rn" class="mp-in" type="number" min="1" max="999" value="1"></label>
<label>Method<select id="rm" class="mp-in"><option>Donated to an organization</option><option>Given to another person</option><option>Other</option></select></label>
<label>Date<input id="rd" class="mp-in" type="date" value="${new Date().toISOString().slice(0, 10)}"></label></div>
<label class="mp-chk"><input type="checkbox" id="rc"> I confirm my items were successfully handed over</label><button class="btn" id="rb" data-act="record" type="button" disabled>I have donated my items</button>`}
<p class="dn-hint">Records are stored only on this device, are self-reported and are not independently verified.</p>
${recs.length ? `<ul class="mp-list">${recs.map(r => `<li class="rec"><span>${esc(catName(r.cat))} · ${esc(r.method)} · ${esc(r.date)}</span><input class="mp-in" style="width:80px" type="number" min="1" max="999" value="${+r.count || 1}" data-rec="${esc(r.id)}" aria-label="Items donated"><button class="btn sec sm2" data-del="${esc(r.id)}" type="button">Delete</button></li>`).join('')}</ul>` : ''}</div>${nav()}`;
  }

  function render(focus) {
    if (gone) return;
    $('prog').innerHTML = STEPS.map((s, i) => `<li><button type="button" class="pstep${i === st.step ? ' act' : ''}${i < st.step ? ' done' : ''}" ${i < st.step ? `data-go="${i}"` : 'disabled'} ${i === st.step ? 'aria-current="step"' : ''}><span class="pn">${i < st.step ? ic('check') : i + 1}</span><span class="pl">${s}</span></button></li>`).join('');
    $('wz').innerHTML = [step0, step1, step2, step3][st.step]();
    $('sum').innerHTML = `<h3 style="font-size:17px">Your donation</h3>${st.cat ? `<p style="font-size:15px;margin:8px 0">${summaryLine()}</p>` : '<p style="font-size:15px;color:var(--muted)">Choose a category to begin.</p>'}<p class="dn-hint">Your answers are saved on this device only.</p><button class="btn sec sm2" data-act="restart" type="button">Start again</button>`;
    const bk = $('mo-back'); if (bk) bk.innerHTML = mo ? '<a class="lnk" href="#move-out">← Back to my move-out plan</a>' : '';
    if (st.step === 0) sug();
    if (st.step === 2) {
      results();
      if (!data && !loading) fetchData();
      window.ReCommunity?.related($('related-events'), st.cond === 'broken' ? 'repair' : 'donate', st.cat);
    }
    save();
    if (focus) { const h = $('wz').querySelector('h2'); h && h.focus(); $('live').textContent = `Step ${st.step + 1} of 4: ${STEPS[st.step]}`; }
  }
  function fetchData(force) {
    const view = root;
    loading = true; results();
    ReData.loadLocations(cats, force).then(r => { if (view !== root || gone) return; data = r; loading = false; render(); });
  }
  function sug() {
    const el = $('sug'); if (!el) return;
    const w = st.name.toLowerCase().split(/[^a-z]+/).map(x => x.replace(/s$/, '')).find(x => KW[x]);
    const c = w && KW[w];
    el.innerHTML = c && c !== st.cat ? `Looks like <b>${esc(catName(c))}</b>? <button class="lnk" data-act="usecat" data-v="${c}" type="button">Use this category</button> <span class="dn-hint">(keyword match, you can change it)</span>` : '';
  }
  const go = n => { st.step = n; render(true); root.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  function onClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go != null) return go(+t.dataset.go);
    if ('next' in t.dataset) return valid() && go(st.step + 1);
    if ('back' in t.dataset) return go(st.step - 1);
    if (t.dataset.addmo) { const l = data && data.locs.find(x => String(x.id) === t.dataset.addmo); if (l && ReMoveOut.linkLocation(mo, l.id, l.name)) { $('live').textContent = 'Added to your move-out plan.'; t.textContent = 'Added to plan'; t.disabled = true; } return; }
    if (t.dataset.pick) { st.choice = t.dataset.pick; return go(3); }
    if (t.dataset.del) { store.set(RK, records().filter(r => r.id !== t.dataset.del)); if (st.recId === t.dataset.del) st.recId = ''; return render(); }
    const a = t.dataset.act;
    if (a === 'usecat') { st.cat = t.dataset.v; st.choice = ''; render(); }
    else if (a === 'exch') { // hand the answers over to the Give-an-item form
      const q = { '1': 1, '2-5': 2, '6-10': 6, '10+': 11 }[st.qty] || 1;
      store.set('relaak.prefill', { title: st.name, category: st.cat, condition: st.cond === 'like-new' || st.cond === 'good' || st.cond === 'fair' ? st.cond : '', quantity: q, description: st.notes });
      location.hash = '#exchange?action=create&prefill=1';
    }
    else if (a === 'general') { st.choice = 'general'; go(3); }
    else if (a === 'retry') fetchData(true);
    else if (a === 'restart') { store.del(WK); st = fresh(); render(true); }
    else if (a === 'geo') {
      if (!navigator.geolocation) return void ($('gmsg').textContent = 'Location is not available in this browser.');
      const view = root;
      navigator.geolocation.getCurrentPosition(p => { if (gone || view !== root || !$('gmsg')) return; user = { lat: p.coords.latitude, lng: p.coords.longitude }; st.sort = 'near'; render(); }, () => { if (!gone && view === root && $('gmsg')) $('gmsg').textContent = 'Location permission was denied or unavailable. You can still use the finder.'; }, { timeout: 10000 });
    } else if (a === 'record') {
      if (st.recId) return;
      const n = Math.max(1, Math.min(999, parseInt($('rn').value, 10) || 0)), id = 'r' + Date.now();
      if (!$('rc').checked || !n) return;
      if (!store.set(RK, records().concat({ id, count: n, cat: st.cat, method: $('rm').value, date: $('rd').value }))) {
        let notice = $('record-error');
        if (!notice) { notice = document.createElement('p'); notice.id = 'record-error'; notice.className = 'mp-msg'; notice.setAttribute('role', 'alert'); $('rb').after(notice); }
        notice.textContent = 'Could not save your transfer on this device.';
        return;
      }
      st.recId = id; render(true);
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'rc') return void ($('rb').disabled = !t.checked);
    if (t.dataset.chk != null) { const i = +t.dataset.chk; st.checks = t.checked ? [...new Set([...st.checks, i])] : st.checks.filter(x => x !== i); return save(); }
    if (t.dataset.rec) { const n = Math.max(1, Math.min(999, parseInt(t.value, 10) || 1)); return store.set(RK, records().map(r => r.id === t.dataset.rec ? { ...r, count: n } : r)); }
    const k = t.dataset.k; if (!k) return;
    if (t.type === 'radio') {
      st[k] = t.value; st.choice = '';
      root.querySelectorAll(`input[name=${k}]`).forEach(i => i.closest('.dc').classList.toggle('sel', i.checked));
      const b = $('brk'); if (b && k === 'cond') b.textContent = t.value === 'broken' ? 'Ordinary donation services may not accept broken or unusable items. We will only show places that explicitly accept them, and you may prefer repair or appropriate recycling.' : '';
    } else if (t.type === 'checkbox') { st[k] = t.checked; return (results(), save()); }
    else if (t.tagName === 'SELECT') { st[k] = t.value; return (results(), save()); }
    else { st[k] = t.value; if (k === 'name') sug(); }
    const nx = $('next'); if (nx) nx.disabled = !valid();
    $('sum').querySelector('p') && ($('sum').querySelector('p').innerHTML = st.cat ? summaryLine() : '');
    save();
  }

  function init(container, CATS, opts) {
    cats = CATS; gone = false; data = null; loading = false; user = null; root = container.querySelector('.dn');
    const s = store.get(WK, null); st = Object.assign(fresh(), s && typeof s === 'object' ? s : {});
    if (!(Number.isInteger(st.step) && st.step >= 0 && st.step <= 3) || (st.step > 0 && !st.cat)) st.step = 0;
    if (typeof st.name !== 'string') st.name = '';
    if (!Array.isArray(st.checks)) st.checks = [];
    if (opts && opts.cat && cat(opts.cat)) { st = Object.assign(fresh(), { cat: opts.cat }); }
    mo = null;
    if (opts && opts.mo && window.ReMoveOut) { // arriving from the Move-Out Planner: prefill from the planner item
      const it = ReMoveOut.getItem(opts.mo);
      if (it) { mo = it.id; st = Object.assign(fresh(), { cat: cat(it.category) ? it.category : st.cat, name: it.title, cond: it.condition === 'not-suitable' ? 'broken' : it.condition, qty: it.quantity === 1 ? '1' : it.quantity <= 5 ? '2-5' : it.quantity <= 10 ? '6-10' : '10+', notes: it.description.slice(0, 200) }); st.step = st.cat ? 1 : 0; }
    } // arriving from a Home Page category card
    root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onInput);
    render();
  }
  function destroy() { gone = true; root = st = data = null; } // root's listeners die with its DOM; late fetches are ignored via `gone`
  window.ReDonate = { html, init, destroy };
})();
