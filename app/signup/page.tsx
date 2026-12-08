"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail, User, Shield, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStudentStore } from "@/store/useStudent";

export default function SignupPage() {
  const router = useRouter();
  const hydrateFromSupabase = useStudentStore((s) => s.hydrateFromSupabase);

  const [name, setName] = useState("");
  const [usn, setUsn] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            usn: usn.trim().toUpperCase(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("invalid") && lower.includes("email")) {
          setErrorMsg(
            `${error.message}. If Supabase email confirmation is enabled without Custom SMTP, use an authorized team email or disable "Confirm email" in Supabase Auth settings.`
          );
        } else {
          setErrorMsg(error.message);
        }
        setLoading(false);
        return;
      }

      if (data.session) {
        await hydrateFromSupabase(true);
        router.push("/onboarding");
        router.refresh();
      } else {
        setConfirmationSent(true);
        setLoading(false);
      }
    } catch {
      setErrorMsg("Unable to create account right now. Please try again.");
      setLoading(false);
    }
  };

  if (confirmationSent) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md p-8 bg-white border border-border rounded-3xl shadow-cardHover text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-teal-soft text-teal mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="font-heading font-bold text-xl text-ink-900">Verify Your Email</h1>
          <p className="text-xs text-ink-500 leading-relaxed">
            We sent a confirmation link to <strong className="text-ink-900">{email}</strong>. Click the link in your inbox to activate your CareerIQ account and begin onboarding.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark transition-colors"
          >
            <span>Back to Sign In</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md p-8 bg-white border border-border rounded-3xl shadow-cardHover space-y-6">
        <div className="text-center space-y-1">
          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-heading font-extrabold mx-auto mb-3">
            CQ
          </div>
          <h1 className="font-heading font-bold text-2xl text-ink-900">Create Account</h1>
          <p className="text-xs text-ink-500">Student Career Readiness Portal</p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-coral flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">Full Name</label>
            <div className="relative">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 pl-10 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Aarav Sharma"
              />
              <User className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">University Seat Number (USN)</label>
            <div className="relative">
              <input
                type="text"
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 pl-10 rounded-xl border border-border text-sm uppercase font-mono focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="1BY23CS042"
              />
              <Shield className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">Institutional Email</label>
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
                placeholder="At least 6 characters"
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
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>Proceed to Diagnostic Setup</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-ink-500">
          Already registered?{" "}
          <Link href="/login" className="text-primary font-semibold hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
