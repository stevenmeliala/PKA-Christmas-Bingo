# Real-Time Multiplayer Event Bingo

A mobile-first, real-time multiplayer 3×3 Bingo web application designed for in-person events (~90+ participants). Players scan a QR code on their phone, register with their name, receive a random 4-digit Player ID, mingle to collect one signature per person for shared answers, and race to complete **3 different Bingo lines** for a Top 5 leaderboard spot.

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS v4, React Router, Lucide React, `qrcode`
- **Backend:** Supabase (PostgreSQL, Anonymous Authentication, Realtime, `SECURITY DEFINER` RPCs, Row Level Security)
- **Runtime & Package Manager:** Bun
- **Deployment:** Cloudflare Pages + Supabase hosted backend

## Project Structure

```text
src/
  components/         # Reusable accessible UI (ModalDialog, ConfirmDialog, ToastRegion, ThemeToggle, etc.)
  features/
    admin/            # Admin views (QR code, Question Editor, Lobby Monitor, Live Monitor, Final Results)
    auth/             # AuthContext, authService, AdminRoute
    bingo/            # Bingo logic (4x4 line detection), LobbyView, BingoGrid, BingoGameView, Profile, GameEnded
    leaderboard/      # Ranking helpers, leaderboardService, LeaderboardTable
    signatures/       # Signature validation, request dialog, banner, RequestsView
  hooks/              # useGame, usePlayerSession, useRealtimeGame, useBingoProgress, useSignatureRequests, useLeaderboard, useAdminGame, useTheme, useToast
  lib/                # Supabase client & error mapping
  pages/              # Route pages
  types/              # Domain TypeScript types
  utils/              # CSV export (with formula-injection protection), time formatting, Player ID normalization
supabase/
  config.toml         # Local Supabase config (anonymous sign-ins enabled)
  migrations/
    0001_initial_schema.sql
    0002_rls_policies.sql
    0003_rpc_functions.sql
    0004_advisor_hardening.sql
    0005_three_by_three_and_social_rules.sql
    0006_numeric_player_code.sql
  tests/
    rls_and_rpc.sql   # Executable PostgreSQL RLS & RPC verification suite
tests/                # Bun unit & lifecycle tests
```

## Privacy & Security Architecture

- **Private real names:** `public.players` RLS restricts `SELECT` to the owning player (`auth_user_id = auth.uid()`) or the game administrator (`is_game_admin(game_id)`). `players` is never added to `supabase_realtime`.
- **Anonymous public identity:** Participants share a random 4-digit `player_code` (`1000`–`9999`). Public leaderboards return `display_name = NULL`.
- **Server-authoritative mutations:** Direct `INSERT`/`UPDATE`/`DELETE` privileges on all public tables are revoked from `anon` and `authenticated`; all state transitions run through `SECURITY DEFINER` PostgreSQL RPCs with `SET search_path = ''`, row locks, unique constraints, 60-second request expiration, and per-player rate limits.
- **No hardcoded credentials:** All Supabase settings come from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Local Development

1. **Install dependencies:**

   ```sh
   bun install
   ```

2. **Configure environment variables:**

   ```sh
   cp .env.example .env
   ```

   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project (**Project Settings > API**).

3. **Run the dev server:**

   ```sh
   bun run dev
   ```

4. **Run typecheck, tests, and production build:**

   ```sh
   bun run typecheck
   bun test
   bun run build
   ```

## Supabase Backend Setup (Required Before Running Live)

No Supabase project or CLI is pre-configured in this workspace. Complete these steps in your Supabase project:

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Enable Anonymous Sign-Ins:** In **Authentication > Providers > Anonymous Sign-Ins**, enable **Allow anonymous sign-ins**.
3. **Apply the SQL migrations in order:**
   - Using Supabase CLI: `supabase db push`
   - Or paste and run each file in the Supabase **SQL Editor** in order:
     1. `supabase/migrations/0001_initial_schema.sql`
     2. `supabase/migrations/0002_rls_policies.sql`
     3. `supabase/migrations/0003_rpc_functions.sql`
4. **Create your Administrator user:**
   - Create an email/password user in **Authentication > Users**.
   - Copy that user's UUID and insert them into `public.admin_users` via the SQL Editor:
     ```sql
     INSERT INTO public.admin_users (user_id)
     VALUES ('YOUR-ADMIN-USER-UUID');
     ```
   - Organizers access the admin portal directly at `/admin/login` (it is intentionally not linked from the participant home page).
5. **Lock down public email sign-ups (recommended for events):** Once your admin user(s) exist, disable public email sign-ups in **Authentication > Providers > Email** (keep **Anonymous Sign-Ins** enabled).
6. **Verify database RLS & RPCs (optional):** Run the transactional SQL test suite against your database:
   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_rpc.sql
   ```
   (The test runs inside `BEGIN; ... ROLLBACK;` so it leaves zero test data behind.)

## Deploying to Cloudflare Pages

This project targets **Cloudflare Pages** (not Cloudflare Workers) under the project name `pkachristmasbingo` (`https://pkachristmasbingo.pages.dev`).

1. **Deploy via Wrangler CLI:**

   ```sh
   bunx wrangler login
   bun run deploy
   ```

   Or connect your repository in the **Cloudflare Pages** dashboard:
   - **Project name:** `pkachristmasbingo`
   - **Build command:** `bun run build`
   - **Build output directory:** `dist`
2. Add environment variables in **Pages > Settings > Environment variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. `public/_redirects` (`/* /index.html 200`) is already included so deep links like `/join/<GAME_ID>` and `/admin` work directly on Cloudflare Pages.
