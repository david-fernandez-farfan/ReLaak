# Local accounts

ReLaak uses password-free browser profiles to demonstrate publishing, requesting, reserving and handing over free items. Public pages remain open to guests. A profile picker is available from the header and can switch between Emma, Lucas, Sofia and locally created profiles.

## Architecture

- `auth.js` owns the session, profile operations, scoped storage, migration, and exchange rules.
- `account.js` renders account access, settings, dashboard, requests, saved shortcuts, history and impact.
- `exchange.js` keeps the public feed, forms, wanted items and listing management. The planner, Finder, map and Community Board use the same scoped storage adapter.
- Hash routes include `#sign-in`, `#register`, `#account`, `#account?view=requests`, `#account?view=saved`, `#account?view=history`, `#account?view=settings` and `#impact`. My Listings uses `#exchange?tab=mine`.

The app stays compatible with static project subdirectories. Serve the project folder through Live Server or another static HTTP server. Publish the entire folder structure to the existing GitHub Pages source. The account feature needs no build, no external infrastructure and no GitHub Actions.

## Storage and privacy

| Key | Contents |
|---|---|
| `relaak.accounts.v1` | Created profiles, shared listings and wanted posts, requests, completed transfers, legacy claim/import markers, and the demonstration seed flag. |
| `relaak.session.v1` | The active profile ID, when signed in. Other tabs on the same origin observe session changes. |
| Original personal keys, optionally suffixed with `.profile.<id>` | Exchange and event saves, saved reuse locations, move-out plan, donation records and draft, local demo responses, and a short-lived Exchange prefill. Unsuffixed keys belong to the guest. |
| `relaak_exchange_listings`, `relaak_exchange_wanted` | Original records from the pre-account version. Unclaimed listings and wanted posts remain visible as legacy entries. |

A created profile has an internal random ID, a unique local identifier, a display name, approximate area, optional biography and initials, and creation and update timestamps. The demonstration profiles use fixed IDs. Authentication is simulated and anyone with access to this browser can select a profile. No passwords are collected. Storage is visible to anyone with developer tools on this origin. There is no cross-device synchronisation.

Existing listing photos retain the current compressed JPEG format. Uploads are restricted to two resized photos per listing and state-write failures are shown in the preview without discarding the form. Image-heavy datasets can reach browser quotas. For a future storage migration, use IndexedDB or managed object storage for photos and keep references in the listing records.

## Guest import and deletion

Use **Account Settings → Import guest data** from a created profile. The import merges saved IDs and history, copies an unused plan or adds unmatched guest items, and claims unowned legacy listings and wanted posts while keeping their IDs and photographs. Guest originals remain in their original keys. The import markers stop repeat imports and prevent a claimed listing from reappearing publicly after withdrawal. If personal writes are only partly completed, retrying merges the data before claiming the listings. A profile with its own planner keeps its existing move date and checklist. Legacy mock requests do not become real paired requests.

Deleting a created profile requires confirmation. It withdraws listings, removes the affected request relationships, releases reservations on other profiles’ listings, and removes that profile’s saved state. Another participant retains applicable completed history with the deleted participant removed. **Reset demonstration data** restores only the fictional profiles’ seeded listings and clears their activity. It also removes request relationships involving those profiles and releases affected reservations. Unrelated listing, profile and guest data is preserved.

## Exchange lifecycle

A request links a listing ID with owner and requester IDs. It carries a status, optional collection text and timestamps. Only a different signed-in profile can request an available listing, and only one live request per requester and listing is allowed.

- Pending requests leave the listing available.
- The owner can accept or decline. Acceptance reserves the entire listing, including all units. The owner can accept only one request at a time.
- Either participant can cancel an active request. Cancelling an accepted request releases the reservation.
- Only the owner can confirm completion. The listing becomes redistributed, the accepted request becomes completed, and other open requests close. An owner may also record a handover outside the request flow when no request holds the reservation.

The request, listing and transfer change together in one storage write. A completed transfer records one ID, listing and optional request/planner IDs, the giving and receiving profile IDs, title, category, item count, timestamp and simulation marker. Both participants’ histories refer to that record. Linked planner progress derives its completion from the shared transfer. History excludes matching older planner or listing entries when computing totals. No estimated waste or emissions savings are generated.

Each operation reads the latest browser state and other open tabs refresh relevant account views. Simultaneous changes in multiple tabs remain subject to LocalStorage’s last-writer behaviour. Use one tab for the exhibition scenario.

## Validation and backend handoff

Run `node scripts/test_local_accounts.cjs` to exercise profile switching, guest import, profile isolation, request transitions, persistence, failed storage, demonstration reset and deletion.

Browser checklist

- Open from a static subdirectory at widths of 320, 375, 390, 768 and 1024 px and on desktop. Check header, language control, main navigation, keyboard focus, dropdown, dialog and footer.
- Run the complete [exhibition scenario](DEMONSTRATION_GUIDE.md). Try creating and editing a new profile, direct protected links, guest continuation, browser reload, Back and Forward, and two tabs.
- Check the existing Map, Donation Finder, Move-Out Planner and Community Board. Save a location and event, switch profiles and confirm their saved lists differ. Test uploading photos and simulating full or disabled storage.

For a real deployment with external participants, replace the browser session and persistence in `auth.js` with verified backend identity, server-enforced ownership and transactional request updates. Migrate stable IDs and image references, and retain the route and UI boundaries. Treat local profiles and transfers as simulation data during that migration.
