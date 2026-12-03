import type { Session, SupabaseClient } from "@supabase/supabase-js";

type SessionSource = Pick<SupabaseClient["auth"], "getSession" | "onAuthStateChange">;

export function observeAuthSession(auth: SessionSource, update: (session: Session | null, error: string | null) => void) {
  let active = true;
  let receivedAuthChange = false;
  const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
    if (!active || event === "INITIAL_SESSION") return;
    receivedAuthChange = true;
    update(session, null);
  });

  void auth.getSession().then(({ data, error }) => {
    if (active && !receivedAuthChange) update(error ? null : data.session, error?.message ?? null);
  }).catch((cause: unknown) => {
    if (active && !receivedAuthChange) {
      update(null, cause instanceof Error ? cause.message : "The session could not be restored.");
    }
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}
