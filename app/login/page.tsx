"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, GraduationCap, AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStudentStore } from "@/store/useStudent";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const callbackError = searchParams.get("error");

  const hydrateFromSupabase = useStudentStore((s) => s.hydrateFromSupabase);
  const { userId, userEmail, clearAuthSession } = useStudentStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    callbackError ? "Email confirmation link expired or invalid. Please sign in again." : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
        return;
      }

      await hydrateFromSupabase(true);
      const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";
      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMsg("Unable to connect to authentication service. Please try again.");
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearAuthSession();
    router.refresh();
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md p-8 bg-white border border-border rounded-3xl shadow-cardHover space-y-6">
        <div className="text-center space-y-1">
          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-heading font-extrabold mx-auto mb-3">
            CQ
          </div>
          <h1 className="font-heading font-bold text-2xl text-ink-900">Sign in to CareerIQ</h1>
          <p className="text-xs text-ink-500">Access your skill gap diagnostic and roadmap</p>
        </div>

        {userId && (
          <div className="p-3.5 rounded-2xl bg-primary-soft border border-primary/20 text-xs flex items-center justify-between gap-2">
            <div>
              <span className="text-ink-500 block">Signed in as</span>
              <strong className="text-ink-900 font-mono">{userEmail}</strong>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="px-3 py-1.5 rounded-xl bg-primary text-white font-semibold"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-border text-ink-700 font-semibold"
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-coral flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">
              Student / Faculty Email
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 pl-10 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="student@university.edu"
              />
              <Mail className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">Password</label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3.5 py-2.5 pl-10 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="••••••••"
              />
              <Lock className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-sm hover:bg-primary-dark disabled:opacity-60 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Log in to CareerIQ</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <Link
            href="/lecturer"
            className="w-full py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-ink-700 font-semibold text-xs transition-all flex items-center justify-center gap-2 hover:bg-slate-100"
          >
            <GraduationCap className="w-4 h-4" />
            <span>Open Faculty / Lecturer Intelligence</span>
          </Link>
        </form>

        <p className="text-center text-xs text-ink-500">
          New student?{" "}
          <Link href="/signup" className="text-primary font-semibold hover:underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center text-xs text-ink-500">
          Loading sign-in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
