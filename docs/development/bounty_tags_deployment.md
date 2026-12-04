# Bounty tag deployment

Deploy [the migration](../../supabase/migrations/20261203091140_create_bounty_with_tags.sql)
before releasing the matching mobile bundle. The migration adds a single
transactional create RPC and keeps the original `create_bounty` signature
available for existing clients. It uses the existing tag catalog and bounty/tag
relationships. The hosted project has both RPCs installed, and
`20261203091140` is recorded in the local and production migration histories.

## Database review

Read-only inspection of the hosted project on December 3, 2026 confirmed:

- PostgreSQL 17.6 has both tag tables, the expected foreign keys, a composite
  association primary key, an index on `bounty_tags.tag_id`, and a
  `bounty_tags.created_at` default of `now()`. The catalog contains 12 tags
  with named icons and hex colors. There are zero bounty-tag associations.
- RLS is enabled on both tag tables. The manually applied catalog, association,
  and restrictive visibility policies are present. Authenticated users have
  table-level SELECT on both tables. Anonymous users have no SELECT, and neither
  client role has INSERT, UPDATE, or DELETE.
- The configured publishable key returned HTTP 200 on Auth settings. The
  signed-out Data API probe returned HTTP 401 and PostgreSQL code `42501`
  for both `service_tags` and `bounty_status`. The gateway accepted the key
  and PostgreSQL denied the anonymous role access. Keep tag reads authenticated.
- The existing create and claim RPCs expose invoker wrappers in `public`
  and use definer helpers in `rbb_private`. The Data API rejected
  `Accept-Profile: rbb_private` with `PGRST106`. The revised migration
  follows that arrangement. The existing create helper enforces confirmed
  email, sets the posted status and reward, and writes status history.
  The existing claim helper locks the bounty, checks its stored poster and
  posted status, and rejects self-claims before inserting a claim.
- The two hosted migration sources, `20261201224453_harden_security_advisor_findings`
  and `20261202022853_optimize_passive_advisor_indexes`, were restored from
  their recorded statement text. Read-only MCP independently confirmed the
  new `20261203091140` production ledger row. Both deployed RPC bodies,
  execution grants, security modes, and fixed search paths matched the
  repository on the post-deployment check.

The existing authenticated table-level grants also cover `bounties.address`,
`bounties.location_lat`, `bounties.location_lng`, and `profiles.email` for
readable rows. The tag migration and queries do not select those fields.
Review the broader privacy issue separately with an inventory of existing
consumers before changing their grants.

### Legacy migration comparison

The three legacy versions have no production ledger entries. Their effects
were checked separately and their history was left unchanged.

| Version | Hosted result |
| --- | --- |
| `20261120000000` | The private settings table, exchange ledger, 100 XP rate, identity sequence, positive-value constraints, per-user idempotency constraint, and Gold triggers are present. RLS is enabled and client roles lack direct table and sequence privileges. Both private calculation and exchange bodies match the source. The December hardening migration changed the public RPCs to invokers that delegate to private helpers. Replaying the legacy SQL would replace the hardened wrappers. |
| `20261120000100` | All seven named tables already have effective authenticated SELECT, no anonymous SELECT, and active read policies. The intended access is present. |
| `20261120000150` | `public.get_xp_exchange_info()` is absent. The current mobile exchange screen requests it to load the rate, available XP, and Gold balance, so this screen cannot load those values through its current repository. The draft uses a public definer. Any follow-up should preserve the deployed public invoker and private helper pattern. |

### SQL Editor deployment

All three steps are complete for the current hosted project. These instructions
are for a future target that has yet to receive the migration.

1. In the project’s SQL Editor, run the full
   [20261203091140 migration](../../supabase/migrations/20261203091140_create_bounty_with_tags.sql)
   in one execution. It retains existing tag policies and table-level SELECT
   grants, repeats the existing privilege revocations, and creates both RPC
   functions in a transaction. No separate policy setup script is needed.
