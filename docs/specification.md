# Baby tracking app: specification

## Goal
A baby tracking app named `baby-notes`, with Google (Gmail) sign-in, storing its data in a Google Sheet shared between the members of one family. It covers the features usual for this kind of tool, with its own design and texts. Do not copy the name, mascot, lessons or food guides of an existing app.

## Language (mandatory)
- Everything in the GitHub project is in English: code, identifiers, file and folder names, comments, tests, commit messages, branch names, pull requests, release titles and notes, README, documentation, sheet tab and column names.
- Only the text shown to app users is in French (the app name stays `baby-notes`). It lives in translation files with English keys, never hard-coded in components. An English translation is also provided.

## Technical choices
- Same base as ScanChef: Expo / React Native, TypeScript, delivered as an Android APK.
- Native Google sign-in. The app never handles a password.
- Storage: Google Sheets API. Photos in the family's Google Drive folder. No server.
- Minimal Google scopes: `drive.file`, and `calendar.events` only if reminders are enabled.
- No secret in the repository. No subscription, ads or trackers.

## Versioning and deployment (identical to ScanChef)
Reuse ScanChef's `.github/workflows/release.yml`, adapting the APK name and release titles.
- Pull request opened or updated: pre-release `pr-<number>` with its APK, installable next to the normal app (name suffixed "PR <number>", Android id ending in `.pr`).
- Pull request closed: the pre-release and its tag are deleted.
- Merge into main: final release, tag `vX.Y.Z`, GitHub release and APK. Version from `app.json` if higher than the latest tag, otherwise patch + 1.
- Manual run or `v*` tag: publishes the requested version.
Type check and tests run before the build; `versionCode` increases.
Google sign-in: one Android OAuth client per application id (normal and `.pr`), with the SHA-1 fingerprint of the key signing the APKs.

## Sharing and privacy
- One Google Sheet per family, never one sheet for all app users: this is data about a child.
- The first parent creates the sheet and shares it by Gmail address with the people they choose.
- An invited person selects the sheet with Google Picker (mobile app flow, to be verified in step 1).
- Each entry records who added it and when.
- The app states who can see the data and lets the owner remove access (or links to Drive sharing).

## Data (one tab per type)
`Baby` (first name, birth or due date, sex, feeding mode, parents' priorities), `Feedings` (bottle ml, or breastfeeding side and duration), `Sleep` (start, end), `Diapers` (type), `Growth` (date, weight, length, head circumference), `Appointments` (title, date, time, notes), `Tasks` (title, week, done), `Foods` (food, date, liked, reaction), `Firsts` (event, date, memory, photo link).
Every row has a unique id, author, creation date, update date and deletion flag. Rows are never physically deleted.

## Synchronization
Offline entries go to a local queue, sent when the network returns. Refresh on open, on return to foreground and every 60 seconds. Additions use `append`; updates are matched by id, the most recent wins. No duplicates after reconnecting. Expired token: offer to sign in again without losing the entry.

## Features
- Daily tracking: one-tap bottles, breastfeeding, sleep (timer) and diapers; time since last feeding and next-feeding reminder; feeding mode choice; timeline with PDF export for the pediatrician; WHO growth charts (weight, length, head circumference).
- Guidance: initial questions then age-adapted content; weekly plan (early learning, sleep, meals, allergens, time for the parent) starting during pregnancy; "Baby is born" mode switching from due date to birth date; daily 2-minute quiz lessons; getting started guide; emergency advice with French numbers (15, 112, 114).
- Food: guides (preparation by age, choking risk, allergens, recipe ideas, sources); log of foods tried, likes and reactions; no food suggestion while the baby only drinks milk.
- Organization and memories: appointments and tasks with reminders 7 days, 1 day and 1 hour before (Google Calendar events); weekly to-do list; points to discuss with the pediatrician; "Firsts" with date, photo and shareable card.
- Other: contact email link with a configurable address.

## Health content
Official French sources first (Santé publique France, ameli.fr, HAS) and WHO, each lesson and guide citing its source with a verified link. Texts written for this project; nothing made up: no source, no publication. Start with 10 lessons and 20 food guides marked "to be reviewed", in a format allowing more. Visible notice: the app does not replace a doctor.

## Steps
1. Expo project, release workflow, Google sign-in, sheet creation and selection
2. Daily tracking, timeline, offline synchronization
3. Growth, PDF export, appointments, tasks, reminders
4. Food, firsts, photos
5. Lessons, weekly plan, emergencies, English translation

## Acceptance criteria
- Two Gmail accounts on two phones see the same entries within 60 seconds.
- An entry made offline reaches the sheet once the network returns, exactly once.
- A non-invited account has access to nothing.
- Automated tests for synchronization, conflicts and age calculations; build without errors.
- No French outside translation files and user-facing content.
- README.md: how to create the Google Cloud project and OAuth clients, run and publish.
- The first pull request produces a pre-release APK; merging it produces the final release.
