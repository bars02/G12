# G12 Gym — Master Engineering Blueprint (For Google AntiGravity)

## Mission
Build a complete, production-ready, Arabic-first (RTL) Progressive Web Application (**G12**) for **G12 Gym** using **React + Vite + Tailwind CSS + Supabase + Netlify**.

You MUST read ALL specification files in `/specs` and use the pre-built production files in `/supabase`, `/public`, and root config files before generating code. Do NOT leave placeholders, mock data, or `// TODO` stubs.

---

## Pre-Built Files Already Provided in This Workspace
1. `supabase/schema.sql` — Complete PostgreSQL schema, triggers, atomic RPC (`complete_workout_day`), indexes, and strict Zero-Trust RLS policies. **Do not weaken or bypass any RLS policy.**
2. `public/logo.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/apple-touch-icon.png`, `public/favicon.png` — Official G12 brand assets already extracted and sized.
3. `netlify.toml` & `public/_redirects` — Production Netlify SPA routing and HTTP security headers.
4. `.env.example` & `.gitignore` — Environment variable template and repository hygiene.

---

## Specification Modules (Read All Before Coding)
1. `specs/01_ARCHITECTURE_AND_STACK.md` — Tech stack, modular folder tree, React.lazy code splitting, Free-Tier constraints.
2. `specs/02_DATABASE_AND_SECURITY.md` — Exact database contracts, RPCs, Zero-Trust RLS, privilege-escalation defense.
3. `specs/03_DESIGN_SYSTEM_UI_UX.md` — Dark Apple Glassmorphism (`#09090B`, `#DFF77B`, `#3981A8`), RTL Arabic typography, frosted glass icon pills, iPad-first Admin vs Mobile-first Member UX.
4. `specs/04_MEMBER_EXPERIENCE_LOGIC.md` — Passwordless Google OAuth, Approval Waiting Gate, Profile + 6-Photo Hybrid WhatsApp Check-In, Workout Course & Smart Auto-Reset Cycle, Diet Plan, Dynamic 3rd Custom Schedule.
5. `specs/05_ADMIN_DASHBOARD_LOGIC.md` — iPad-friendly split-pane Admin UI, Member Approvals, Exercise Library (Create Once, Reuse Forever), Workout Course Builder, Diet Library & Dual-Mode Assignment, Flexible 3rd Schedule Builder, Settings.
6. `specs/06_PWA_AND_DEPLOYMENT.md` — `vite-plugin-pwa` manifest (`G12`), iOS Safari standalone support, offline cache strategy, GitHub -> Netlify CI/CD.

---

## Mandatory Execution Order
1. **Initialize Vite + React + Tailwind CSS + PWA project** in the current directory without overwriting `supabase/`, `specs/`, `netlify.toml`, `public/logo.png`, `public/pwa-*.png`, `public/apple-touch-icon.png`, `public/favicon.png`, or `public/_redirects`.
2. **Install dependencies:** `@supabase/supabase-js`, `react-router-dom`, `lucide-react`, `vite-plugin-pwa`, `tailwindcss`, `@tailwindcss/postcss` (or Tailwind v3/v4 cleanly configured).
3. **Build Core Infrastructure (`src/lib/`, `src/contexts/`, `src/components/ui/`):**
   - Supabase client with PKCE Google OAuth.
   - AuthContext managing session, profile hydration, role (`admin`/`member`), and status (`pending`/`approved`/`suspended`).
   - Reusable Apple Glassmorphism UI primitives (`GlassCard`, `GlassButton`, `GlassInput`, `GlassModal`, `GlassBadge`, `Toast`).
4. **Build Auth & Access Gates (`src/features/auth/`):**
   - Passwordless Login Screen (**Continue with Google ONLY** — zero email/password forms).
   - Pending Approval Waiting Screen (shows `member_code`, refresh button, sign-out).
   - Suspended Screen & Protected Route Guards.
5. **Build Member Experience (`src/features/member/`):**
   - Floating glassmorphic Bottom Navigation Bar (4 tabs; dynamically hide Tab 4 if no active 3rd schedule).
   - Workout Course View + Smart Day Completion (`complete_workout_day` RPC) + Auto-Reset Cycle celebration.
   - Diet Plan View.
   - Dynamic 3rd Custom Schedule View.
   - Profile & 6-Photo Hybrid WhatsApp Check-In (`Web Share API` + `wa.me` fallback; ZERO image upload to Supabase).
6. **Build Admin Dashboard (`src/features/admin/` — Lazy-Loaded via `React.lazy`):**
   - Responsive iPad-first collapsible sidebar + split-pane layouts.
   - Members & Approvals Console (Pending / Approved / Suspended + Search by name/phone/`G12-XXXX`).
   - Exercise Library (Muscle Sections + Exercises created once, reused forever).
   - Interactive Member Course Builder (Days + Add from Library + Sets/Reps + Live Editing).
   - Diet Templates Library + Dual-Mode Member Diet Editor (Assign Full Template OR Add/Edit Individual Meals).
   - Flexible 3rd Custom Schedule Builder (Editable Tab Title + Custom Sections + Numbered Items `1, 2, 3...`).
   - Admin Settings Panel (Configure Gym WhatsApp Number & Default 3rd Tab Title).
7. **Verify Build & Quality:**
   - Run `npm run build` and fix every TypeScript/ESLint/Vite/CSS error until the production build succeeds cleanly with zero warnings/errors.
   - Verify RTL alignment, mobile viewport, iPad landscape/portrait layout, and PWA manifest generation.
