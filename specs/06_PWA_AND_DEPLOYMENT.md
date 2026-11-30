# 06 — PWA Configuration & Netlify Deployment

## 1. PWA Manifest & Service Worker (`vite.config.js`)
Use `vite-plugin-pwa` with `registerType: 'autoUpdate'`:
- `name`: `"G12"`
- `short_name`: `"G12"`
- `description`: `"منصة G12 لإدارة الكورسات التدريبية والأنظمة الغذائية"`
- `lang`: `"ar"`
- `dir`: `"rtl"`
- `start_url`: `"/"`
- `scope`: `"/"`
- `display`: `"standalone"`
- `orientation`: `"any"` (supports mobile portrait & iPad landscape)
- `background_color`: `"#09090B"`
- `theme_color`: `"#09090B"`
- `icons`:
  - `/pwa-192x192.png` (`192x192`, `image/png`, `purpose: "any"`)
  - `/pwa-512x512.png` (`512x512`, `image/png`, `purpose: "any maskable"`)

### Workbox Runtime Caching Strategy
- Precache static app shell (`js, css, html, png, svg, woff2`).
- Cache Google Fonts (`CacheFirst`, 1 year).
- **NEVER cache Supabase Auth endpoints (`/auth/v1/*`)** — keep them `NetworkOnly` so OAuth tokens never stale.
- For Supabase REST reads (`member_courses`, `member_diets`, `member_custom_schedules`), optionally allow `NetworkFirst` fallback so trainees can still view their loaded workout in low-signal gym basements, while mutations stay `NetworkOnly`.

---

## 2. iOS Safari Standalone Meta Tags (`index.html`)
Include in `<head>`:
```html
<meta name="theme-color" content="#09090B" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="G12" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="icon" type="image/png" href="/favicon.png" />
```
Also include a subtle, dismissible iOS/Android **"تثبيت تطبيق G12"** glass banner when the app is opened in a regular mobile browser (not yet in standalone mode):
- On Android Chrome: triggers `beforeinstallprompt`.
- On iOS Safari: shows a clean 2-step visual hint (`اضغط زر المشاركة ⬆️ ثم اختر "إضافة إلى الشاشة الرئيسية"`).

---

## 3. GitHub -> Netlify Deployment
- `netlify.toml` and `public/_redirects` are already configured in this repo.
- Required Netlify Environment Variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Supabase Auth -> URL Configuration:
  - **Site URL:** `https://<your-site>.netlify.app`
  - **Redirect URLs:** `https://<your-site>.netlify.app/**` and `http://localhost:5173/**`
