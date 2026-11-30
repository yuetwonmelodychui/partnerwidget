# Unicorn Us: project brief

A private two-person app for Melody and her partner: a PWA to send each other updates, plus a Scriptable home screen widget that shows them. Free to run, no App Store, nothing to reinstall on the phones.

## About the user
- Melody is a web developer/designer (HTML, CSS, Bootstrap, JavaScript). She already deploys sites with GitHub Pages.
- She prefers short, easy-to-scan replies. Keep explanations brief and concrete.
- Devices: iPhone, iPad, Mac for both people. Widgets via the free Scriptable app (iOS 17+).

## What the app should do (first version)
- Login (email + password) with a shared "couple code" so only the two of them see each other's data.
- Mood: emoji + short text.
- "Thinking of you" and "Missing you" buttons (sets `thinking_at` + `ping_kind`).
- Unicorn points: you give your partner +1 (silly scoreboard). Points only change through the `give_point()` database function.
- "Last mad about" reason with a timestamp.
- Busy times (classes/meetings): weekly recurring blocks, or one-off by date. Widget shows "Busy until 11:15" or "Free until 2:00".
- Look: colors, font, background image upload. Each person's own theme styles their own widget.
- Later: calendar autolink (import a Google Calendar secret iCal URL to fill in busy times).

## Stack decisions
- Frontend: plain HTML/CSS/JS PWA, no build step, hosted on GitHub Pages.
- Backend: Supabase free tier (Auth + Postgres + Storage). Turn OFF "Confirm email" in Supabase Auth settings.
- Widget: Scriptable script that signs in with a stored email/password (kept in Keychain, entered once) and reads `profiles` via the Supabase REST API. Tapping the widget opens the PWA URL.
- Service worker is network-first so both phones always get the newest version.
- Widgets can't have real buttons or text boxes. Tapping opens the PWA to send things.

## Data model (see schema.sql, already written)
One `profiles` row per person: `couple_code, name, mood_emoji, mood_text, thinking_at, ping_kind, points, mad_reason, mad_at, busy (jsonb), theme (jsonb)`.
- Busy block: `{id, title, days:[0-6], date:"YYYY-MM-DD" (optional, one-off), start:"HH:MM", end:"HH:MM"}`, evaluated in the viewer's local time.
- Theme: `{bg1, bg2, accent, text, font: rounded|marker|chalk|avenir|georgia|mono, bgImage (public URL), dim (0-1)}`.
- Widget font names: rounded = Font.boldRoundedSystemFont, marker = MarkerFelt-Wide, chalk = ChalkboardSE-Bold, avenir = AvenirNext-Bold, georgia = Georgia-Bold, mono = CourierNewPS-BoldMT.

## File status
Done: `schema.sql`, `config.js`, `manifest.webmanifest`, `sw.js`, `index.html` (shell only).
To build:
1. `style.css`: mobile-first, soft unicorn look, cards, buttons.
2. `app.js`: auth view (sign in / create account with name + couple code), main view (partner card, send buttons, points, my mood, mad reason, busy times, look/theme with live preview, background image upload resized to about 1000px JPEG), 30-second refresh, toast messages. Include a DEMO mode (used when `config.js` is empty or `?demo` is in the URL) that stores fake data in localStorage so the UI can be previewed with no database.
3. `icon-180.png`, `icon-192.png`, `icon-512.png`: full-bleed pink-to-purple gradient with a white sparkle.
4. `widget.js`: Scriptable medium widget (partner mood, ping, both points, busy status, mad reason, my theme as background). Setup prompt on first run stores credentials in Keychain. Sets `widget.url` to the PWA URL.
5. `SETUP.md`: short numbered steps for Supabase project, running schema.sql, pasting keys into config.js, GitHub Pages deploy, installing Scriptable, and pasting widget.js.
6. Test in a headless browser (Playwright) in demo mode and check screenshots at phone width.

## Notes
- Escape all user text before putting it in HTML.
- Keep the widget's data fetch to one sign-in plus one `profiles` query so it stays fast.
