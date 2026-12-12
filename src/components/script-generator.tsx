"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { TONES, type ScriptResult, type Tone } from "@/lib/script";
import { supabase } from "@/lib/supabase";

const TONE_HINTS: Record<Tone, string> = {
  Educational: "Clear, useful, and easy to follow",
  Storytelling: "A moment first, then the point",
  "Fast-Paced": "Short lines and high energy",
};

interface SavedScript {
  id: string;
  topic: string;
  tone: string;
  hooks: string[];
  script: string;
  created_at: string;
}

export function ScriptGenerator() {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<Tone>("Educational");
  const [result, setResult] = useState<ScriptResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<"hooks" | "script" | null>(null);
  const outputRef = useRef<HTMLElement>(null);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");

  // Saved scripts state
  const [savedScripts, setSavedScripts] = useState<SavedScript[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");

  const fetchSavedScripts = useCallback(async () => {
    setHistoryLoading(true);
    const { data, error: fetchError } = await supabase
      .from("scripts")
      .select("id, topic, tone, hooks, script, created_at")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setSaveStatus(`Could not load saved scripts: ${fetchError.message}`);
    } else {
      const normalized = (data ?? []).map((row) => ({
        ...row,
        hooks: Array.isArray(row.hooks) ? row.hooks : [],
      })) as SavedScript[];
      setSavedScripts(normalized);
    }
    setHistoryLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      fetchSavedScripts();
    } else {
      setSavedScripts([]);
      setSaveStatus("");
    }
  }, [user, fetchSavedScripts]);

  useEffect(() => {
    if (error || result) {
      outputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [error, result]);

  async function onAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthLoading(true);

    try {
      if (authMode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (signUpError) {
          setAuthError(signUpError.message);
          return;
        }

        if (!data.session) {
          setAuthNotice("Account created. Check your inbox to confirm your email, then sign in.");
        } else {
          setAuthNotice("Account created and signed in.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setAuthError(signInError.message);
          return;
        }
      }

      setEmail("");
      setPassword("");
    } finally {
      setAuthLoading(false);
    }
  }

  async function onSignOut() {
    await supabase.auth.signOut();
    setAuthNotice("");
    setAuthError("");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaveStatus("");
    setCopied(null);
    setLoading(true);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, tone }),
      });
      const data = (await response.json()) as ScriptResult & { error?: string };

      if (!response.ok) {
        setResult(null);
        setError(data.error ?? "Something went wrong. Try again.");
        return;
      }

      setResult({ hooks: data.hooks, script: data.script });

      if (user) {
        const { error: insertError } = await supabase.from("scripts").insert({
          user_id: user.id,
          topic: topic.trim(),
          tone,
          hooks: data.hooks,
          script: data.script,
        });

        if (insertError) {
          setSaveStatus(`Generated, but failed to save: ${insertError.message}`);
        } else {
          setSaveStatus("Saved to your account.");
          await fetchSavedScripts();
        }
      }
    } catch {
      setResult(null);
      setError("Could not reach the server. Check that the app is still running.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(kind: "hooks" | "script", text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
  }

  function loadSavedScript(item: SavedScript) {
    setTopic(item.topic);
    if (TONES.includes(item.tone as Tone)) {
      setTone(item.tone as Tone);
    }
    setResult({ hooks: item.hooks as [string, string, string], script: item.script });
    setError("");
    setSaveStatus("");
  }

  const wordCount = result ? result.script.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <div className="space-y-8">
      {/* Auth Bar */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#ff8a70] uppercase">
                Signed in
              </p>
              <p className="mt-1 text-sm text-zinc-200">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:bg-white/5"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <form onSubmit={onAuthSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium tracking-[0.18em] text-[#ff8a70] uppercase">
                  Save your scripts
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {authMode === "signin"
                    ? "Sign in to auto-save every generated script."
                    : "Create an account to build your script library."}
                </p>
              </div>
              <div className="flex rounded-full border border-white/10 bg-black/40 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signin");
                    setAuthError("");
                    setAuthNotice("");
                  }}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    authMode === "signin"
                      ? "bg-[#ff5a36] text-[#1a0906]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthError("");
                    setAuthNotice("");
                  }}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    authMode === "signup"
                      ? "bg-[#ff5a36] text-[#1a0906]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-zinc-50 outline-none transition placeholder:text-zinc-500 focus:border-[#ff5a36]/70 focus:ring-4 focus:ring-[#ff5a36]/15"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password (min 6 chars)"
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-zinc-50 outline-none transition placeholder:text-zinc-500 focus:border-[#ff5a36]/70 focus:ring-4 focus:ring-[#ff5a36]/15"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="rounded-full bg-[#ff5a36] px-6 py-2.5 text-sm font-semibold text-[#1a0906] transition hover:bg-[#ff704f] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500"
              >
                {authLoading
                  ? "Working…"
                  : authMode === "signin"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </div>

            {authError ? (
              <p className="text-xs text-red-300">{authError}</p>
            ) : null}
            {authNotice ? (
              <p className="text-xs text-emerald-300">{authNotice}</p>
            ) : null}
          </form>
        )}
      </section>

      {/* Main Generator + Output */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <form
          onSubmit={onSubmit}
          className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_20px_80px_-40px_rgba(255,90,54,0.45)] sm:p-8"
        >
          <div className="space-y-2">
            <label htmlFor="topic" className="text-sm font-medium text-zinc-200">
              Video topic
            </label>
            <textarea
              id="topic"
              name="topic"
              required
              minLength={3}
              maxLength={400}
              rows={4}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              placeholder="How I edit a Reel in 10 minutes without looking amateur"
              className="w-full resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-base text-zinc-50 outline-none transition placeholder:text-zinc-500 focus:border-[#ff5a36]/70 focus:ring-4 focus:ring-[#ff5a36]/15"
            />
          </div>

          <div className="mt-5 space-y-2">
            <label htmlFor="tone" className="text-sm font-medium text-zinc-200">
              Tone
            </label>
            <div className="relative">
              <select
                id="tone"
                name="tone"
                value={tone}
                onChange={(event) => setTone(event.target.value as Tone)}
                className="w-full appearance-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3 pr-11 text-base text-zinc-50 outline-none transition focus:border-[#ff5a36]/70 focus:ring-4 focus:ring-[#ff5a36]/15"
              >
                {TONES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-zinc-400"
              >
                <path
                  d="M5.5 7.5 10 12l4.5-4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="text-sm text-zinc-400">{TONE_HINTS[tone]}</p>
          </div>

          <button
            type="submit"
            disabled={loading || topic.trim().length < 3}
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#ff5a36] text-sm font-semibold tracking-wide text-[#1a0906] transition hover:bg-[#ff704f] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500"
          >
            {loading ? "Writing your script…" : "Generate Script"}
          </button>

          {saveStatus ? (
            <p className="mt-3 text-center text-xs text-zinc-400">{saveStatus}</p>
          ) : null}
        </form>

        <section
          ref={outputRef}
          aria-live="polite"
          className="min-h-[28rem] rounded-3xl border border-white/10 bg-[#0c0e14] p-6 sm:p-8"
        >
          {error ? (
            <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          {!result && !error ? (
            <div className="flex h-full min-h-72 flex-col justify-end">
              <p className="text-xs font-medium tracking-[0.22em] text-[#ff8a70] uppercase">
                Output
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-100">
                Three hooks and a 60-second script
              </h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">
                Add a topic, pick a tone, and generate. The hooks are your first two seconds. The script is written to be read aloud.
              </p>
            </div>
          ) : null}

          {result ? (
            <div className="space-y-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-medium tracking-[0.18em] text-[#ff8a70] uppercase">
                    Viral hooks
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      copy(
                        "hooks",
                        result.hooks.map((hook, index) => `${index + 1}. ${hook}`).join("\n")
                      )
                    }
                    className="text-xs font-medium text-zinc-400 transition hover:text-zinc-100"
                  >
                    {copied === "hooks" ? "Copied" : "Copy"}
                  </button>
                </div>
                <ol className="mt-4 space-y-3">
                  {result.hooks.map((hook, index) => (
                    <li
                      key={`${index}-${hook}`}
                      className="flex gap-4 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3"
                    >
                      <span className="font-mono text-sm text-[#ff8a70]">0{index + 1}</span>
                      <p className="text-[15px] leading-6 text-zinc-100">{hook}</p>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-medium tracking-[0.18em] text-[#ff8a70] uppercase">
                    60-second script
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500">{wordCount} words</span>
                    <button
                      type="button"
                      onClick={() => copy("script", result.script)}
                      className="text-xs font-medium text-zinc-400 transition hover:text-zinc-100"
                    >
                      {copied === "script" ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
                <p className="mt-4 text-[15px] leading-7 whitespace-pre-wrap text-zinc-100">
                  {result.script}
                </p>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Your Saved Scripts History */}
      {user ? (
        <section className="rounded-3xl border border-white/10 bg-[#0c0e14] p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium tracking-[0.18em] text-[#ff8a70] uppercase">
              Your Saved Scripts
            </h2>
            <span className="text-xs text-zinc-500">
              {savedScripts.length} {savedScripts.length === 1 ? "script" : "scripts"}
            </span>
          </div>

          {historyLoading ? (
            <p className="mt-4 text-sm text-zinc-400">Loading your scripts…</p>
          ) : savedScripts.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-400">
              No saved scripts yet. Generate your first one above and it will appear here automatically.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedScripts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => loadSavedScript(item)}
                  className="flex flex-col items-start rounded-2xl border border-white/8 bg-white/[0.03] p-4 text-left transition hover:border-[#ff5a36]/50 hover:bg-white/[0.06]"
                >
                  <div className="flex w-full items-center justify-between gap-2 text-xs text-zinc-400">
                    <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-zinc-300">
                      {item.tone}
                    </span>
                    <span>
                      {new Date(item.created_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm font-medium text-zinc-100">
                    {item.topic}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-zinc-400">
                    {item.script}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}