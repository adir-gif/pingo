# Pingo

Hebrew-first, RTL habit app for kids (6–13): companion pet + daily task set + virtual-coin economy.
Parent zone (PIN-locked) is the paid side; the child loop is always free.

**Status:** Milestone 1 — child core loop end-to-end + minimum parent setup.

## Stack
- Expo SDK 56 + React Native 0.85 + TypeScript, expo-router (file routes).
- Zustand (app state) + TanStack Query (server state).
- Supabase (Postgres + Auth + RLS + security-definer RPCs).
- Reanimated 4 + Lottie for the instant pet celebration.
- i18next (Hebrew), forced RTL.

## Setup
See [SETUP.md](SETUP.md) for the non-technical, step-by-step account/DB setup.
Database migrations live in `supabase/migrations/` (run 0001 → 0004 in order).
Copy `.env.example` → `.env` and fill the two Supabase values.

## Architecture notes
- **Two zones:** `app/(child)` (open) and `app/(parent)` (PIN gate rendered inline in its layout).
- **Two-layer economy:** the coin draw runs only in the `complete_task` RPC; the client receives an
  experience payload (`revealAmount` + emotion) and never sees the odds in `reward_config`.
- **Sacred order:** mark done → instant celebration (optimistic, never blocked) → "?" → reveal.
- **No empty day:** `get_or_create_daily_set` fills recurring → templates → warm-up; 03:00 reset.
- **No child free-text → LLM:** the child zone has no text field that reaches a model; pet lines come
  from the curated `src/content/responseBank.ts`.

## Dev commands
- `npx tsc --noEmit` — typecheck
- `npx expo start` — Metro (preview in Expo Go)
- `npx expo export --platform android` — verify the bundle
- `eas build -p android --profile preview` — cloud APK (needs Expo login)

## Folder map
- `app/` — routes (boot, auth, parent, child)
- `src/features/*` — auth, family, parent, child, pet (data + UI)
- `src/content/` — shipped pet response bank
- `src/lib/` — supabase client, RTL bootstrap
- `src/state/` — zustand stores (auth, session)
- `supabase/migrations/` — SQL schema + RPCs