2. After it commits, check the RPC installation with this read-only query:

   ```sql
   select n.nspname as schema_name,
          p.prosecdef as security_definer,
          has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute,
          has_function_privilege('anon', p.oid, 'execute') as anon_execute
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where p.proname = 'create_bounty_with_tags'
     and n.nspname in ('public', 'rbb_private');
   ```

   Expect two rows. Only `rbb_private` should show `security_definer = true`.
   Both rows should grant execute to `authenticated` and deny it to `anon`.
3. SQL Editor execution does not record a CLI migration. An authorized operator
   can record **only this version** after confirming it applied successfully.
   From a checkout containing the migration, the Supabase CLI v3 command is:

   ```bash
   supabase migration repair --remote=hnqqbclzrxypukgmdajx --status applied 20261203091140
   ```

   Check `supabase_migrations.schema_migrations` afterward. Leave the three
   legacy versions out of this repair until their effects are reconciled.

### Staging checklist

1. In the target project, inspect the columns, foreign keys, primary keys,
   defaults, indexes, and grants for `bounties`, `bounty_status`,
   `bounty_tags`, and `service_tags`. Confirm the Data API exposes the two
   tag foreign keys, the catalog has approved entries, and the authenticated
   role can read the existing Board and status columns. Confirm that
   `bounty_tags.created_at` has a suitable default or permits null.
2. Inspect `pg_policies` and the table RLS flags. Tag association reads
   require both a readable parent bounty and a readable catalog tag. Existing
   policies can further limit access. The migration supplies read policies
   where the tables have no existing read policies. Confirm that the
   authenticated catalog is shared among users and that parent or tag policies
   do not reference `bounty_tags` recursively. Check existing write grants
   and policies for unintended client access.
3. Inspect the live definitions and privileges of `create_bounty` and
   `request_claim`. The new RPC delegates to the existing trusted create
   function by its five named arguments and checks the returned bounty
   belongs to `auth.uid()` before writing any associations. Confirm the inner
   function validates the authenticated caller, still applies the existing
   status and reward rules when called by the wrapper, and returns the new
   bounty ID. Verify that `request_claim` enforces the current status and
   rejects self-claims based on the stored poster and authenticated caller.
4. Run database advisors and the acceptance checks below before approving
   production deployment.

The create RPC grants execute access to authenticated users and grants no
direct client write access. Its fixed search path and ownership check constrain
the association insert. Invalid, duplicate, and missing IDs fail the request.
An association error rolls back the bounty creation. The app retains the draft
on failure. If the connection drops before a response arrives, check **My Posts**
before submitting again because the original request may have committed.

## Acceptance checks

- In staging with two authorized accounts, post bounties with zero, one, and
  multiple catalog tags. Compare the saved association rows with the selected
  tags. Reload Board cards and details in the second account and My Posts in
  the poster's account. Confirm signed-out creation and direct unauthorized
  association writes fail.
- As the second account, combine title and multiple tag filters against a
  result set of more than 20 bounties. Confirm a bounty with two matching tags
  appears once, all of its visible tags are shown, and successive pages remain
  ordered by creation time and bounty ID. Clear filters and trigger a retry
  after a deliberate network failure.
- As the poster, sign out and back in. Confirm the post stays in My Posts,
  the Board offers no claim action for it, and the deployed claim RPC rejects
  self-claims. As the second account, confirm an eligible claim succeeds.
- On Android and iOS, submit a Board search, dismiss with Back or Search,
  scroll and tap a filter or switch tabs. In a bounty conversation, open the
  keyboard on a small display, scroll messages, read the draft, and send a
  message. Verify it persists from the other participant's account.
- With the project's real Auth settings, try new and duplicate signups. Check
  confirmation behavior and the linked profile after onboarding. Start from
  fresh storage, restore a known session, sign out and relaunch, then sign in
  as the second account. Repeat with an expired refresh token.

The [SQL regression script](../../supabase/tests/bounty_tags.sql) runs with
`psql -f supabase/tests/bounty_tags.sql` against an empty, disposable PostgreSQL
database. It supplies a minimal local schema and verifies zero/one/multiple
tags, failed association rollback, role restrictions, and visibility in a
second account. It leaves test objects behind and must not run against a
shared or hosted project. The mobile test suite verifies the generated Data API
requests and auth response handling.
