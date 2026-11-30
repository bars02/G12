# 03 — Visual Design System (Dark Apple Glassmorphism)

## 1. Brand Identity & Color Tokens (Extracted Directly from G12 Logo)
Use these exact design tokens in Tailwind / `index.css`:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#09090B` | Main app background (Deep Obsidian) |
| `--bg-ambient-lime` | `rgba(223, 247, 123, 0.07)` | Subtle top-right ambient radial glow |
| `--bg-ambient-blue` | `rgba(40, 118, 178, 0.08)` | Subtle bottom-left ambient radial glow |
| `--glass-surface` | `rgba(24, 24, 27, 0.58)` | Cards, sheets, navbars (`backdrop-filter: blur(22px)`) |
| `--glass-surface-elevated` | `rgba(39, 39, 42, 0.65)` | Modals, active dropdowns, floating pill bars |
| `--glass-border` | `rgba(255, 255, 255, 0.09)` | Hairline crisp glass borders |
| `--glass-highlight` | `rgba(255, 255, 255, 0.14)` | Top-edge subtle glass reflection (`inset 0 1px 0`) |
| `--brand-lime` | `#DFF77B` | Primary CTA buttons, active tabs, completed checkmarks, glow accents |
| `--brand-lime-text` | `#09090B` | High-contrast dark ink on lime buttons |
| `--brand-blue` | `#3981A8` | Secondary badges, `G12-XXXX` Member ID pills, informational highlights |
| `--text-primary` | `#F4F4F5` | Primary headings & readable body copy |
| `--text-secondary` | `#A1A1AA` | Labels, subtitles, metadata |
| `--danger` | `#EF4444` | Delete actions / suspended status |

---

## 2. Typography & RTL Rules
- Set `<html lang="ar" dir="rtl" class="dark">` in `index.html`.
- Font Stack (Apple Human Interface feel for Arabic + Latin numerals):
  ```css
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Arabic", "IBM Plex Sans Arabic", system-ui, sans-serif;
  ```
- Load `IBM Plex Sans Arabic` (weights `400, 500, 600, 700`) via Google Fonts in `index.html` as crisp cross-platform fallback for Android & Windows.
- Use `tabular-nums` for Sets × Reps, Member Codes (`G12-1001`), heights, weights, and cycle counts.

---

## 3. Frosted Glass Icon Containers ("أيقونات كلاس مغبشة بلور")
- All primary UI icons (navigation bar, section headers, dashboard KPIs, action buttons) live inside frosted glass squircles (`rounded-2xl`):
  ```css
  .glass-icon-pill {
    background: linear-gradient(145deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.12);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 8px 20px rgba(0, 0, 0, 0.35);
  }
  ```
- **Workout Content Rule (Strict):** Inside workout days, do NOT render heavy muscle illustrations or uploaded icon images. Group exercises cleanly under crisp glass section pills (e.g., `الصدر`, `الباي`) using pure typography and subtle lime/blue accents so the UI stays fast, calm, and zero-clutter.

---

## 4. Layout & Device Ergonomics
- **Member Interface (Mobile-First):**
  - Clean header with G12 logo (`/logo.png`), member greeting, `member_code` badge, and quick Admin switch button (visible ONLY if `role === 'admin'`).
  - Floating bottom glass tab bar (`fixed bottom-4 inset-x-4 max-w-md mx-auto rounded-3xl`) with safe-area padding (`env(safe-area-inset-bottom)` for iPhone home indicator).
  - Generous spacing, smooth micro-animations (`transition-all duration-200`), zero visual noise.
- **Admin Dashboard (Tablet / iPad-First):**
  - Optimized specifically for iPad landscape (`1024px–1366px`) and portrait (`768px–1024px`), plus desktop & mobile fallback.
  - Persistent frosted sidebar on `md:` and above; smooth slide-over drawer on mobile.
  - Split-pane Course Builder & Member Workspace so the coach can see the Member's Days on one side and pick Exercises/Sections with single taps on the other side (`min-h-[44px]` Apple touch targets on every button/chip).
