(function () {
  const A = ReAuth, esc = ReData.esc;
  const localNotice = 'Local account access. No real credentials required. Profiles and activity stay in this browser.';
  const label = value => String(value || '').replace(/^./, c => c.toUpperCase());
  const initials = p => p.initials || p.name.split(/\s+/).slice(0, 2).map(s => Array.from(s)[0]).join('').toUpperCase();
  const account = view => '#account' + (view ? '?view=' + view : '');
  const link = (href, text, cls = 'btn sec') => '<a class="' + cls + '" href="' + esc(href) + '">' + esc(text) + '</a>';
  const listingLink = id => '#exchange?item=' + encodeURIComponent(id);
  const date = value => {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-GB') : 'Date unavailable';
  };
  const safeNext = value => /^#(?:home|map|community|donate|exchange|move-out|account|impact)(?:\?[^#]*)?$/.test(value || '') ? value : '#account';
  const links = [['#account', 'My Account'], ['#exchange?tab=mine', 'My Listings'], [account('requests'), 'My Requests'],
    [account('saved'), 'Saved Items'], ['#move-out', 'Move-Out Planner'], [account('history'), 'My History'],
    ['#impact', 'My Impact'], [account('settings'), 'Account Settings']];
  let root, params, route, redraw;
  const error = value => { const node = root?.querySelector('[data-account-status]'); if (node) node.textContent = value; };
  function navigate(hash) {
    if (location.hash === hash) redraw();
    else location.hash = hash;
  }
  function nav() {
    const user = A.current();
    if (!user) return '<a class="ra-access ra-sign" href="#sign-in">' + ic('user') + '<span>Sign in</span></a>';
    const name = user.name?.trim() || 'My account';
    const avatar = '<span class="ra-avatar" aria-hidden="true">' + esc(initials({ ...user, name })) + '</span>';
    const profileMeta = [user.area, user.demo ? 'Fictional profile' : 'Local profile'].filter(Boolean).map(esc).join(' · ');
    const pending = A.requests().filter(r => r.ownerId === user.id && r.status === 'pending').length;
    return '<details class="ra-menu"><summary class="ra-access" aria-expanded="false" aria-label="' + esc(name + ' — account menu' + (pending ? ', ' + pending + ' incoming requests' : '')) +
      '">' + avatar + '<span class="ra-menu-name">' + esc(name) + '</span>' +
      (pending ? '<span class="ra-badge" aria-hidden="true">' + pending + '</span>' : '') + ic('chevron') + '</summary><div>' +
      '<div class="ra-menu-profile">' + avatar + '<div><strong>' + esc(name) + '</strong><p>' + profileMeta + '</p></div></div>' +
      links.map(([href, text]) => link(href, text, 'ra-menu-link')).join('') +
      link('#sign-in?switch=1', 'Switch Profile', 'ra-menu-link') +
      '<button class="ra-menu-link ra-menu-signout" type="button" data-sign-out>Sign Out</button></div></details>';
  }
  function profileForm(user) {
    return '<form class="ra-form card" data-form="' + (user ? 'edit' : 'create') + '"><label>Display name<input class="mp-in" name="name" required maxlength="50" value="' +
      esc(user?.name) + '"></label>' + (user ? '<p>Local identifier <strong>' + esc(user.handle) + '</strong></p>' :
      '<label>Local identifier<input class="mp-in" name="handle" autocomplete="off" required minlength="2" maxlength="32" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]{1,31}"></label><p class="dn-hint">Choose a short name for signing in, such as city-learner.</p>') +
      '<label>Neighbourhood<select name="area" class="mp-in"><option value="">Unspecified</option>' +
      A.areas.map(area => '<option' + (area === user?.area ? ' selected' : '') + '>' + esc(area) + '</option>').join('') +
      '</select></label><label>Profile description (optional)<textarea class="mp-in" rows="3" name="bio" maxlength="180">' +
      esc(user?.bio) + '</textarea></label><label>Avatar initials (optional)<input class="mp-in" name="initials" maxlength="3" value="' +
      esc(user?.initials) + '"></label><div><button class="btn" type="submit">' + (user ? 'Save profile' : 'Create account') + '</button></div></form>';
  }
  function access(register) {
    const next = safeNext(params.get('next'));
    const reasons = { request: 'Choose a local profile to request this item.', publish: 'Choose a local profile to publish or manage listings.',
      save: 'Choose a local profile to save this listing.', account: 'Choose a local profile to open your account.' };
    const reason = Object.hasOwn(reasons, params.get('reason')) ? reasons[params.get('reason')] : '';
    const user = A.current();
    const tiles = A.profiles().map(p => '<button class="ra-profile card" type="button" data-profile="' + esc(p.id) + '"' +
      (user?.id === p.id ? ' aria-current="true"' : '') + '><span class="ra-avatar">' + esc(initials(p)) + '</span><strong>' +
      esc(p.name) + (user?.id === p.id ? ' · Active' : '') + '</strong><span>' +
      esc([p.area, p.demo ? 'Fictional profile' : 'Local profile'].filter(Boolean).join(' · ')) +
      '</span>' + (p.demo ? '<small>' + esc(p.bio) + '</small>' : '') + '</button>').join('');
    return '<h1>' + (register ? 'Become part of the reuse network.' : params.has('switch') ? 'Switch profile' : 'Join the circular city.') +
      '</h1><p>' + (reason || 'Your items. Your community. Your impact.') + '</p><p class="dn-hint">' + localNotice + '</p>' +
      (register ? profileForm() : '<h2>Explore as a community member</h2><div class="ra-grid">' + tiles + '</div>' +
        '<form class="ra-form card" data-form="sign-in"><label>Display name or local identifier<input class="mp-in" name="identifier" required maxlength="50" autocomplete="off"></label>' +
        '<div><button class="btn" type="submit">Sign in</button></div></form>') +
      '<div class="rc-a">' + link((register ? '#sign-in' : '#register') + '?' + new URLSearchParams({ next }), register ? 'Back to sign in' : 'Create account') +
      '<button class="btn sec" type="button" data-guest>Continue as guest</button></div>';
  }
  function activity(user) {
    const transfers = A.transfers().map(record => ({ ...record, received: record.receiverId === user.id }));
    const legacy = A.storage.get('relaak.donations', []);
    const ids = new Set(transfers.filter(t => !t.received).flatMap(t => [t.listingId, t.plannerItemId]).filter(Boolean));
    if (Array.isArray(legacy)) for (const r of legacy) {
      if (!r || !Number.isInteger(r.count) || r.count < 1 || ids.has(r.listingId) || ids.has(r.plannerItemId)) continue;
      transfers.push({ ...r, title: r.title || catName(r.cat) || 'Household items', completedAt: r.date });
    }
    return transfers.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  }
  const sum = (records, test) => records.reduce((n, r) => n + (test(r) ? r.count : 0), 0);
  const count = key => { const values = A.storage.get(key, []); return Array.isArray(values) ? new Set(values.filter(s => typeof s === 'string')).size : 0; };
  function stats(pairs) {
    return '<dl class="ra-grid ra-stats">' + pairs.map(([key, n]) => '<div class="card"><dt>' + esc(key) +
      '</dt><dd>' + esc(n) + '</dd></div>').join('') + '</dl>';
  }
  function dashboard(user, records) {
    const listings = A.listings().filter(l => A.owns(l) && l.status !== 'redistributed').length;
    const pending = A.requests().filter(r => r.status === 'pending').length;
    const remaining = window.ReMoveOut?.remaining();
    return '<h1>Your circular life.</h1><div class="card ra-profile-summary"><span class="ra-avatar">' + esc(initials(user)) +
      '</span><div><h2>' + esc(user.name) + '</h2><p>' + esc(user.area || 'Neighbourhood unspecified') +
      (user.demo ? ' · Fictional profile' : '') + '</p>' + (user.bio ? '<p>' + esc(user.bio) + '</p>' : '') + '</div>' +
      link(account('settings'), user.demo ? 'Account settings' : 'Edit profile') + '</div>' +
      stats([['Active listings', listings], ['Saved items and places', count('relaak_exchange_saved') + count('relaak_community_saved_events') +
        count('relaak.saved.locations')], ['Pending requests', pending], ['Items redistributed', sum(records, r => !r.received)],
        ...(remaining == null ? [] : [['Move-out items remaining', remaining]])]) +
      '<div class="rc-a">' + links.slice(1).map(([href, text]) => link(href, text)).join('') + '</div>';
  }
  const listingThumb = listing => listing && window.ReExchange ? '<span class="ra-listing-thumb">' + ReExchange.photo(listing) + '</span>' : '';
  function requestView(user) {
    const outgoing = params.get('tab') === 'outgoing';
    const selected = A.requests().filter(r => outgoing ? r.requesterId === user.id : r.ownerId === user.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    const listings = new Map(A.listings().map(l => [l.id, l]));
    return '<h1>My Requests</h1><nav class="xc-tabs" aria-label="Request direction"><a href="#account?view=requests"' +
      (!outgoing ? ' aria-current="page"' : '') + '>Incoming requests</a><a href="#account?view=requests&tab=outgoing"' +
      (outgoing ? ' aria-current="page"' : '') + '>Outgoing requests</a></nav>' +
      (selected.length ? selected.map(r => {
        const l = listings.get(r.listingId), other = A.profile(outgoing ? r.ownerId : r.requesterId);
        const actions = (action, text) => '<button class="btn' + (action === 'accept' || action === 'complete' ? '' : ' sec') + '" type="button" data-transition="' + action +
          '" data-id="' + esc(r.id) + '">' + text + '</button>';
        const opened = l && other && ['pending', 'accepted'].includes(r.status);
        return '<article class="card ra-request">' + listingThumb(l) + '<p class="tag">' + esc(label(r.status)) + '</p><h2>' +
          esc(l?.title || r.title || 'Unavailable item') + '</h2><p>' + (outgoing ? 'To ' : 'From ') +
          esc(other?.name || 'Unavailable profile') + ' · ' + date(r.createdAt) + '</p>' +
          (r.collection ? '<p>' + esc(r.collection) + '</p>' : '') + (r.message ? '<p>' + esc(r.message) + '</p>' : '') +
          '<div class="rc-a">' + (l ? link(listingLink(l.id), 'View listing') : '<span>Listing unavailable</span>') +
          (opened && !outgoing && r.status === 'pending' && l.status === 'available' ? actions('accept', 'Accept') : '') +
          (opened && !outgoing && r.status === 'pending' ? actions('decline', 'Decline') : '') +
          (opened && !outgoing && r.status === 'accepted' ? actions('complete', 'Confirm redistribution') : '') +
          (opened ? actions('cancel', 'Cancel request') : '') + '</div></article>';
      }).join('') : '<p class="mp-msg">' + (outgoing ? 'No outgoing requests yet. Find a useful item in Community Exchange.' :
        'No incoming requests yet. Requests from other profiles will appear here.') + '</p>');
  }
  function history(records, impact) {
    if (impact) return '<h1>My Impact</h1><p>Item counts from completed local records. Exchange activity represents local simulation.</p>' +
      stats([['Items given a second life', sum(records, r => !r.received)], ['Items donated', sum(records, r => !r.received && /donat/i.test(r.method))],
        ['Items exchanged and given', sum(records, r => !r.received && /exchange/i.test(r.method))],
        ['Items received', sum(records, r => r.received)], ['Completed activities', records.length]]) +
      link(account('history'), 'View history');
    const listings = new Map(A.listings().map(l => [l.id, l]));
    const rows = records.map(r => '<li class="card" data-history-type="' + (r.received ? 'received' : /donat/i.test(r.method) ? 'donated' : 'given') +
      '">' + listingThumb(listings.get(r.listingId)) + '<h2>' + esc(r.title || 'Household items') + '</h2><p>' + (r.received ? 'Received' : 'Given') + ' · ' +
      esc(r.count) + ' · ' + esc(catName(r.cat) || r.cat) + ' · ' + esc(r.method) + ' · ' + date(r.completedAt) +
      '</p><p class="dn-hint">' + (r.simulation ? 'Completed local simulation' : 'Completed · Self-reported') + '</p></li>').join('');
    return '<h1>My History</h1>' + (rows ? '<label>Show history<select class="mp-in ra-history-filter" data-history-filter>' +
      '<option value="">All activity</option><option value="given">Given</option><option value="received">Received</option><option value="donated">Donated</option></select></label>' +
      '<ul class="mp-list">' + rows + '</ul><p class="mp-msg" data-no-history hidden>No activity matches this filter.</p>' :
      '<p class="mp-msg">No redistribution history yet. Completed transfers will appear here.</p>');
  }
  function settings(user) {
    return '<h1>Account Settings</h1><p>' + localNotice + ' Anyone with access to this browser can switch profiles.</p>' +
      (user.demo ? '<p class="mp-msg">This fictional profile can be restored using the demonstration reset.</p>' : profileForm(user)) +
      '<h2>Local data</h2><div class="rc-a">' +
      (user.demo ? '' : '<button class="btn sec" type="button" data-confirm="import">Import guest data</button>' +
        '<button class="btn sec danger" type="button" data-confirm="delete">Delete this profile</button>') +
      '<button class="btn sec" type="button" data-confirm="reset">Reset demonstration data</button></div>';
  }
  function savedView() {
    return '<h1>Saved Items</h1>' + stats([['Exchange listings', count('relaak_exchange_saved')], ['Community events', count('relaak_community_saved_events')],
      ['Reuse locations', count('relaak.saved.locations')]]) + '<div class="rc-a">' +
      link('#exchange?tab=saved', 'Saved listings') + link('#community?view=saved', 'Saved events') + link('#map?saved=1', 'Saved reuse locations') + '</div>';
  }
  function confirmation(action, requestId) {
    const messages = {
      complete: ['Confirm redistribution', 'Confirm that the whole listing was handed over. Both local profiles will see this completed transfer.'],
      import: ['Import guest data', 'Copy guest saves, donation history and planner data into your profile, and claim unassigned legacy listings. The original guest data is retained.'],
      delete: ['Delete this profile', 'Remove this profile, its saves, planner and history. Listings will be withdrawn and requests removed. Other profiles retain applicable completed transfers.'],
      reset: ['Reset demonstration data', 'Restore Emma, Lucas and Sofia to their original listings. Changes, requests and personal activity for these fictional profiles will be reset. Other profiles keep their own listings and personal data.']
    };
    const [title, body] = messages[action];
    const dialog = root.querySelector('dialog');
    dialog.innerHTML = '<div class="xc-dc"><h2 id="ra-confirm">' + title + '</h2><p>' + body +
      '</p><div class="rc-a"><button autofocus class="btn sec" data-close type="button">Cancel</button>' +
      '<button class="btn' + (action === 'delete' || action === 'reset' ? ' sec danger' : '') + '" type="button" data-run="' + action + '" data-id="' + esc(requestId) + '">' + title + '</button></div></div>';
    dialog.showModal();
  }
  function draw() {
    const user = A.current(), view = route === 'impact' ? 'impact' : params.get('view');
    let markup;
    if (route === 'sign-in' || route === 'register') markup = access(route === 'register');
    else if (!user) markup = '<h1>' + (view === 'impact' ? 'My Impact' : 'My Account') + '</h1><p>Choose a local profile to see your personal activity.</p>' +
      link(A.signInLink(location.hash || '#account', 'account'), 'Sign in', 'btn');
    else if (view === 'requests') markup = requestView(user);
    else if (view === 'saved') markup = savedView();
    else if (view === 'history' || view === 'impact') markup = history(activity(user), view === 'impact');
    else if (view === 'settings') markup = settings(user);
    else markup = dashboard(user, activity(user));
    root.innerHTML = (user && !['sign-in', 'register'].includes(route) && (view || route === 'impact') ?
      '<p>' + link('#account', '← My Account', 'lnk') + '</p>' : '') +
      '<p class="mp-msg" role="status" data-account-status>' + (A.sessionOnly() ? 'This session will last until you refresh.' : '') +
      '</p>' + markup + '<dialog class="xc-dlg" aria-labelledby="ra-confirm"></dialog>';
  }
  function afterAccess(result) {
    if (result !== true) { error(result); return; }
    navigate(safeNext(params.get('next')));
  }
  function click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (d.profile) return afterAccess(A.signIn(d.profile));
    if ('guest' in d) { A.signIn(''); return navigate('#home'); }
    if ('close' in d) return root.querySelector('dialog').close();
    if (d.confirm) return confirmation(d.confirm);
    if (d.transition === 'complete') return confirmation('complete', d.id);
    if (d.transition) {
      const result = A.transition(d.id, d.transition);
      if (result === true) { draw(); error('Request updated.'); } else error(result);
    }
    if (d.run) {
      root.querySelector('dialog').close();
      const result = d.run === 'complete' ? A.transition(d.id, 'complete') :
        d.run === 'reset' ? A.reset() : d.run === 'delete' ? A.deleteProfile() : A.importGuest();
      if (result !== true) { error(result); return; }
      if (d.run === 'delete') return navigate('#home');
      draw();
      error(d.run === 'complete' ? 'Redistribution recorded.' : d.run === 'reset' ? 'Demonstration data restored.' : 'Guest data imported.');
    }
  }
  function submit(event) {
    const form = event.target;
    if (!form.matches('[data-form]')) return;
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    if (form.dataset.form === 'create') return afterAccess(A.create(values));
    if (form.dataset.form === 'edit') {
      const result = A.edit(values);
      if (result === true) { redraw(); error('Profile saved.'); } else error(result);
      return;
    }
    const id = values.identifier.trim().toLowerCase(), profiles = A.profiles();
    const exact = profiles.find(p => p.handle === id);
    const matches = profiles.filter(p => p.name.toLowerCase() === id);
    afterAccess(exact || matches.length === 1 ? A.signIn((exact || matches[0]).id) : 'Choose a profile below or enter its unique local identifier.');
  }
  function init(container, target, query, render) {
    route = target;
    params = query;
    redraw = render;
    container.innerHTML = '<div class="wrap ra"></div>';
    root = container.querySelector('.ra');
    draw();
    root.addEventListener('click', click);
    root.addEventListener('submit', submit);
    root.addEventListener('change', event => {
      if (!event.target.matches('[data-history-filter]')) return;
      const filter = event.target.value, rows = [...root.querySelectorAll('[data-history-type]')];
      rows.forEach(row => { row.hidden = Boolean(filter && row.dataset.historyType !== filter); });
      root.querySelector('[data-no-history]').hidden = rows.some(row => !row.hidden);
    });
  }
  window.ReAccount = { init, nav, destroy() { root = null; } };
})();
