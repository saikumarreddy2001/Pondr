# Deploying Pondr to the Google Play Store

End-to-end walkthrough. Budget ~2-3 hours your first time, including waiting on EAS to build the AAB and Google to verify your account.

---

## ⚠️ READ THIS FIRST — API key security

Your `.env` has three keys:

```env
EXPO_PUBLIC_GROQ_API_KEY=...
EXPO_PUBLIC_ELEVENLABS_API_KEY=...
EXPO_PUBLIC_TAVILY_API_KEY=...
```

The `EXPO_PUBLIC_` prefix means **these keys are inlined into your JavaScript bundle at build time**. Anyone who downloads your APK/AAB and runs `apktool` or similar can extract them in about 30 seconds. With your keys they can:

- Burn through your Groq free quota (or your paid bill if you upgrade).
- Drain your ElevenLabs character credits.
- Use your Tavily credits.

For a **public launch** you need a tiny backend that holds these keys and proxies the requests. Cheapest option: **Supabase Edge Functions** (you're already using Supabase for auth). Each agent in `agents/*` calls your edge function instead of calling Groq/ElevenLabs/Tavily directly.

**Your options:**

1. **Ship to Internal Testing only** (10 trusted testers). Keys at low risk. Ship today.
2. **Closed Beta** (up to 100 testers via opt-in link). Still relatively safe.
3. **Open / Production** — *do the proxy first.* Rotate any keys that have ever been in a public build.

The guide below ships to **Internal Testing** first, which is what you should do regardless.

---

## Step 0 — Drop your app assets in place

Three images were generated for you:

- `icon.png` (1024×1024, full-bleed app icon)
- `adaptive-icon.png` (1024×1024, transparent foreground for Android adaptive icon)
- `splash.png` (1284×1284, splash screen)

If they aren't in your project's `assets/` folder yet, copy them in. From PowerShell:

```powershell
cd C:\Users\rames\clarity-ai
# If the agent already wrote them there, this is a no-op. Otherwise copy from your Downloads.
ls assets
```

You should see `icon.png`, `adaptive-icon.png`, `splash.png`, and `README.md`. If not, save the three images I generated into `C:\Users\rames\clarity-ai\assets\` with those exact filenames.

> Note: the local project folder is still named `clarity-ai/` — the app name on Play Store is **Pondr**. The folder is just the working directory; renaming it would force a re-clone, which isn't worth it.

---

## Step 1 — Sign up & install tooling

### Expo account (free)

```powershell
npm install -g eas-cli
eas login
```

If you don't have an Expo account yet, sign up at https://expo.dev — free.

After login:

```powershell
eas whoami
```

Note your username (e.g. `ramesh123`). You'll plug it into `app.json` in Step 2.

### Google Play Console account ($25 one-time)

- Go to https://play.google.com/console
- Sign up as a **personal** or **organization** developer
- Pay the **$25 one-time registration fee** (lifetime)
- Verify your identity with a government ID (Google now requires this for new accounts — takes 1–3 days)

You **cannot** publish without this. Start it now even if you're not ready to ship yet.

---

## Step 2 — Wire up the EAS project

In `C:\Users\rames\clarity-ai`:

```powershell
eas init
```

This:

1. Creates an EAS project under your account
2. Writes your `projectId` into `app.json` (it'll replace `REPLACE_WITH_EAS_PROJECT_ID`)
3. Sets `owner` to your Expo username

After it finishes, open `app.json` and verify these are filled in:

```json
"extra": { "eas": { "projectId": "<some-uuid-here>" } },
"owner": "<your-expo-username>",
"updates": { "url": "https://u.expo.dev/<the-same-uuid-here>" }
```

If `updates.url` still says `REPLACE_WITH_EAS_PROJECT_ID`, paste your `projectId` into it. The two UUIDs must match.

### Confirm package name uniqueness

Open `app.json` and check `android.package`:

```json
"android": { "package": "com.pondr.app", ... }
```

`com.pondr.app` is a guess — if someone else owns it on Play Store, your upload will fail. Pick a guaranteed-unique name using **reverse-DNS of a domain you own** or `com.<yourgmailusername>.pondr`. Once you publish under a package name, **you can never change it**, so pick carefully.

If you change it, also change `ios.bundleIdentifier` to match.

---

## Step 3 — Set environment variables on EAS

Your `.env` file is local-only — EAS build runs in the cloud and won't see it. You have two options:

### Option A — Per-build env vars (simpler, less secure)

Already wired in `eas.json` under `build.production.env`. You'd add:

```json
"env": {
  "EXPO_PUBLIC_APP_ENV": "production",
  "EXPO_PUBLIC_GROQ_API_KEY": "gsk_...",
  "EXPO_PUBLIC_ELEVENLABS_API_KEY": "sk_...",
  "EXPO_PUBLIC_TAVILY_API_KEY": "tvly-...",
  "EXPO_PUBLIC_SUPABASE_URL": "https://....supabase.co",
  "EXPO_PUBLIC_SUPABASE_ANON_KEY": "eyJ..."
}
```

**Do not commit `eas.json` with real keys to a public Git repo.** Add it to `.gitignore` if going public.

### Option B — EAS secrets (recommended)

```powershell
eas env:create --scope project --visibility plaintext --name EXPO_PUBLIC_GROQ_API_KEY --value gsk_... --environment production
eas env:create --scope project --visibility plaintext --name EXPO_PUBLIC_ELEVENLABS_API_KEY --value sk_... --environment production
eas env:create --scope project --visibility plaintext --name EXPO_PUBLIC_TAVILY_API_KEY --value tvly-... --environment production
eas env:create --scope project --visibility plaintext --name EXPO_PUBLIC_APP_ENV --value production --environment production
```

(Add Supabase vars too if you wired Supabase.)

This is better because keys don't sit in your repo. They live on EAS servers.

---

## Step 4 — Smoke test with a Preview build

Before doing a production AAB, do an APK preview build you can sideload onto your phone:

```powershell
eas build --platform android --profile preview
```

- First build takes ~15-25 min. It runs on EAS cloud servers.
- When done, you get a download URL. Download the `.apk`.
- Email/transfer it to your phone, tap to install (enable "Install unknown apps" for whichever app delivered it).
- Test EVERYTHING:
  - Welcome / Login / Signup
  - All categories (general + thinking)
  - Voice recording → transcription
  - Web search (general category, ask the weather)
  - Action plan generation (career category, walk through 5 turns, tap "I'm done thinking")
  - ElevenLabs TTS

If anything breaks, fix it now. Once it's on Play Store, every update has a rollout delay.

---

## Step 5 — Bump version and build production AAB

Every Play Store upload needs a higher `versionCode` than the last one. EAS auto-increments if you use `autoIncrement: true` (already set in `eas.json`).

For the very first build:

```powershell
eas build --platform android --profile production
```

Same ~20-min wait. Output is a `.aab` (Android App Bundle) — NOT an APK. AAB is required for Play Store.

When done, download the `.aab` file. Save it locally — you'll upload it manually the first time.

---

## Step 6 — Create your Privacy Policy and host it

Play Store **requires** a public privacy policy URL. Without one, your app is rejected.

A template is provided at `PRIVACY.md`. It's pre-filled for Pondr's actual data flows (voice, AI, auth). Steps:

1. Open `PRIVACY.md`, find `[YOUR_NAME]`, `[YOUR_EMAIL]`, `[YOUR_COUNTRY]` and fill them in.
2. Host it somewhere public. Easiest free option:
   - Create a free GitHub repo named `pondr-privacy`
   - Add `PRIVACY.md` as the README
   - Enable GitHub Pages in Settings → Pages → Source: main branch
   - You'll get a URL like `https://<yourusername>.github.io/pondr-privacy/`
   - Or use **https://app.termly.io/** (free privacy policy generator)
   - Or **https://www.notion.so** — make a public page

Save that URL. You'll need it in Step 8.

---

## Step 7 — Create the app on Play Console

Go to https://play.google.com/console → **Create app**

| Field | Value |
| --- | --- |
| App name | Pondr |
| Default language | English (United States) |
| App or game | App |
| Free or paid | Free |
| Declarations | Check both: meets developer policy, US export laws |

Click **Create app**.

You'll land on the app dashboard. Notice the **Set up your app** checklist on the right. You have to complete every item before submitting.

---

## Step 8 — Fill out the required forms (45 min)

Work through them in order. Save as you go.

### App access
- "All functionality available without special access" (unless you require login — if you do, you need to give Google a test account email + password).

### Ads
- "No, my app does not contain ads"

### Content rating
- Take the questionnaire. Answer honestly. Pondr = no violence, no gambling, no explicit content → IARC will rate it **Everyone** or **Teen**.

### Target audience and content
- Target age group: **18 and over** (or 13+ if you want, but you'll then need extra family-safe disclosures).

### News app
- "Not a news app"

### COVID-19 contact tracing
- "Not a contact-tracing app"

### Data safety (the big one)

This is where you declare what data Pondr collects and how it's used. **Be accurate** — Google will reject you for lying.

| Data type | Collected? | Shared? | Required/Optional | Why |
| --- | --- | --- | --- | --- |
| Name | Yes | No | Optional | Profile display |
| Email address | Yes | No | Required (for sign-up) | Authentication |
| Voice or sound recordings | Yes | No (sent to Groq for transcription only, not stored) | Required | Voice-to-text transcription |
| App interactions / Other actions | Yes | No | Optional | Session history saved locally + in your Supabase |
| App info and performance / Crash logs | Optional | No | n/a | Only if you add a crash reporter later |

Check **"Encrypted in transit"** for all of them.
Check **"Users can request deletion"** — Supabase lets users delete their account.

### Government apps
- "Not a government app"

### Financial features
- "Does not contain financial features"

### Health
- "Does not contain health-related features" (Pondr is *general-purpose AI*, not a medical device — don't claim it's a therapist)

### Privacy policy
- URL from Step 6.

---

## Step 9 — Store listing

Sidebar → **Main store listing**

### Text fields

**Short description** (80 chars max):
```
Your AI thinking partner. Talk through decisions. Walk away with a plan.
```

**Full description** (4000 chars max):
```
Pondr is a voice-first AI thinking partner that helps you make better decisions.

What you can do:

🌐 ASK ANYTHING — Get instant, factual answers with live web search. Weather, news, sports scores, prices, definitions, translations, anything.

🎯 THINK THROUGH DECISIONS — Career moves, finances, relationships, business pivots, creative projects. Pondr asks the right questions to help you find your own answer, then drafts a personalized action plan you can save.

🎤 VOICE-FIRST — Tap the mic and talk like you would to a friend. Powered by Whisper for transcription and ElevenLabs for natural-sounding voices.

🧠 AGENTIC AI — Multiple specialized agents (question-asker, blind-spot detector, planner) work together to give you sharper thinking than a single chat model.

📊 INSIGHTS — Track patterns across your sessions: how often you think about each area of life, what categories dominate, how your streak is going.

Privacy:
- Your sessions can be stored locally or in your own private Supabase account.
- Voice clips are sent to AI providers for transcription only and not stored.
- You can delete your data at any time.

Built by [YOUR_NAME].
```

### Graphics

You'll need:
- **App icon**: `assets/icon.png` (the 1024×1024 you already have)
- **Feature graphic**: 1024×500 banner. Make one in Canva (free) — use the same purple-on-dark brand. Headline text: *"Your AI thinking partner."*
- **Phone screenshots**: 2–8 required. Take them on your phone after installing the preview build:
  1. Home screen with categories visible
  2. Inside a session, voice mode showing the mic + waveform
  3. Inside a session, chat mode mid-conversation
  4. The Action Plan modal with steps and blind spots
  5. Insights screen with the heatmap
  
  On Android: power + volume-down → screenshots. Email them to yourself, upload here.

- **App category**: Productivity (primary), Lifestyle (secondary)
- **Tags**: ai, productivity, thinking, journaling, voice-assistant, life-coach
- **Email**: your support email
- **Website** (optional): link to your privacy policy page or a landing page

Save.

---

## Step 10 — Set up Internal testing (your first release track)

Sidebar → **Testing → Internal testing**

1. Click **Create new release**
2. **Upload your AAB** from Step 5
3. **App signing**: accept Google Play App Signing (recommended — Google manages your signing key)
4. **Release name**: auto-fills from your version (e.g. `1.0.0 (1)`)
5. **Release notes**: 
   ```
   Initial release. Voice-first AI thinking partner with web search, action plans, and insights.
   ```
6. Click **Save** → **Review release** → **Start rollout to Internal testing**

### Add testers

Same screen → **Testers** tab → **Create email list** → add up to 100 Gmail addresses (yours + friends). Save. Copy the **opt-in URL** Google shows you (looks like `https://play.google.com/apps/internaltest/...`).

Send that URL to your testers. They open it on their phone, accept, and after ~5-15 min the app appears in their Play Store as installable.

This skips Play Store review entirely. Useful for fast iteration.

---

## Step 11 — Promote to Production (the actual launch)

Once you're happy with internal testing and you've done the API key proxy (see top warning):

Sidebar → **Production** → **Create new release** → **Promote release from → Internal testing**

Or upload a fresh AAB.

Add release notes, click **Review release**, then **Start rollout to Production**. Choose a rollout percentage (start at 20%, scale up over days). Google will review the app — first reviews take **3-7 days**. You'll get an email approval or a rejection with reasons.

---

## After launch — operating the app

### Push an update

Bump `versionCode` in `app.json` (or let `autoIncrement: true` do it):

```powershell
eas build --platform android --profile production
```

Then on Play Console → Production → Create release → upload new AAB → roll out.

### Over-the-air JS-only updates (no Play review!)

```powershell
eas update --branch production --message "Tweaked prompts for assistant mode"
```

Users get the update next time they open the app — no Play Store re-review. ONLY works for changes to JS/assets, not native modules. Free up to 1k MAU on Expo's hobby plan.

### Monitor

- **EAS dashboard** (https://expo.dev/accounts/<you>/projects/pondr) — builds, updates, errors
- **Play Console → Statistics** — installs, uninstalls, ratings, crashes
- **Groq / ElevenLabs / Tavily dashboards** — token usage, costs, rate-limit hits

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `eas build` fails with "package name already used" | Someone owns `com.pondr.app` on Play Store | Change `android.package` in `app.json` to a unique one |
| AAB upload rejected: "missing privacy policy" | URL not set on store listing | Step 6 + Step 9 |
| AAB upload rejected: "Microphone permission needs justification" | Data safety form says no audio collected | Re-do Data Safety form, mark voice as collected (transcription only) |
| App crashes on launch on real phone but works in Expo Go | Native module incompatibility | Run `npx expo-doctor` and `npx expo install --check` |
| OTA update doesn't reach users | `runtimeVersion` mismatch | A native code change requires a new AAB, not an OTA update |
| Rate-limited mid-session | Free Groq tier limit | Already handled with retry/backoff — or upgrade Groq tier |

---

## Quick reference — the actual commands you'll run

```powershell
# One-time
npm install -g eas-cli
eas login
eas init

# Each release
eas build --platform android --profile production
# wait ~20 min, download .aab, upload to Play Console

# JS-only hotfixes
eas update --branch production --message "fix"
```

That's it. Welcome to the Play Store. 🚀
