(function () {
  const { esc, safeUrl } = ReData;
  const zone = 'Europe/Amsterdam';
  const storageKey = 'relaak_community_saved_events';
  const categories = {
    repair: ['Repair workshops', 'rep'], furniture: ['Free furniture markets', 'arm'],
    swap: ['Swap events', 'rec'], university: ['University initiatives', 'book'],
    donation: ['Donation campaigns', 'pkg'], upcycling: ['Upcycling workshops', 'ut'],
    community: ['Community events', 'users'], education: ['Circular economy education', 'book']
  };
  const costs = { free: 'Free', contribution: 'Voluntary contribution', paid: 'Paid', unknown: 'Cost not specified' };
  const dateFormat = options => new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options });
  const isoDayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const clock = dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fullDate = dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dayBlock = dateFormat({ day: '2-digit', month: 'short' });
  const weekday = dateFormat({ weekday: 'short' });
  let request, active;

  function localDay(ms) {
    const parts = Object.fromEntries(isoDayFormat.formatToParts(ms).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
  const stamp = value => typeof value === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
  const href = e => '#community?event=' + encodeURIComponent(e.id);
  const external = (url, label, cls = 'lnk') => safeUrl(url) ? '<a class="' + cls + '" href="' + esc(safeUrl(url)) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : '';
  const locationText = e => [e.venue, e.address, e.postcode, e.city].filter(Boolean).join(', ');

  function load() {
    if (!request) request = ReData.loadJSON('./data/events.json').then(data => {
      if (data?.schemaVersion !== 1 || !Array.isArray(data.events)) throw new Error('Invalid event dataset');
      const ids = new Set();
      return data.events.filter(e => e?.publicationStatus !== 'draft').map(e => {
        if (!e || !/^[a-z0-9][a-z0-9-]*$/.test(e.id) || ids.has(e.id) ||
            typeof e.title !== 'string' || !e.title.trim() || typeof e.description !== 'string' ||
            !Object.hasOwn(categories, e.category) || !safeUrl(e.sourceUrl) ||
            !['published', 'cancelled'].includes(e.publicationStatus) ||
            !['single', 'recurring', 'undated'].includes(e.scheduleType) ||
            !['verified', 'partial', 'unverified'].includes(e.verificationStatus) || e.timezone !== zone) throw new Error('Invalid event');
        ids.add(e.id);
        const start = stamp(e.startDateTime), end = stamp(e.endDateTime);
        if ((e.scheduleType === 'single' && !Number.isFinite(start)) ||
            (e.scheduleType !== 'single' && (e.startDateTime || e.endDateTime)) ||
            (e.endDateTime && (!Number.isFinite(end) || end <= start)) ||
            (e.scheduleType === 'recurring' && !e.recurrence?.scheduleNotes) ||
            (e.verificationStatus === 'verified' && !e.lastVerified)) throw new Error('Invalid schedule');
        const search = [e.title, e.description, e.organiser, e.venue, e.city, ...categories[e.category],
          ...(Array.isArray(e.tags) ? e.tags : [])].join(' ').toLowerCase();
        return { ...e, start, end, search };
      });
    }).catch(error => { request = null; throw error; });
    return request;
  }

  function status(e, now) {
    if (e.publicationStatus === 'cancelled') return 'Cancelled';
    if (e.scheduleType === 'recurring') return 'Recurring activity';
    if (e.scheduleType === 'undated') return 'Date to be announced';
    const today = localDay(now), startDay = localDay(e.start);
    if (Number.isFinite(e.end) ? e.end <= now : startDay < today) return 'Past event';
    if (Number.isFinite(e.end) && !e.allDay && e.start <= now) return 'Happening now';
    if (startDay === today || (e.allDay && e.start <= now)) return 'Happening today';
    return 'Upcoming';
  }

  function schedule(e) {
    if (e.scheduleType === 'recurring') return e.recurrence.scheduleNotes;
    if (!Number.isFinite(e.start)) return 'Date to be announced';
    const hasEnd = Number.isFinite(e.end);
    if (e.allDay) {
      const last = hasEnd ? e.end - 1 : e.start;
      return fullDate.format(e.start) + (localDay(last) !== localDay(e.start) ? ' – ' + fullDate.format(last) : '') + ' · All day';
    }
    return fullDate.format(e.start) + ' · ' + clock.format(e.start) +
      (hasEnd ? ' – ' + (localDay(e.end) === localDay(e.start) ? '' : fullDate.format(e.end) + ' · ') + clock.format(e.end) : '');
  }
  function cost(e) {
    const c = e.cost || {};
    return (Object.hasOwn(costs, c.type) ? costs[c.type] : costs.unknown) +
      (c.type === 'paid' && Number.isFinite(c.amount) ? ' · ' + c.amount + ' ' + (c.currency || 'EUR') : '');
  }
  const registration = e => e.registration?.required === true ? 'Registration required' :
    e.registration?.required === false ? 'Drop-in' : 'Registration not specified';
  const trust = e => e.verificationStatus === 'verified' && e.scheduleType === 'single' ? 'Confirmed event' : 'Check with organiser';
  const matchesActive = state => active === state && state.root.isConnected;
  const past = (e, now) => ['Past event', 'Cancelled'].includes(status(e, now));
  const upcoming = (e, now) => e.scheduleType === 'single' && !past(e, now);
  const chronological = (a, b) => a.start - b.start;
  const verifiedUpcoming = (events, now) => events.filter(e => e.verificationStatus === 'verified' && upcoming(e, now)).sort(chronological);

  function saved() {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey));
      return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
    } catch { return new Set(); }
  }
  function saveButton(e, ids) {
    return '<button class="btn sec" type="button" aria-label="Save ' + esc(e.title) + '" aria-pressed="' +
      ids.has(e.id) + '" data-save="' + esc(e.id) + '">' + (ids.has(e.id) ? 'Saved' : 'Save') + '</button>';
  }
  function card(e, now, ids, titleTag = 'h3', featured = false) {
    const label = status(e, now);
    const date = Number.isFinite(e.start) ? '<strong>' + esc(dayBlock.format(e.start)) +
      '</strong><span>' + esc(weekday.format(e.start)) + '</span>' : '<span>' +
      (e.scheduleType === 'recurring' ? 'Recurring' : 'Date pending') + '</span>';
    return '<article class="cb-card' + (past(e, now) ? ' cb-past' : '') + '">' +
      '<div class="cb-date">' + date + '</div><div class="cb-card-body">' +
      '<p class="cb-meta">' + ic(categories[e.category][1]) + esc(categories[e.category][0]) + ' · ' + label + '</p>' +
      '<' + titleTag + '><a href="' + href(e) + '">' + esc(e.title) + '</a></' + titleTag + '>' +
      '<p class="cb-muted">' + esc([e.venue || e.address, e.city].filter(Boolean).join(' · ')) + '</p>' +
      '<p>' + esc(e.description) + '</p><p class="cb-muted">' + esc(schedule(e)) + ' · ' + esc(cost(e)) +
      ' · ' + registration(e) + '</p><div class="cb-actions"><a class="btn' + (featured ? ' acc' : ' sec') +
      '" href="' + href(e) + '">Event details</a>' + saveButton(e, ids) +
      (featured ? external(e.sourceUrl, 'Official source') : '') + '</div></div></article>';
  }

  function details(e, now, ids) {
    const a = e.accessibility || {};
    const directions = locationText(e) ? 'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(Number.isFinite(e.latitude) && Number.isFinite(e.longitude) ? e.latitude + ',' + e.longitude : locationText(e)) : '';
    const fields = [
      ['Date and time', schedule(e) + (e.scheduleType === 'undated' ? '' : ' (The Hague local time)')],
      ['Organiser', e.organiser || 'Not specified'], ['Location', locationText(e) || 'Not specified'],
      ['Cost', [cost(e), e.cost?.notes].filter(Boolean).join(' · ')],
      ['Registration', [registration(e), e.registration?.notes].filter(Boolean).join(' · ')],
      ['Audience', Array.isArray(e.audience) ? e.audience.join(', ') : ''],
      ['What to bring', e.bring],
      ['Accessibility', [a.wheelchairAccess === 'yes' ? 'Wheelchair accessible' : a.wheelchairAccess === 'no' ?
        'Wheelchair access unavailable' : 'Wheelchair access not specified', a.notes].filter(Boolean).join(' · ')],
      ['Event languages', Array.isArray(a.languages) && a.languages.length ? a.languages.join(', ') : 'Not specified'],
      ['Verification', [trust(e), e.lastVerified ? 'Checked ' + e.lastVerified : '', e.verificationNotes].filter(Boolean).join(' · ')]
    ];
    return '<article class="card cb-detail"><p class="cb-meta">' + ic(categories[e.category][1]) +
      esc(categories[e.category][0]) + ' · ' + status(e, now) + '</p><h2 tabindex="-1">' + esc(e.title) +
      '</h2><p>' + esc(e.description) + '</p><dl>' + fields.filter(([, value]) => value).map(([label, value]) =>
        '<dt>' + label + '</dt><dd>' + esc(value) + '</dd>').join('') + '</dl><div class="cb-actions">' +
      external(e.sourceUrl, 'Visit official event source' + (e.sourceTitle ? ' · ' + e.sourceTitle : ''), 'btn') +
      (upcoming(e, now) ? external(e.registration?.url, 'Register with organiser', 'btn acc') : '') +
      external(directions, 'Get directions', 'btn sec') +
      (e.relatedLocationId ? '<a class="btn sec" href="#map?loc=' + encodeURIComponent(e.relatedLocationId) + '">View location on Reuse Map</a>' : '') +
      (upcoming(e, now) && e.verificationStatus === 'verified' ?
        '<button class="btn sec" data-calendar type="button">Add to calendar</button>' : '') +
      saveButton(e, ids) + '<button class="btn sec" data-share type="button">Share event</button>' +
      '<button class="btn sec" data-copy-link type="button">Copy link</button></div>' +
      '<label class="cb-copy" hidden>Event link<input class="mp-in" readonly></label></article>';
  }

  function options(values) {
    return Object.entries(values).map(([key, value]) => '<option value="' + key + '">' + esc(value) + '</option>').join('');
  }
  function controls() {
    return '<form class="cb-filters" aria-label="Filter community events">' +
      '<label>Search events<input class="mp-in" type="search" name="query" placeholder="Event, organiser or place"></label>' +
      '<label>Category<select class="mp-in" name="category"><option value="">All categories</option>' +
      options(Object.fromEntries(Object.entries(categories).map(([id, [label]]) => [id, label]))) + '</select></label>' +
      '<label>Date<select class="mp-in" name="period"><option value="">Any date</option>' +
      options({ upcoming: 'All upcoming events', today: 'Today', week: 'This week', weekend: 'This weekend', month: 'This month', custom: 'Custom date range' }) +
      '</select></label><label>Cost<select class="mp-in" name="cost"><option value="">Any cost</option>' +
      options(costs) + '</select></label><div class="cb-range" hidden>' +
      '<label>From<input class="mp-in" name="from" type="date"></label><label>Through<input class="mp-in" name="through" type="date"></label></div>' +
      '<button class="btn sec" type="reset">Clear filters</button></form>';
  }
  function dates(period, today, filters) {
    const day = new Date(today + 'T00:00:00Z').getUTCDay();
    const monday = shift(today, -((day + 6) % 7));
    if (period === 'today') return [today, today];
    if (period === 'week') return [monday, shift(monday, 6)];
    if (period === 'weekend') return [shift(monday, 5), shift(monday, 6)];
    if (period === 'month') {
      const start = today.slice(0, 7) + '-01';
      return [start, shift(shift(start, 32).slice(0, 7) + '-01', -1)];
    }
    return [filters.get('from'), filters.get('through')];
  }
  function filter(events, form, now) {
    const f = new FormData(form);
    const q = f.get('query').trim().toLowerCase(), category = f.get('category'), price = f.get('cost'), period = f.get('period');
    const [from, through] = dates(period, localDay(now), f);
    const invalid = period === 'custom' && from && through && from > through;
    const results = invalid ? [] : events.filter(e => {
      if ((q && !e.search.includes(q)) || (category && category !== e.category) ||
          (price && price !== (e.cost?.type || 'unknown'))) return false;
      if (!period) return true;
      if (period === 'upcoming') return upcoming(e, now);
      if (!Number.isFinite(e.start)) return false;
      const first = localDay(e.start), last = Number.isFinite(e.end) ? localDay(e.end - 1) : first;
      return (!from || last >= from) && (!through || first <= through);
    });
    return { results, invalid, filtered: Boolean(q || category || price || period) };
  }

  function agenda(state, now) {
    const ids = saved(), output = state.root.querySelector('.cb-results');
    const found = filter(state.events, state.form, now), events = found.results;
    const archive = output.querySelector('details');
    const section = (name, records, empty) => '<section class="cb-section"><h2>' + name + '</h2>' +
      (records.length ? records.map(e => card(e, now, ids)).join('') : '<p class="cb-muted">' + empty + '</p>') + '</section>';
    if (state.params.get('view') === 'saved') {
      const current = events.filter(e => ids.has(e.id));
      const missing = [...ids].filter(id => !state.events.some(e => e.id === id));
      output.innerHTML = section('Saved events', current, found.filtered ? 'No saved events match these filters.' : 'No saved events on this device.') +
        missing.map(id => '<p>One saved event is no longer listed. <button class="btn sec" type="button" data-save="' +
          esc(id) + '">Remove saved event</button></p>').join('');
      state.count.textContent = current.length + (current.length === 1 ? ' saved event' : ' saved events');
      return;
    }
    const candidates = verifiedUpcoming(events, now).filter(e => e.end > now || e.start >= now);
    const featured = !found.filtered && (candidates.find(e => e.featured) || candidates[0]);
    state.root.querySelector('.cb-featured').innerHTML = featured ?
      '<section class="cb-section"><h2>Featured opportunity</h2>' + card(featured, now, ids, 'h3', true) + '</section>' : '';
    state.count.textContent = found.invalid ? 'Choose an end date on or after the start date.' :
      events.length + (events.length === 1 ? ' matching event' : ' matching events');
    const history = events.filter(e => past(e, now)).sort((a, b) => (b.start || 0) - (a.start || 0));
    output.innerHTML = (events.length || !found.filtered ? '' : '<p class="mp-msg">No events match these filters.</p>') +
      section('Upcoming events', events.filter(e => upcoming(e, now)).sort(chronological),
        'No upcoming events found. Check recurring activities for more opportunities.') +
      section('Recurring activities', events.filter(e => !past(e, now) && e.scheduleType === 'recurring'), 'No recurring activities match this view.') +
      section('Future initiatives', events.filter(e => !past(e, now) && e.scheduleType === 'undated'), 'No announced initiatives awaiting a date.') +
      '<details class="cb-archive"' + ((archive?.open || (found.filtered && history.length)) ? ' open' : '') +
      '><summary>Past events and cancellations (' + history.length + ')</summary>' +
      (history.length ? history.map(e => card(e, now, ids, 'h3')).join('') : '<p>No archived events match this view.</p>') + '</details>';
  }

  function suggestion() {
    return '<section class="cb-section"><h2>Suggest an event</h2><p>Prepare a suggestion to copy or download. ' +
      'Suggestions stay on this device until you share them yourself.</p><details class="cb-archive"><summary>Prepare a suggestion</summary>' +
      '<form class="cb-suggest"><label>Event title<input class="mp-in" name="title" required maxlength="120"></label>' +
      '<label>Category<select class="mp-in" name="category" required><option value="">Choose a category</option>' +
      options(Object.fromEntries(Object.entries(categories).map(([id, [label]]) => [id, label]))) + '</select></label>' +
      '<label>Date, if known<input class="mp-in" name="date" type="date"></label><label>Time, if known<input class="mp-in" name="time" type="time"></label>' +
      '<label>Venue<input class="mp-in" name="venue" maxlength="160"></label><label>Address<input class="mp-in" name="address" maxlength="200"></label>' +
      '<label>Organiser<input class="mp-in" name="organiser" required maxlength="160"></label>' +
      '<label>Public source URL<input class="mp-in" name="sourceUrl" type="url" required maxlength="400"></label>' +
      '<label class="cb-wide">Additional information<textarea class="mp-in" name="notes" rows="3" maxlength="1000"></textarea></label>' +
      '<div class="cb-wide cb-actions"><button class="btn" type="submit">Prepare suggestion</button></div></form>' +
      '<div class="cb-suggestion-output" hidden><label>Prepared suggestion<textarea class="mp-in" rows="8" readonly></textarea></label>' +
      '<div class="cb-actions"><button class="btn sec" data-copy-suggestion type="button">Copy suggestion</button>' +
      '<button class="btn sec" data-download-suggestion type="button">Download JSON</button></div></div></details></section>';
  }

  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const icsText = value => String(value).replace(/[\\;,\r\n]/g, c =>
    c === '\r' ? '' : c === '\n' ? '\\n' : '\\' + c);
  const icsStamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  function calendar(e) {
    const date = ms => localDay(ms).replace(/-/g, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ReLaak//Community Board//EN',
      'BEGIN:VEVENT', 'UID:' + e.id + '@community.relaak', 'DTSTAMP:' + icsStamp(Date.now()),
      e.allDay ? 'DTSTART;VALUE=DATE:' + date(e.start) : 'DTSTART:' + icsStamp(e.start)];
    if (Number.isFinite(e.end)) lines.push(e.allDay ? 'DTEND;VALUE=DATE:' + date(e.end) : 'DTEND:' + icsStamp(e.end));
    lines.push('SUMMARY:' + icsText(e.title), 'LOCATION:' + icsText(locationText(e)),
      'DESCRIPTION:' + icsText(e.description + '\n' + e.sourceUrl), 'URL:' + safeUrl(e.sourceUrl), 'END:VEVENT', 'END:VCALENDAR');
    const encoder = new TextEncoder();
    return lines.map(line => {
      let folded = '', bytes = 0;
      for (const c of line) {
        const size = encoder.encode(c).length;
        if (bytes + size > 75) { folded += '\r\n '; bytes = 1; }
        folded += c;
        bytes += size;
      }
      return folded;
    }).join('\r\n') + '\r\n';
  }
  async function copy(state, input, success) {
    try {
      await navigator.clipboard.writeText(input.value);
      if (matchesActive(state)) state.notice.textContent = success;
    } catch {
      if (!matchesActive(state)) return;
      input.closest('label').hidden = false;
      input.focus();
      input.select();
      state.notice.textContent = 'Text selected. Use your device’s copy command.';
    }
  }

  function update(state, focus = false) {
    if (!matchesActive(state) || !state.events) return;
    const now = Date.now(), id = state.params.get('event');
    if (id) {
      state.event = state.events.find(e => e.id === id);
      state.root.querySelector('.cb-results').innerHTML = state.event ? details(state.event, now, saved()) :
        '<p class="mp-msg">This event is no longer listed. <a class="lnk" href="#community">Browse community events</a></p>';
      if (focus) state.root.querySelector('.cb-detail h2')?.focus();
    } else agenda(state, now);
    clearTimeout(state.timer);
    const elapsed = new Date(now);
    const soonest = Math.min(now + 60000 - elapsed.getUTCSeconds() * 1000 - elapsed.getUTCMilliseconds(),
      ...state.events.filter(e => e.publicationStatus === 'published').flatMap(e => [e.start, e.end]).filter(t => t > now));
    state.statuses = state.events.map(e => status(e, now)).join('|');
    state.day = localDay(now);
    state.timer = setTimeout(() => checkTime(state), Math.max(50, soonest - now + 25));
  }
  function checkTime(state) {
    if (!matchesActive(state) || !state.events) return;
    const now = Date.now();
    if (state.day !== localDay(now) || state.statuses !== state.events.map(e => status(e, now)).join('|')) {
      update(state);
    } else {
      clearTimeout(state.timer);
      const next = Math.min(now + 60000, ...state.events.flatMap(e => [e.start, e.end]).filter(t => t > now));
      state.timer = setTimeout(() => checkTime(state), next - now + 25);
    }
  }
  async function fetchBoard(state) {
    state.count.textContent = 'Loading community events…';
    state.root.querySelector('.cb-results').innerHTML = '';
    try {
      const events = await load();
      if (!matchesActive(state)) return;
      state.events = events;
      state.count.textContent = '';
      update(state, true);
    } catch {
      if (!matchesActive(state)) return;
      state.count.textContent = 'Community events could not be loaded.';
      state.root.querySelector('.cb-results').innerHTML = '<button class="btn sec" type="button" data-retry>Try again</button>';
    }
  }
  async function click(state, ev) {
    const button = ev.target.closest('button');
    if (!button) return;
    const d = button.dataset, e = state.event;
    if ('retry' in d) return fetchBoard(state);
    if ('save' in d) {
      const ids = saved(), removing = ids.has(d.save);
      if (removing) ids.delete(d.save); else ids.add(d.save);
      try { localStorage.setItem(storageKey, JSON.stringify([...ids])); }
      catch { state.notice.textContent = 'Could not save your changes on this device.'; return; }
      state.notice.textContent = removing ? 'Event removed from saved events.' : 'Event saved on this device.';
      if (state.params.get('view') === 'saved') {
        update(state);
        (state.root.querySelector('[data-save]') || state.root.querySelector('.cb-nav a[aria-current]')).focus();
      } else {
        for (const control of state.root.querySelectorAll('[data-save]')) {
          if (control.dataset.save !== d.save) continue;
          control.setAttribute('aria-pressed', String(!removing));
          control.textContent = removing ? 'Save' : 'Saved';
        }
      }
    }
    if ('calendar' in d && e && upcoming(e, Date.now()) && e.verificationStatus === 'verified') {
      download(e.id + '.ics', calendar(e), 'text/calendar;charset=utf-8');
    }
    if (('share' in d || 'copyLink' in d) && e) {
      const url = new URL(href(e), location.href).href;
      const input = state.root.querySelector('.cb-copy input');
      input.value = url;
      if ('share' in d && navigator.share) {
        try { await navigator.share({ title: e.title, url }); return; }
        catch (error) { if (error.name === 'AbortError' || !matchesActive(state)) return; }
      }
      return copy(state, input, 'Event link copied.');
    }
    const suggestionText = state.root.querySelector('.cb-suggestion-output textarea');
    if ('copySuggestion' in d) return copy(state, suggestionText, 'Suggestion copied.');
    if ('downloadSuggestion' in d) download('relaak-event-suggestion.json', suggestionText.value + '\n', 'application/json');
  }

  function init(container, params) {
    const detail = Boolean(params.get('event')), savedView = params.get('view') === 'saved';
    container.innerHTML = '<div class="wrap cb"><div class="cb-intro"><p class="cb-meta">Local events &amp; circular opportunities</p>' +
      '<h1>Community Board</h1><p>Discover repair workshops, free markets and swap events across The Hague and nearby. ' +
      'Find time-limited opportunities alongside the <a class="lnk" href="#map">Reuse Map</a> and <a class="lnk" href="#donate">Donation Finder</a>.</p></div>' +
      '<nav class="cb-nav" aria-label="Community Board"><a href="#community"' + (!detail && !savedView ? ' aria-current="page"' : '') +
      '>Browse events</a><a href="#community?view=saved"' + (!detail && savedView ? ' aria-current="page"' : '') +
      '>Saved events</a></nav><div class="cb-featured"></div>' + (detail ? '' : controls()) +
      '<p class="cb-count" role="status"></p><p class="cb-notice" role="status"></p><div class="cb-results"></div>' +
      (detail || savedView ? '' : suggestion()) + '</div>';
    const root = container.querySelector('.cb');
    const state = { root, params, form: root.querySelector('.cb-filters'), count: root.querySelector('.cb-count'),
      notice: root.querySelector('.cb-notice'), controller: new AbortController() };
    active = state;
    const opts = { signal: state.controller.signal };
    const filtersChanged = () => {
      state.form.querySelector('.cb-range').hidden = state.form.elements.period.value !== 'custom';
      update(state);
    };
    state.form?.addEventListener('input', event => {
      clearTimeout(state.filterTimer);
      if (event.target.name === 'query') state.filterTimer = setTimeout(filtersChanged, 120);
      else filtersChanged();
    }, opts);
    state.form?.addEventListener('reset', () => queueMicrotask(() => { if (matchesActive(state)) filtersChanged(); }), opts);
    root.addEventListener('click', ev => click(state, ev), opts);
    root.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!ev.target.matches('.cb-suggest')) return;
      const record = Object.fromEntries(new FormData(ev.target));
      for (const key of Object.keys(record)) record[key] = record[key].trim();
      const invalid = ['title', 'organiser'].find(key => !record[key]);
      const input = ev.target.elements[invalid || 'sourceUrl'];
      if (invalid || !safeUrl(record.sourceUrl)) {
        input.setCustomValidity(invalid ? 'Enter a value.' : 'Enter a public HTTP or HTTPS link.');
        input.reportValidity();
        input.setCustomValidity('');
        return;
      }
      const output = root.querySelector('.cb-suggestion-output');
      output.hidden = false;
      output.querySelector('textarea').value = JSON.stringify({ ...record, timezone: zone }, null, 2);
      output.querySelector('textarea').focus();
      state.notice.textContent = 'Suggestion ready to copy or download.';
    }, opts);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkTime(state); }, opts);
    window.addEventListener('focus', () => checkTime(state), opts);
    window.addEventListener('storage', ev => { if (ev.key === storageKey || ev.key === null) update(state); }, opts);
    fetchBoard(state);
  }
  function destroy() {
    if (!active) return;
    clearTimeout(active.timer);
    clearTimeout(active.filterTimer);
    active.controller.abort();
    active = null;
  }
  async function preview(element) {
    try {
      const events = verifiedUpcoming(await load(), Date.now()).slice(0, 3);
      if (!element.isConnected) return;
      element.innerHTML = events.length ? '<ul class="cb-preview">' + events.map(e => '<li><a href="' + href(e) +
        '"><span class="cb-meta">' + esc(dayBlock.format(e.start)) + ' · ' + esc(e.city) +
        '</span><strong>' + esc(e.title) + '</strong></a></li>').join('') + '</ul>' :
        '<p class="cb-muted">Explore recurring activities and the community archive.</p>';
    } catch {
      if (element.isConnected) element.textContent = 'The event preview is unavailable. Open the board to try again.';
    }
  }
  async function related(element, opportunity, category) {
    try {
      const events = verifiedUpcoming(await load(), Date.now()).filter(e =>
        Array.isArray(e.opportunities) && e.opportunities.some(action =>
          action.type === opportunity && Array.isArray(action.items) && action.items.includes(category))).slice(0, 3);
      if (!element.isConnected || !events.length) return;
      element.innerHTML = '<h3>Related community events</h3><ul>' + events.map(e => '<li><a class="lnk" href="' +
        href(e) + '">' + esc(e.title) + '</a> · ' + esc(schedule(e)) + '</li>').join('') + '</ul>';
      element.hidden = false;
    } catch { /* Optional recommendations do not interrupt the finder. */ }
  }
  window.ReCommunity = { init, destroy, preview, related };
})();
