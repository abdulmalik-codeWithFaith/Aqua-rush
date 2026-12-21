"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/lib/accountStore";

const field =
  "w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/40 outline-none transition focus:border-white/60";
const primary =
  "w-full rounded-full bg-white py-3 text-sm font-semibold tracking-[0.2em] text-[#0b2f44] transition active:scale-95 disabled:opacity-50";

export default function LoginPage() {
  const router = useRouter();
  const { status, init, signIn, signUp, signOut, claimUsername, resetPassword } = useAccount();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    if (status === "ready") router.replace("/play");
  }, [status, router]);

  const submitAuth = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = mode === "signin" ? await signIn(email, password) : await signUp(email, password);
    if (err) setError(err);
    setBusy(false);
  };
    const forgot = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) return setError("Type your email above first, then tap Forgot password.");
    setBusy(true);
    const err = await resetPassword(email);
    setBusy(false);
    if (err) setError(err);
    else setInfo("If an account exists for that email, a reset link is on its way. Check your spam folder too.");
  };
  const submitName = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await claimUsername(username);
    if (err) setError(err);
    setBusy(false);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0b2f44] px-6 text-white">
      <h1 className="text-3xl font-semibold tracking-[0.2em]">AQUA RUSH</h1>
      <p className="mt-2 text-[10px] tracking-[0.4em] text-white/60">RULE THE WATER</p>

      <div className="mt-10 w-full max-w-xs">
        {status === "loading" && (
          <p className="text-center text-xs tracking-[0.3em] text-white/60">LOADING</p>
        )}

        {status === "signedOut" && (
          <form onSubmit={submitAuth} className="flex flex-col gap-3">
            <p className="mb-2 text-center text-xs tracking-[0.3em] text-white/70">
              {mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT"}
            </p>
            <input
              className={field}
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              className={field}
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
            {error && <p className="text-xs text-[#ff9a8d]">{error}</p>}
            {info && <p className="text-xs text-[#9ee6b0]">{info}</p>}
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => void forgot()}
                className="self-start text-xs text-white/70 underline-offset-4 hover:underline"
              >
                Forgot password?
              </button>
            )}
            {mode === "signup" && (
              <p className="text-[11px] leading-relaxed text-white/50">
                By creating an account you agree to the{" "}
                <Link href="/terms" className="underline underline-offset-4">
                  Terms
                </Link>{" "}
                and the{" "}
                <Link href="/privacy" className="underline underline-offset-4">
                  Privacy Policy
                </Link>
                .
              </p>
            )}
            <button className={`${primary} mt-2`} disabled={busy}>
              {busy ? "PLEASE WAIT" : mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
              }}
              className="mt-1 text-xs text-white/70 underline-offset-4 hover:underline"
            >
              {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
          </form>
        )}

        {status === "needsUsername" && (
          <form onSubmit={submitName} className="flex flex-col gap-3">
            <p className="mb-2 text-center text-xs tracking-[0.3em] text-white/70">CHOOSE A USERNAME</p>
            <input
              className={field}
              placeholder="Username"
              autoComplete="off"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={16}
              required
            />
            <p className="text-[11px] text-white/50">
              3 to 16 letters, numbers or underscores. Friends find you by this name, and you can&apos;t change it later.
            </p>
            {error && <p className="text-xs text-[#ff9a8d]">{error}</p>}
            <button className={`${primary} mt-2`} disabled={busy}>
              {busy ? "PLEASE WAIT" : "CONTINUE"}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-1 text-xs text-white/70 underline-offset-4 hover:underline"
            >
              Use a different account
            </button>
          </form>
        )}
      </div>

      <Link href="/play" className="mt-10 text-xs tracking-[0.2em] text-white/60 hover:text-white">
        PLAY AS GUEST
      </Link>
    </main>
  );
}