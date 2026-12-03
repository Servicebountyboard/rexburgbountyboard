import type { Session } from "@supabase/supabase-js";

export function signupOutcome(session: Session | null, error: Error | null) {
  if (error) throw error;
  return session ? null : "If this address can be registered, look for an email with next steps. Already have an account? Sign in.";
}
