# Deploying Pondr to the Web

Your app already supports the web — `react-native-web` and `expo-router` are wired in. We'll export a static site and host it for **free** on Vercel (or Netlify / Cloudflare Pages — all work). No $25 fee, no review queue, **live in ~10 minutes**.

---

## ⚠️ Read this first — API key security

Same as the Play Store version: your `EXPO_PUBLIC_*` keys get inlined into the web bundle. Anyone with browser dev tools can read them in 5 seconds:

```
Open https://your-app.vercel.app
F12 → Sources tab → search for "gsk_" → there's your Groq key
```

On the **web** the risk is even more immediate than on mobile (no decompiling needed). Your options:

1. **Soft launch / private link** — share the URL only with a few people you trust. Watch the Groq dashboard for usage spikes. Rotate keys if anything looks off.
2. **Domain allow-list** — Tavily/Groq don't support origin restrictions, but **ElevenLabs does** — set "Allowed Origins" to your domain in your ElevenLabs dashboard to prevent random sites from using your TTS key.
3. **Proper fix: a tiny backend proxy.** Supabase Edge Functions (which you're already using for auth) can hold the keys server-side. Each agent calls your edge function instead of Groq/Tavily directly. ~half a day of work — say the word and I'll build it.

The walkthrough below ships behind a not-publicly-advertised URL, which is fine for early access. Build the proxy before you announce the link publicly.

---

## What works on web

| Feature | Web status |
| --- | --- |
| All chat / categories / sessions | ✅ Works |
| Web search (Tavily) | ✅ Works |
| Action plans / blind spots / insights | ✅ Works |
| Auth (email/password via Supabase) | ✅ Works (deep-link callback uses browser URL) |
| Local-only mode (no Supabase) | ✅ Works (uses `localStorage` via AsyncStorage shim) |
| ElevenLabs TTS playback | ✅ Works (HTML5 Audio) |
| Device TTS fallback | ✅ Works (browser SpeechSynthesis API) |
| Microphone recording → Whisper transcription | ✅ Works on Chrome / Edge / Firefox / Safari. Requires HTTPS (auto via Vercel/Netlify). Browser asks for mic permission first time. |
| Haptics | 🟡 No-op on web (silently does nothing) — fine |
| Blur effect on tabs / modals | 🟡 Works on modern browsers via CSS backdrop-filter |

I already patched the audio uploader (`services/groq.ts`) so blob-URL recordings from browsers are sent correctly to Groq Whisper. No change needed on your end.

---

## Step 1 — Local smoke test (2 min)

```powershell
cd C:\Users\rames\clarity-ai
npm run web
```

Wait for the bundler. It opens `http://localhost:8081` in your browser. Test:

1. Sign up (or use local mode)
2. Pick "Ask anything" → "What's the weather in Kansas today?"
3. Click the mic, grant permission, say something, click stop — should transcribe
4. Pick "Career" → "Should I take this promotion?" — should ask coaching question
5. After 5 turns, click "I'm done thinking" — should produce an action plan

If everything works locally, the deploy will work too.

If voice transcription fails on first try, **reload the page**. Browsers cache mic permission state and can get confused on first prompt.

---

## Step 2 — Build the static site

```powershell
npm run build:web
```

This runs `expo export --platform web` and produces a `dist/` folder with `index.html`, hashed JS bundles, and your assets.

To preview the production build locally before deploying:

```powershell
npm run preview:web
```

Opens `http://localhost:3000` (or similar). This is **exactly** what will be live.

---

## Step 3a — Deploy to Vercel (recommended, easiest)

### Option A: Drag and drop (zero config, 60 seconds)

1. Run `npm run build:web` to produce `dist/`
2. Go to https://vercel.com/new
3. Sign up free (with GitHub, Google, or email)
4. Click **"Import another project"** → **"Deploy without Git"** at the bottom, OR drag the entire `dist/` folder onto the Vercel dashboard
5. Vercel auto-detects it as a static site, asks for a project name → done
6. You get a URL like `https://pondr-abc123.vercel.app` instantly

### Option B: GitHub-connected (auto-deploy on every push)

This is better long-term — every `git push` triggers a new deploy.

1. Push your project to GitHub (private repo if you want — Vercel free tier supports private repos).
2. Vercel → https://vercel.com/new → import the repo.
3. Vercel reads `vercel.json` (already in your project) and uses:
   - **Framework Preset**: `Other` (leave as auto-detected)
   - **Build Command**: `npx expo export --platform web` (already in `vercel.json`)
   - **Output Directory**: `dist` (already in `vercel.json`)
4. **Environment variables** (critical) — click "Environment Variables" before the first deploy. Add each one **for all three environments** (Production / Preview / Development):
   ```
   EXPO_PUBLIC_GROQ_API_KEY = gsk_...
   EXPO_PUBLIC_ELEVENLABS_API_KEY = sk_...
   EXPO_PUBLIC_TAVILY_API_KEY = tvly-...
   EXPO_PUBLIC_SUPABASE_URL = https://....supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY = eyJ...
   EXPO_PUBLIC_APP_ENV = production
   ```
5. Click **Deploy**. Takes ~3-5 minutes the first time.

Done. Your app is live. Every future `git push` triggers a new deploy automatically.

### Custom domain (optional, free)

If you own a domain (e.g. `pondr.app`):

1. Vercel dashboard → your project → **Settings** → **Domains**
2. Add your domain → Vercel gives you DNS records to point at them
3. Update DNS at your registrar (Namecheap, GoDaddy, etc.) — usually one `CNAME` record
4. Wait ~10 minutes for DNS to propagate
5. Vercel auto-provisions a free Let's Encrypt SSL cert

If you don't own one, the `*.vercel.app` URL is perfectly fine to launch with.

---

## Step 3b — Alternative: Netlify

If you'd rather use Netlify (also free, also great):

1. Push to GitHub (or use Netlify's drag-and-drop with `dist/`)
2. https://app.netlify.com/start → connect GitHub → pick your repo
3. Netlify reads `netlify.toml` (already in your project) and configures itself:
   - **Build command**: `npx expo export --platform web`
   - **Publish directory**: `dist`
4. Click **"Site settings" → "Environment variables"** → add the same six `EXPO_PUBLIC_*` keys as above
5. **Deploy site**

URL: `https://your-site-name.netlify.app`. Custom domains free, SSL free.

---

## Step 3c — Alternative: Cloudflare Pages

Same idea, even more generous free tier (unlimited bandwidth):

1. https://pages.cloudflare.com → connect GitHub → pick repo
2. **Framework preset**: `None`
3. **Build command**: `npx expo export --platform web`
4. **Build output directory**: `dist`
5. **Environment variables**: same six keys as above
6. Save and deploy

URL: `https://pondr.pages.dev`.

---

## Step 4 — Configure Supabase for the web domain

If you wired up Supabase Auth, you need to allow your new URL:

1. Supabase Dashboard → your project → **Authentication** → **URL Configuration**
2. **Site URL**: paste your deployed URL (`https://pondr-abc123.vercel.app` or your custom domain)
3. **Redirect URLs**: add your URL with `/**` wildcard:
   ```
   https://pondr-abc123.vercel.app/**
   http://localhost:8081/**
   ```
4. Save

Without this step, signup confirmation emails will redirect to `localhost` and confuse users.

---

## Step 5 — Test the live site

Visit your deployed URL. Open browser dev tools (F12) → Console. Try:

1. Sign up / log in
2. Ask "what's the weather in Kansas" — should show search query in console logs
3. Try voice (Chrome/Edge work best — click mic, grant permission)
4. Try a thinking session, walk through 5 turns, generate an action plan

If anything fails, check the Console + Network tabs for errors. Common issues:

| Error | Cause | Fix |
| --- | --- | --- |
| Mic permission keeps re-prompting | Site is HTTP not HTTPS | Vercel/Netlify always serve HTTPS — make sure you're using the deployed URL, not localhost |
| "process is not defined" / "Buffer is not defined" | Old polyfill issue | Already handled by `react-native-url-polyfill` (in package.json). Run `npm install` if missing. |
| Auth redirects to localhost | Supabase Redirect URL still set to localhost | Step 4 above |
| Voice transcription returns silence | Browser didn't grant mic permission | Check the lock icon in the address bar → site settings → microphone: allow |
| Blank white screen | Routing issue, missing SPA fallback | `vercel.json` / `netlify.toml` already include `rewrites` for this. Re-deploy. |

---

## After launch — operating the web app

### Pushing updates

If you used GitHub-connected deploys:

```powershell
git add .
git commit -m "Tweaked prompts"
git push
```

Vercel/Netlify auto-rebuild and deploy. Takes ~2-3 minutes.

If you used drag-and-drop:

```powershell
npm run build:web
# then drag the new dist/ folder to Vercel again
```

### Rotating API keys

When (not if) one of your keys leaks:

1. Go to the provider dashboard (Groq, ElevenLabs, Tavily) → revoke the old key, generate a new one
2. Vercel dashboard → Settings → Environment Variables → update the value
3. Trigger a redeploy: Vercel dashboard → Deployments → click latest → "Redeploy"
4. (Optional) check `expo` env on EAS if you're also building mobile

### Watching usage

- **Vercel/Netlify dashboard**: bandwidth, requests, errors
- **Groq dashboard**: tokens per day, rate-limit hits, by API key
- **Tavily dashboard**: search credits remaining
- **ElevenLabs dashboard**: characters used, by API key
- **Supabase dashboard**: auth users, database rows, bandwidth

If you see weird spikes → keys are leaked → rotate.

---

## Comparing the three hosts

| Feature | Vercel | Netlify | Cloudflare Pages |
| --- | --- | --- | --- |
| Free tier | 100 GB bandwidth/mo | 100 GB bandwidth/mo | **Unlimited** bandwidth |
| Build minutes | 6000/mo | 300/mo | 500 builds/mo |
| HTTPS / SSL | ✅ Auto | ✅ Auto | ✅ Auto |
| Custom domain | ✅ Free | ✅ Free | ✅ Free |
| Git auto-deploy | ✅ | ✅ | ✅ |
| Setup complexity | Easiest | Easy | Easy |
| Best for | Default choice | Alternative | High-traffic / global edge |

My recommendation: **Vercel** for the first deploy. Switch later if you outgrow it (very rare for a 1-person app).

---

## Quick reference — the actual commands

```powershell
# Local dev
npm run web

# Build for production
npm run build:web

# Preview the production build locally
npm run preview:web

# Deploy: just `git push` if Vercel/Netlify connected to GitHub.
# Or drag dist/ onto vercel.com / app.netlify.com.
```

That's it. Your app is on the internet. 🚀
