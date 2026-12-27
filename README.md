# baby-notes

Baby tracking app for one family, on Android. Feeds, sleep, nappies, growth, appointments, food, firsts and advice, stored in a Google Sheet that the family owns and shares. There is no server. The interface is in French, with an English translation.

**The app does not replace a doctor.** Lessons and food guides are marked "to be reviewed": no health professional has checked them yet.

## 1. Google Cloud project

Do this once, with the account that will own the project.

1. On <https://console.cloud.google.com>, create a project.
2. In "APIs & Services > Library", enable **Google Drive API**, **Google Sheets API**, **Google Calendar API** and **Google Picker API**.
3. In "Google Auth Platform", fill in the branding (app name `baby-notes`, your email), choose the audience **External** and add the Gmail address of every family member as a **test user**.
4. In "Data access", add the scopes `.../auth/drive.file` and `.../auth/calendar.events`.
5. In "Clients", create two clients of type **Android**, both with the SHA-1 below:

| Client | Package name |
| --- | --- |
| Normal app | `com.parrado.babynotes` |
| Pull request builds | `com.parrado.babynotes.pr` |

SHA-1 of the key signing the APKs:

    5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25

No client id or secret goes into the repository: Google recognises the app by its package name and signing key.

**Signing key warning.** As in ScanChef, the APK is signed with the debug key of the React Native template, which is public. Anyone could build an app that Google takes for this one. Keep the project in "Testing" with only your family as test users, install APKs from this repository only, and move to a private key before any wider use.

While the project is in "Testing", Google may ask to allow access again from time to time. Nothing is lost: entries stay on the phone until they are sent.

## 2. Use

1. The first parent signs in and creates the family sheet. It goes into a `baby-notes` folder of their Drive.
2. In the "Famille" tab, they invite relatives by Gmail address. The folder, sheet and photos are shared with these people only.
3. An invited person signs in, chooses to join a family and selects the `baby-notes` sheet in the Google Picker.
4. To send photos, an invited person taps the button that allows access to the family folder.

Scopes: `drive.file` (only the files the app created or the user picked) and, if Calendar reminders are turned on, `calendar.events`. Each member gets the reminders in their own calendar.

## 3. Run and check

Node 22, Android Studio (SDK and JDK 17) and a phone with USB debugging. Expo Go does not work because of the native Google module.

    npm install
    npx expo run:android --device --variant release
    npm run typecheck
    npm test

A local build is signed with the same template key.

## 4. Publish

The workflow `.github/workflows/release.yml` is the one of ScanChef:

- A pull request produces the pre-release `pr-<number>`, whose APK installs next to the normal app. It is deleted when the pull request closes.
- Merging into `main` publishes `vX.Y.Z`: the version of `app.json` if higher than the latest tag, otherwise the latest tag with its patch number raised by one.
- "Run workflow" in the Actions tab, or pushing a `v*` tag, publishes the requested version.

## Code

| Path | Content |
| --- | --- |
| `src/domain/` | Synchronization, conflicts, ages, growth, calendar events (tested) |
| `src/data/` | Drive, Sheets, Calendar and local storage |
| `modules/google-auth/` | Native authorization and Google Picker (Kotlin) |
| `src/content/` | Lessons, food guides, weekly plan, sources, WHO tables |
| `src/i18n/` | Interface texts, French and English |
| `src/ui/` | Screens |

The contact link is shown once an address is set in `src/config.ts`.

## Data rules

One tab per type. Every row has `id`, `author`, `created_at`, `updated_at` and `deleted`. Rows are never removed: deleting sets the flag. Additions use `append`, updates are matched by `id` and the most recent wins.

## Content rules

No source, no publication. Each lesson, guide and plan item names a source in `src/content/sources.json` (Santé publique France, ameli.fr, Santé.fr, Anses, Service-Public.fr, the French health ministry, WHO). Before changing a text, open its source and check the link.

The growth tables are the WHO Child Growth Standards (LMS values from 0 to 24 months), taken from the WHO [anthro](https://github.com/WorldHealthOrganization/anthro) package.
