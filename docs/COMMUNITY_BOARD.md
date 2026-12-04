# Community Board maintenance

The Community Board is ReLaak’s local agenda for repair, exchange and temporary redistributions. It supports the Smart Sustainable Inclusive Cities minor at THUAS by making existing opportunities easier to find across The Hague and nearby areas. Saving, sharing and opening events are planning actions. Transfer records and impact figures are independent.

## Files and hosting

- `data/events.json` contains the public dataset and source links.
- `js/community.js` validates the browser input, caches the dataset, computes dates and renders the agenda, details and Home preview.
- `css/community.css` extends the Urban Circular design tokens in `index.html`.
- `scripts/validate_events.py` and `.github/workflows/validate-events.yml` provide optional maintenance validation.
- `#community` opens the agenda, `#community?view=saved` opens saved events, and `#community?event=EVENT-ID` opens a specific record.

Serve the project directory with Live Server or GitHub Pages. Publish the entire directory structure from the configured Pages source so the relative stylesheet, script and JSON URLs resolve under the repository name. GitHub Pages needs no build or route rewrites for hash routes. The optional validation workflow does not deploy. Check the repository’s Actions settings and runner usage limits before enabling it. Public repositories using standard GitHub-hosted runners generally have different allowances from private repositories. Consult [GitHub Actions billing](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions).

## Adding or updating records

1. Find the organiser’s announcement or a recognised public programme. Confirm the date, venue, cost and registration requirements. Record uncertainty about access, languages or schedule exceptions explicitly.
2. Write an original summary. Keep draft and fictional records outside the public file.
3. Use a stable lowercase ID with hyphens. Keep the ID when editing the same event, even if its date changes. Give distinct sessions distinct IDs. Update `lastUpdated` and set `lastVerified` to the date you checked the source.
4. Run `python3 scripts/validate_events.py` using Python 3.9+ and an installed IANA timezone database for all-day validation. Windows maintainers can also run the workflow on its Ubuntu runner. Preview the event and relevant filters through your local static server.
5. Commit through the project’s normal GitHub process. Pages publishes the data when it publishes the configured source. A visitor already on the site will receive new data after refreshing the document.

To cancel, preserve the ID and set `publicationStatus` to `cancelled`. Update the source or verification notes to explain the cancellation. Saved links still resolve and the event moves to the archive. Keep historical records as `published` so time-based classification can move them automatically. Remove mistakenly published or withdrawn records when appropriate. The saved view lets users remove IDs that disappear.

## Schema version 1

| Field | Meaning |
|---|---|
| `schemaVersion`, `lastUpdated`, `events` | Dataset metadata and array of records. Use version 1 and an ISO calendar date. |
| `id`, `title`, `description`, `category`, `tags` | Stable ID, display title and summary, one category, optional searchable tags. Categories are repair, furniture, swap, university, donation, upcycling, community and education. |
| `organiser`, `venue`, `address`, `postcode`, `city` | Organiser and venue information. Include verified coordinates as a pair when available, or a `relatedLocationId` for an existing Reuse Map location. |
| `startDateTime`, `endDateTime`, `timezone`, `allDay` | Use ISO timestamps with explicit UTC offsets or Z, and Europe/Amsterdam. Use null or omit unknown ends. For all-day records, use local midnight and an exclusive end date. |
| `scheduleType`, `recurrence` | Single, recurring or undated. A recurring record uses frequency, weekdays, localStart, localEnd, optional startDate/endDate, excludedDates and scheduleNotes. Publish separately sourced dated sessions as single records. Use undated only when a future initiative is publicly announced. |
| `publicationStatus`, `verificationStatus`, `lastVerified`, `verificationNotes` | Published or cancelled; verified, partial or unverified. Explain uncertainty and give the verification date when checked. The display calculates today, now, upcoming and past. |
| `cost`, `registration` | Cost type is free, contribution, paid or unknown, with optional amount, currency and notes. Registration required is true, false or null, with an optional public URL and notes. |
| `audience`, `bring`, `accessibility` | Optional audience labels, preparation instructions, verified language and wheelchair access information. Wheelchair access is yes, no or unknown. |
| `sourceUrl`, `sourceTitle`, `organiserUrl`, `featured` | Required public source and its title, optional organiser page, and optional editorial preference for a verified upcoming event. |
| `opportunities` | Explicit action and item categories, e.g. repair for textiles. Types are donate, receive, repair, exchange and learn. Only tag actions and items supported by the source. |

### Fictional example for maintainers only

```json
{
  "id": "example-textile-repair",
  "title": "Example textile repair session",
  "description": "A fictional example illustrating a dated event.",
  "category": "repair",
  "organiser": "Example organiser",
  "city": "The Hague",
  "timezone": "Europe/Amsterdam",
  "startDateTime": "2027-06-05T13:00:00+02:00",
  "endDateTime": "2027-06-05T15:00:00+02:00",
  "scheduleType": "single",
  "publicationStatus": "published",
  "verificationStatus": "unverified",
  "verificationNotes": "Fictional example. Keep outside the public dataset.",
  "cost": { "type": "unknown" },
  "registration": { "required": null },
  "sourceUrl": "https://example.org/event",
  "sourceTitle": "Example source",
  "opportunities": [{ "type": "repair", "items": ["textiles"] }]
}
```

## Editorial notes and future maintenance

- THUAS’s September 2026 Free Furniture Festival is archived. An official date for a future edition was unavailable. [University report](https://www.thuas.com/about-thuas/new-life-old-furniture-thuas)
- Vadercentrum’s 7 December session has a dated listing. Sources differ on weekly versus fortnightly recurrence. The board does not generate 14 December or other unresolved sessions. [Dated listing](https://heelnederlandrepareert.nl/agenda/repair-cafe-vadercentrum/2026-12-07/) · [Sociale Kaart](https://socialekaartdenhaag.nl/activiteiten/repair-cafe-laakkwartier/)
- Nootdorp uses the organiser’s Veenweg 36 address and optional registration details. [Organiser programme](https://repaircafe-nootdorp.nl/reparatiedag/)
- The main Hague Repair Café announced an early-2027 schedule; the board treats that initiative as undated pending confirmation. [Organiser calendar](https://www.repaircafedenhaag.nl/bezoeken)

The board computes calendar status locally and uses a day-based fallback for missing end times. Confirmed recurring dates are entered individually so holidays and cancellations can be handled without guessing. Saved IDs live in the visitor’s browser. Event suggestions are copyable and downloadable; a submission destination would require separate configuration. The app has English interface copy and does not infer accessibility or event language.

Manual JSON updates are the publication workflow. A later maintenance job could consume permitted official RSS, iCalendar or public API feeds outside the browser. Confirm each source’s terms, respect rate limits, reconcile records by source ID and require editorial review before merging any proposed update.

## Manual browser checklist

- Serve under a repository-style prefix. Open Home, the board and a direct detail URL, then refresh and use Back and Forward. Verify navigation and assets at 320 px, 375 px and desktop.
- Try combined search, category, cost and date filters, then clear them. Expand the archive and confirm its ordering. In a separate test dataset, simulate a cancellation, a timed event crossing its end, a missing end time and an all-day event across daylight-saving changes.
- Save from a detail or listing, refresh, open Saved events and unsave. Check a withdrawn saved ID and browser storage restrictions. Test keyboard focus, calendar import, native sharing or clipboard fallback, and copy/download of an event suggestion.
- Simulate slow, invalid and missing JSON responses, retry, and navigate away during loading. Home and the other routes should stay usable.
- Smoke-test the Reuse Map, Donation Finder, Community Exchange and Move-Out Planner and inspect the console during navigation.
