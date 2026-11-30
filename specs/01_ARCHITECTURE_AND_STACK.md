# 01 — Architecture, Tech Stack & Scalability

## 1. Technology Stack
- **Framework:** React 18+ with Vite (JavaScript or TypeScript — keep strict, clean, zero unused imports).
- **Routing:** `react-router-dom` v6+.
- **Styling:** Tailwind CSS + custom CSS utility classes for Apple Glassmorphism (`backdrop-filter: blur(22px)`).
- **Icons:** `lucide-react` (inline lightweight SVGs ONLY — ZERO icon images or muscle graphics stored in database).
- **Backend / Auth / DB:** `@supabase/supabase-js` v2+ (PostgreSQL + Google OAuth PKCE + Row Level Security).
- **PWA Engine:** `vite-plugin-pwa` (Workbox `generateSW` strategy).
- **Hosting / CI-CD:** GitHub Repository -> Netlify auto-deploy (`netlify.toml` + `public/_redirects`).

---

## 2. Modular Folder Structure
```text
G12-Gym-PWA/
├── public/
│   ├── _redirects
│   ├── logo.png
│   ├── favicon.png
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   └── pwa-512x512.png
├── supabase/
│   └── schema.sql
├── specs/
│   └── 01..06_*.md
├── src/
│   ├── lib/
│   │   ├── supabase.js          # Supabase singleton client (PKCE enabled)
│   │   └── whatsapp.js          # Hybrid Web Share API + wa.me builder
│   ├── contexts/
│   │   ├── AuthContext.jsx      # Session, profile, role/status, refreshProfile
│   │   └── ToastContext.jsx     # Sleek iOS-style floating glass notifications
│   ├── components/
│   │   ├── ui/                  # GlassCard, GlassButton, GlassModal, GlassInput, Skeleton
│   │   └── layout/              # ProtectedRoute, MemberShell, AdminShell
│   ├── features/
│   │   ├── auth/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── PendingApprovalPage.jsx
│   │   │   └── SuspendedPage.jsx
│   │   ├── member/
│   │   │   ├── MemberWorkoutTab.jsx
│   │   │   ├── MemberDietTab.jsx
│   │   │   ├── MemberCustomTab.jsx
│   │   │   └── MemberProfileCheckinTab.jsx
│   │   └── admin/               # ENTIRE FOLDER LAZY-LOADED VIA React.lazy()
│   │       ├── AdminDashboard.jsx
│   │       ├── MembersManager.jsx
│   │       ├── MemberDetailWorkspace.jsx
│   │       ├── ExerciseLibraryManager.jsx
│   │       ├── CourseBuilder.jsx
│   │       ├── DietManager.jsx
│   │       ├── CustomScheduleManager.jsx
│   │       └── AdminSettings.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── netlify.toml
├── vite.config.js
└── package.json
```

---

## 3. Performance & Supabase Free-Tier Engineering Rules
1. **Zero Binary Storage in Supabase:**
   - Do NOT create or use Supabase Storage buckets.
   - Member check-in photos (6 images) stay strictly in client-side browser memory (`URL.createObjectURL` with proper `revokeObjectURL` cleanup) and are sent directly via WhatsApp / Web Share API.
   - Exercise library and muscle sections are 100% lightweight text rows.
2. **Route-Based Code Splitting:**
   - Lazy-load the entire Admin Dashboard (`const AdminDashboard = React.lazy(() => import('./features/admin/AdminDashboard'))`) inside `<Suspense>`. Members must never download admin bundle code.
3. **Batched Relational Queries:**
   - Fetch member workout course (`member_courses` -> `course_days` -> `course_day_exercises`) in a single nested Supabase query ordered by `day_number` and `sort_order`.
   - Use optimistic UI updates with rollback on error when marking workout days complete or editing admin plans.
4. **Scalability:**
   - Multi-admin ready out of the box: promoting any user's `role` to `'admin'` in `profiles` grants full dashboard access automatically.
   - Snapshot pattern on `course_day_exercises` (`section_name_snapshot`, `exercise_name_snapshot`) guarantees existing member courses never break if the Admin renames or deletes exercises from the library later.
