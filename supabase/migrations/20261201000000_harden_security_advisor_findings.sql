-- Harden Supabase Security Advisor findings verified against the live project.
-- Keeps XP exchange RPCs available while limiting SECURITY DEFINER execution
-- to the authenticated wrappers and trigger execution paths.

begin;

-- These trigger functions reference no relations by unqualified name.
alter function public.update_updated_at() set search_path = '';
alter function public.prevent_gold_transaction_changes() set search_path = '';
alter function public.apply_gold_transaction() set search_path = '';

-- Trigger functions are invoked by their attached triggers; they are not RPCs.
revoke all on function public.apply_gold_transaction() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.update_updated_at() from public, anon, authenticated;
revoke all on function public.prevent_gold_transaction_changes() from public, anon, authenticated;

-- Invoker wrappers retain the existing RPC interface without granting the
-- public API functions SECURITY DEFINER privileges.
create or replace function public.get_available_xp()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sign in to continue';
  end if;
  return rbb_private.available_xp_for_current_user();
end;
$function$;

create or replace function public.exchange_xp_for_gold(p_xp_amount integer, p_idempotency_key text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sign in to continue';
  end if;
  return rbb_private.exchange_xp_for_gold(p_xp_amount, p_idempotency_key);
end;
$function$;

-- This SECURITY DEFINER helper binds reads to auth.uid(), so it cannot be used
-- to inspect another user's spendable XP.
create or replace function rbb_private.available_xp_for_current_user()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign in to continue';
  end if;
  return rbb_private.available_xp(v_user_id);
end;
$function$;

revoke all on function rbb_private.available_xp_for_current_user() from public, anon, authenticated;
grant execute on function rbb_private.available_xp_for_current_user() to authenticated;
grant execute on function rbb_private.exchange_xp_for_gold(integer, text) to authenticated;

commit;
