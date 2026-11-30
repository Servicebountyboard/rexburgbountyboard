## Table `profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` | Primary |
| `username` | `varchar` |  Unique |
| `email` | `varchar` |  Nullable |
| `biography` | `text` |  Nullable |
| `total_points` | `int4` |  |
| `average_rating` | `numeric` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `avatar_path` | `text` |  Nullable |
| `total_gold` | `int4` |  |

## Table `bounty_status`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_status_id` | `int8` | Primary Identity |
| `status_name` | `varchar` |  Unique |

## Table `bounties`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_id` | `int8` | Primary Identity |
| `poster_id` | `uuid` |  |
| `bounty_status_id` | `int8` |  |
| `title` | `varchar` |  |
| `description` | `text` |  |
| `materials` | `text` |  Nullable |
| `estimated_minutes` | `int4` |  Nullable |
| `reward_points` | `int4` |  |
| `location_lat` | `numeric` |  Nullable |
| `location_lng` | `numeric` |  Nullable |
| `address` | `varchar` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `bounty_status_history`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_status_history_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `bounty_status_id` | `int8` |  |
| `changed_by` | `uuid` |  |
| `changed_at` | `timestamptz` |  |

## Table `bounty_claim_status`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_claim_status_id` | `int8` | Primary Identity |
| `status_name` | `varchar` |  Unique |

## Table `bounty_claims`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_claim_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `hunter_id` | `uuid` |  |
| `bounty_claim_status_id` | `int8` |  |
| `claim_message` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `bounty_claim_status_history`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_claim_status_history_id` | `int8` | Primary Identity |
| `bounty_claim_id` | `int8` |  |
| `bounty_claim_status_id` | `int8` |  |
| `changed_by` | `uuid` |  |
| `changed_at` | `timestamptz` |  |

## Table `bounty_submissions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `submission_id` | `int8` | Primary Identity |
| `bounty_claim_id` | `int8` |  |
| `submission_number` | `int4` |  |
| `submission_notes` | `text` |  Nullable |
| `submission_status` | `varchar` |  |
| `submitted_at` | `timestamptz` |  |
| `reviewed_by` | `uuid` |  Nullable |
| `reviewed_at` | `timestamptz` |  Nullable |
| `review_notes` | `text` |  Nullable |

## Table `bounty_messages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `message_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `sender_id` | `uuid` |  |
| `message_text` | `text` |  |
| `created_at` | `timestamptz` |  |

## Table `reward_transactions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `reward_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `bounty_claim_id` | `int8` |  Unique |
| `user_id` | `uuid` |  |
| `points` | `int4` |  |
| `reason` | `varchar` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `user_ratings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `rating_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `rater_id` | `uuid` |  |
| `recipient_id` | `uuid` |  |
| `rating` | `int4` |  |
| `review` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `notifications`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `notification_id` | `int8` | Primary Identity |
| `user_id` | `uuid` |  |
| `bounty_id` | `int8` |  Nullable |
| `notification_type` | `varchar` |  |
| `title` | `varchar` |  |
| `message` | `text` |  |
| `is_read` | `bool` |  |
| `created_at` | `timestamptz` |  |

## Table `bounty_revision_history`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `revision_id` | `int8` | Primary Identity |
| `bounty_id` | `int8` |  |
| `edited_by` | `uuid` |  |
| `revision_number` | `int4` |  |
| `title` | `varchar` |  |
| `description` | `text` |  |
| `materials` | `text` |  Nullable |
| `estimated_minutes` | `int4` |  Nullable |
| `reward_points` | `int4` |  Nullable |
| `address` | `varchar` |  Nullable |
| `edited_at` | `timestamptz` |  |

## Table `service_tags`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `tag_id` | `int8` | Primary Identity |
| `tag_name` | `varchar` |  Unique |
| `tag_slug` | `varchar` |  Unique |
| `icon_name` | `varchar` |  Nullable |
| `color` | `varchar` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `bounty_tags`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `bounty_id` | `int8` | Primary |
| `tag_id` | `int8` | Primary |
| `created_at` | `timestamptz` |  |

