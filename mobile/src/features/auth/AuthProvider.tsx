import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import type { Session } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { supabase, supabaseConfigurationError } from "../../lib/supabase";
import { observeAuthSession } from "./observeAuthSession";
import { signupOutcome } from "./signupOutcome";

type AuthContextValue = {
  session: Session | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<ReturnType<typeof signupOutcome>>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function messageFor(error: unknown) {
  return error instanceof Error ? error.message : "The authentication request failed. Please try again.";
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(supabaseConfigurationError);

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase;

    const stopObserving = observeAuthSession(auth, (nextSession, sessionError) => {
      setSession(nextSession);
      setError(sessionError);
      setLoading(false);
    });

    const refreshSubscription = Platform.OS === "web" ? null : AppState.addEventListener("change", (state) => {
      void (state === "active" ? auth.startAutoRefresh() : auth.stopAutoRefresh());
    });

    return () => {
      stopObserving();
      refreshSubscription?.remove();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    loading,
    error,
    async signIn(email, password) {
      if (!supabase) throw new Error(supabaseConfigurationError ?? "Supabase is not configured.");
      setError(null);
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authError.message);
        throw authError;
      }
    },
    async signUp(email, password, username) {
      if (!supabase) throw new Error(supabaseConfigurationError ?? "Supabase is not configured.");
      setError(null);
      try {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } },
        });
        return signupOutcome(data.session, authError);
      } catch (cause) {
        setError(messageFor(cause));
        throw cause;
      }
    },
    async signOut() {
      if (!supabase) throw new Error(supabaseConfigurationError ?? "Supabase is not configured.");
      setError(null);
      const { error: authError } = await supabase.auth.signOut({ scope: "local" });
      if (authError) {
        setError(authError.message);
        throw authError;
      }
    },
  }), [session, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
