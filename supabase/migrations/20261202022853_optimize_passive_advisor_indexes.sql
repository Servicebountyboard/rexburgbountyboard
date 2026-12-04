-- Address the live Performance Advisor findings without changing table,
-- column, constraint, policy, function, or application query contracts.

-- Index foreign key columns that currently have no matching leading index.
create index if not exists idx_bounty_claim_status_history_claim
  on public.bounty_claim_status_history (bounty_claim_id);
create index if not exists idx_bounty_claim_status_history_status
  on public.bounty_claim_status_history (bounty_claim_status_id);
create index if not exists idx_bounty_claim_status_history_changed_by
  on public.bounty_claim_status_history (changed_by);
create index if not exists idx_bounty_messages_sender
  on public.bounty_messages (sender_id);
create index if not exists idx_bounty_revision_history_edited_by
  on public.bounty_revision_history (edited_by);
create index if not exists idx_bounty_status_history_bounty
  on public.bounty_status_history (bounty_id);
create index if not exists idx_bounty_status_history_status
  on public.bounty_status_history (bounty_status_id);
create index if not exists idx_bounty_status_history_changed_by
  on public.bounty_status_history (changed_by);
create index if not exists idx_bounty_submissions_reviewed_by
  on public.bounty_submissions (reviewed_by);
create index if not exists idx_conversations_created_by
  on public.conversations (created_by);
create index if not exists idx_friend_relationships_requested_by
  on public.friend_relationships (requested_by);
create index if not exists idx_gold_transactions_bounty
  on public.gold_transactions (bounty_id);
create index if not exists idx_gold_transactions_claim
  on public.gold_transactions (bounty_claim_id);
create index if not exists idx_message_attachments_uploaded_by
  on public.message_attachments (uploaded_by);
create index if not exists idx_notifications_bounty
  on public.notifications (bounty_id);
create index if not exists idx_reward_transactions_bounty
  on public.reward_transactions (bounty_id);
create index if not exists idx_reward_transactions_user
  on public.reward_transactions (user_id);
create index if not exists idx_user_ratings_rater
  on public.user_ratings (rater_id);

-- Remove only exact single-column indexes already covered by existing
-- non-partial B-tree indexes with the same leading column(s).
drop index if exists public.idx_bounties_status;
drop index if exists public.idx_messages_bounty;
drop index if exists public.idx_submissions_claim;
drop index if exists public.idx_notifications_user;