## Table `profile_service_tags`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` | Primary |
| `tag_id` | `int8` | Primary |
| `created_at` | `timestamptz` |  |

## Table `friend_relationships`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `friendship_id` | `int8` | Primary Identity |
| `user_low_id` | `uuid` |  |
| `user_high_id` | `uuid` |  |
| `requested_by` | `uuid` |  |
| `status` | `varchar` |  |
| `blocked_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `conversations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `conversation_id` | `int8` | Primary Identity |
| `conversation_type` | `varchar` |  |
| `conversation_name` | `varchar` |  Nullable |
| `created_by` | `uuid` |  |
| `bounty_id` | `int8` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `conversation_participants`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `conversation_id` | `int8` | Primary |
| `user_id` | `uuid` | Primary |
| `joined_at` | `timestamptz` |  |
| `last_read_at` | `timestamptz` |  Nullable |

## Table `direct_messages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `message_id` | `int8` | Primary Identity |
| `conversation_id` | `int8` |  |
| `sender_id` | `uuid` |  |
| `message_text` | `text` |  |
| `created_at` | `timestamptz` |  |

## Table `gold_transactions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `gold_transaction_id` | `int8` | Primary Identity |
| `user_id` | `uuid` |  |
| `amount` | `int4` |  |
| `transaction_type` | `varchar` |  |
| `reason` | `varchar` |  Nullable |
| `bounty_id` | `int8` |  Nullable |
| `bounty_claim_id` | `int8` |  Nullable |
| `idempotency_key` | `varchar` |  Nullable Unique |
| `created_at` | `timestamptz` |  |

## Table `message_attachments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `attachment_id` | `int8` | Primary Identity |
| `bounty_message_id` | `int8` |  Nullable |
| `direct_message_id` | `int8` |  Nullable |
| `uploaded_by` | `uuid` |  |
| `original_filename` | `varchar` |  |
| `storage_bucket` | `varchar` |  |
| `storage_path` | `text` |  |
| `mime_type` | `varchar` |  Nullable |
| `file_size_bytes` | `int8` |  Nullable |
| `created_at` | `timestamptz` |  |

## RLS Policies

### `profiles`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_profiles_read` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `bounties`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_bounties_read` | SELECT | authenticated | PERMISSIVE | `((poster_id = ( SELECT auth.uid() AS uid)) OR (bounty_status_id = ( SELECT bounty_status.bounty_status_id    FROM bounty_status   WHERE ((bounty_status.status_name)::text = 'POSTED'::text))) OR rbb_private.is_claimant(bounty_id))` | — |

### `bounty_status`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_bounty_status_read` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `bounty_claims`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_claims_read` | SELECT | authenticated | PERMISSIVE | `((hunter_id = ( SELECT auth.uid() AS uid)) OR rbb_private.is_poster(bounty_id))` | — |

### `bounty_submissions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_submissions_read` | SELECT | authenticated | PERMISSIVE | `rbb_private.can_access_claim(bounty_claim_id)` | — |

### `bounty_messages`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_messages_read` | SELECT | authenticated | PERMISSIVE | `rbb_private.is_accepted_participant(bounty_id)` | — |

### `notifications`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_notifications_read` | SELECT | authenticated | PERMISSIVE | `(user_id = ( SELECT auth.uid() AS uid))` | — |

### `reward_transactions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_rewards_read` | SELECT | authenticated | PERMISSIVE | `(user_id = ( SELECT auth.uid() AS uid))` | — |

### `user_ratings`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_ratings_read` | SELECT | authenticated | PERMISSIVE | `((rater_id = ( SELECT auth.uid() AS uid)) OR (recipient_id = ( SELECT auth.uid() AS uid)))` | — |

### `bounty_claim_status`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rbb_claim_status_read` | SELECT | authenticated | PERMISSIVE | `true` | — |