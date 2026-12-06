"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useStudentStore } from "@/store/useStudent";

export function SupabaseHydrator() {
  const hydrateFromSupabase = useStudentStore((s) => s.hydrateFromSupabase);
  const clearAuthSession = useStudentStore((s) => s.clearAuthSession);

  useEffect(() => {
    void hydrateFromSupabase();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        void hydrateFromSupabase(true);
      } else if (event === "SIGNED_OUT") {
        clearAuthSession();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [hydrateFromSupabase, clearAuthSession]);

  return null;
}
