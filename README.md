# Rexburg Bounty Board

Rexburg Bounty Board is an Expo/React Native application for coordinating
one-on-one acts of service in Rexburg, Idaho.

# Team Members
- Bridger
- Bryce
- Kona
- Sam

## Software Description
The Rexburg Bounty Board is an app that allows smaller end service opportunities to be found with ease.
People with needs can ask for service and those looking to do service can help using our bounty board.

## Repository structure

```text
mobile/                Expo application
supabase/migrations/   SQL changes with application-status notes
docs/development/      Database reference; verify against the deployed schema
rexburg-site-plan/     Historical HTML/CSS planning reference
```

## Local development

Prerequisites: Node.js 22.13.0 or newer and npm. The mobile package currently
declares Expo SDK 57.

Create `mobile/.env.local` using the variable names in `mobile/.env.example`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Obtain the Project URL and publishable key from the Supabase project dashboard's
API settings. Never use a service-role key. Real environment files are ignored
by Git; restart Expo after changing them.

```powershell
cd mobile
npm.cmd install
npm.cmd start
```

## Quality checks

Run these from `mobile/` before opening a pull request:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run check:expo
npm.cmd run doctor
npm.cmd run export:web
```

These commands check types, lint rules, dependency compatibility, Expo project
health, and production web bundling. They do not verify live database workflows
or native-device behavior. See [mobile/README.md](mobile/README.md) for details.

## Project status

The app uses Supabase Auth and feature repositories through the shared client
in `mobile/src/lib/supabase.ts`. With configuration present, the client is
initialized by the running app. Source code connects profiles, bounty browsing
and creation, claims, work review, bounty chat, notifications, ratings, reward
history, and XP-to-gold exchange to database queries or RPCs.

The Board combines title search with optional Supabase service tags. A bounty
matches if its title matches and it has any selected tag. Tagged posting and
tag reads require the database release described in
[Bounty tag deployment](docs/development/bounty_tags_deployment.md).

Friends-only direct messaging is not implemented in the current UI. Legacy
preview fixtures remain under `mobile/src/data/` but are not imported by the
active screens. They must not become a fallback for unavailable backend data.

Repository wiring does not establish that deployed tables, grants, policies,
or RPCs support every operation. Migration files distinguish owner-reported
application from unapplied drafts. Confirm deployment state and exercise real
workflows before claiming live integration is verified.

## Reflections

What was learned?
- Creating a large scale application in a group project setting
- Creating said app using AI effectively
- How to follow a workflow and work using agents
- Front end, back end, and database administration
What can be improved?
- Front end security
Future Plans
- Sponsored Bounties
