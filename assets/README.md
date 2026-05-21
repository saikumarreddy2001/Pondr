# Pondr assets

This folder holds the app's visual assets. They are referenced from `app.json`.

## What should be here

| File | Size | Purpose |
| --- | --- | --- |
| `icon.png` | 1024×1024 | App icon (iOS + general use). Full-bleed, square. |
| `adaptive-icon.png` | 1024×1024, transparent bg | Android adaptive icon foreground. Android composites this onto the `adaptiveIcon.backgroundColor` defined in `app.json` (`#0A0A0F`). The visible symbol must stay inside the inner 66% safe zone — Android crops the outer ring. |
| `splash.png` | 1284×1284 or larger square | Splash screen image. The wordmark "Pondr" is baked in. |

All three are referenced in `app.json` under `expo.icon`, `expo.splash.image`, and `expo.android.adaptiveIcon.foregroundImage`.

## Verifying they're in place

```powershell
cd C:\Users\rames\clarity-ai
ls assets
# you should see icon.png, adaptive-icon.png, splash.png, and this README.md
```

If any are missing, the agent that generated them placed them at:

```
C:\Users\rames\.cursor\projects\...\assets\
```

(Look in the chat history for the exact path.) Copy them into `C:\Users\rames\clarity-ai\assets\` with the filenames in the table above.

## Replacing with your own

Drop in new images using the exact same filenames and dimensions. Then:

```powershell
npx expo start -c   # clear bundler cache so the new assets are picked up
```

For Play Store you'll also need (NOT stored in the app, just uploaded to Play Console):

- **Feature graphic**: 1024×500 — banner shown on your store listing
- **Phone screenshots**: 2–8 screenshots at 1080×1920 or higher
- Optional: 7-inch tablet, 10-inch tablet screenshots

Make those in Canva or Figma. See `DEPLOY.md` Step 9 for details.
