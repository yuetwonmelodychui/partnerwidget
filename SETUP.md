# Setup — Scriptable widget (no website)

Two pieces:
- **Supabase** — a free online database that holds your two rows + the photos. Set up **once**.
- **Scriptable** — one script, added on **each** phone. It shows the widget and lets you update your status.

---

## Part A — Supabase (do once, ~15 min)

### 1. Make a free project
1. Go to **supabase.com** → sign up (free; you can use GitHub).
2. **New project** → name it (e.g. `us`), set a database password (save it), pick a nearby region.
3. Wait ~2 min for it to finish.

### 2. Create the table
1. Left sidebar → **SQL Editor** → **New query**.
2. Open `schema.sql`, copy everything, paste, click **Run**. Should say "Success."

### 3. Create the photos storage
1. Left sidebar → **Storage** → **New bucket**.
2. Name it exactly **`photos`**, turn **Public bucket ON**, create it.
3. Open the bucket → **Upload files** → upload all 12 images from the `img/rotation/` folder:
   `bubududu_foodie.jpg, bubududu_picnic.jpg, bubududu_hearthands.jpg, bubududu_wedding.jpg,
    bubududu_grass.jpg, bubududu_painting.jpg, bubududu_photography.jpg, bubududu_squish.jpg,
    bubududu_hair.jpg, bubududu_goofy.jpg, bubududu_fastfood.jpg, dudu_banana.jpg`

### 4. Copy your two keys
1. Left sidebar → **Project Settings** (gear) → **API**.
2. Copy the **Project URL** (like `https://abcd1234.supabase.co`).
3. Copy the **anon public** key (a long string).

Keep both handy for Part B.

---

## Part B — Put the widget code online (do once)

The phones download the widget code from your GitHub Pages site, so you can
update it later with a `git push` instead of re-pasting.

1. Make a GitHub repo for this folder (e.g. `us`) and push it.
2. Repo → **Settings → Pages** → Source: **Deploy from a branch**, `main`, `/ (root)` → Save.
3. After ~1 min, open `https://YOUR-USERNAME.github.io/us/widget-main.js` in a browser.
   You should see the code. That link is your **MAIN_URL**.

`widget-main.js` has **no keys in it**. The key stays in the loader on each phone.

---

## Part C — Scriptable (on EACH phone, one time only)

1. Open **Scriptable** → tap **+** to make a new script.
2. Open `loader.js`, copy everything, paste it in. Rename the script to `Us`.
3. Fill in the 4 lines at the top:
   - `SUPABASE_URL` — the Project URL from A-4
   - `SUPABASE_ANON_KEY` — the anon public key from A-4
   - `WHO` — `"a"` on **Melly's** phone, `"b"` on **Safally's** phone
   - `MAIN_URL` — the link from Part B
4. Tap ▶️ (play). A menu should pop up (Set my mood, etc.). This first run needs internet.
5. Add the widget: home screen → long-press → **+** → search **Scriptable** → pick **Small** → add.
6. Long-press the new widget → **Edit Widget** → **Script**: choose `Us`.

Done 🎉
- The widget **shows** your partner's mood, note, in-class status, unicorn points, and a photo that rotates hourly.
- **Tap the widget** → the menu opens so you can update your own status.
- iOS refreshes widgets on its own (usually every 15–60 min).

---

## Changing things later

**Widget code (layout, menu, emojis, point amounts, new features):**
edit `widget-main.js` → `git push`. Both phones get it on their next refresh
(GitHub Pages can take a few minutes). Nothing to re-paste.
- Offline? The phone uses the last copy it saved.
- Pushed a typo? Phones ignore code that doesn't compile and keep the last good copy.
- Want it right away? Open Scriptable and run `Us` once.

**Lists in the database (no push needed):** Supabase → **Table Editor** → `config`
→ edit `miss_messages`, `schedules`, or `rotation` (they're JSON).
- **New photos:** upload to the `photos` bucket, then add the filename to `rotation`.

*Old files:* `widget.js`, `widget_melly.js`, `widget_safally.js` are the pre-loader
versions. You don't need them once both phones run the loader.

*(The `index.html` / `app.js` / `style.css` files are an optional web version — you don't need them for the Scriptable setup.)*
