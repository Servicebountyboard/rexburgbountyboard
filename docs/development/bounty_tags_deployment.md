# Bounty tag deployment

Deploy [the migration](../../supabase/migrations/20261203091140_create_bounty_with_tags.sql)
before releasing the matching mobile bundle. The migration adds a single
transactional create RPC and keeps the original `create_bounty` signature
available for existing clients. It uses the existing tag catalog and bounty/tag
relationships. The review copy has not been applied to the hosted project.

## Database review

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
4. Reconcile the target's migration history before applying this reviewed
   migration in staging. The migrations directory also contains historical
   scripts with their own deployment notes. Run database advisors and the
   acceptance checks below before approving the production deployment.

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
