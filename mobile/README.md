# Mobile application

The client declares Expo SDK 57 and uses Expo Router, React Native, React 19,
and TypeScript. Node.js 22.13.0 or newer and npm are required.

## Setup

From the `mobile/` directory, install dependencies:

```powershell
npm.cmd install
```

Before starting Expo, create `.env.local` in this directory (the repository path
is `mobile/.env.local`) with the variable names from `.env.example`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Get the Project URL and publishable key from the Supabase project's API settings.
Use the publishable key (or legacy anon key), never a service-role key. The
local `.env.local` file is ignored by Git. Restart Expo after changing it.

Then run `npm.cmd start`. When either variable is missing, the app displays a
configuration error instead of creating the Supabase client or loading fixtures.

## Commands

- `npm.cmd start` starts Expo.
- `npm.cmd run start:clear` starts Expo with a clean Metro cache.
- `npm.cmd run android`, `ios`, or `web` starts a platform target.
- `npm.cmd run export:web` builds the production web bundle.
- `npm.cmd run export:all` builds production bundles for Android, iOS, and web.
  Both commands clear Metro's cache before bundling so a previous export with
  different Supabase environment values cannot supply stale JavaScript.
- `npm.cmd run check:expo` checks SDK dependency compatibility.
- `npm.cmd run doctor` runs the complete Expo project diagnostic.
- `npm.cmd run typecheck` checks TypeScript.
- `npm.cmd run lint` checks source quality.
- `npm.cmd test` runs the repository and authentication regression tests.

## Application and database status

- `src/app/_layout.tsx` mounts `AuthProvider`; `src/app/index.tsx` handles sign-in,
  sign-up, session loading, and fetching the authenticated user's profile.
- `src/lib/supabase.ts` creates the shared client when both environment values
  are present. Auth sessions persist using AsyncStorage on native platforms and
  the Supabase client's default browser storage on web. Theme preference is also
  stored locally; domain records are requested from Supabase.
- A previously authenticated installation or browser profile can restore its
  session. Cloning the repository does not copy that session. On a shared
  device, use **Profile → Account Settings → Sign out** before handing it off.
- `src/components/AuthenticatedApp.tsx` renders Chat, Board, and Profile tabs.
  Profile provides My Bounties, My Reviews, Stats & History, Notifications, and
  Account Settings.
- Feature repositories under `src/features/` query profiles, bounties, claims,
  bounty messages, notifications, ratings, and reward history. Mutations call
  RPCs for bounty creation, claims, work review, messages, ratings, notification
  reads, and XP-to-gold exchange.
- The exchange UI requests the server's rate and available XP. The SQL design
  keeps lifetime XP separate from spendable XP; deployment must be confirmed.
- The Board lets posters select catalog tags when posting. Tags appear on Board
  cards, details, and My Posts. Title search matches alongside any selected tag.
  See the [deployment and verification steps](../docs/development/bounty_tags_deployment.md).
- Friend messaging is shown as unavailable. Public profile browsing/editing,
  profile service-tag editing, attachments, and password recovery are not implemented
  in the current screens. Do not infer their support from planning documents.
- Legacy `src/data/fixtures.ts` and `previewRepository.ts` are outside the active
  screen import path and must not supply fallback application records.

The database reference at `../docs/development/database_schema.md` is maintained
separately; confirm its coverage and freshness. Check the deployed schema, grants,
RLS, functions, triggers, and storage before changing data access. SQL under
`../supabase/migrations/` includes owner-reported application and unapplied drafts;
file presence is not proof of deployment. Source wiring and successful static
checks do not establish successful live workflows.
