"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { TONES, type ScriptResult, type Tone } from "@/lib/script";

const TONE_HINTS: Record<Tone, string> = {
  Educational: "Clear, useful, and easy to follow",
  Storytelling: "A moment first, then the point",
  "Fast-Paced": "Short lines and high energy",
};

export function ScriptGenerator() {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<Tone>("Educational");
  const [result, setResult] = useState<ScriptResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<"hooks" | "script" | null>(null);
  const outputRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (error || result) {
      outputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [error, result]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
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

  const wordCount = result ? result.script.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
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
                  onClick={() => copy("hooks", result.hooks.map((hook, index) => `${index + 1}. ${hook}`).join("\n"))}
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
  );
}
