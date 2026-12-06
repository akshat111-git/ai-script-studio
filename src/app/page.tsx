import { ScriptGenerator } from "@/components/script-generator";

export default function Home() {
  return (
    <div className="relative min-h-full overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,90,54,0.16),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

      <main className="relative mx-auto flex w-full max-w-6xl flex-col px-5 py-12 sm:px-8 sm:py-16">
        <header className="mb-10 max-w-2xl">
          <p className="text-xs font-medium tracking-[0.24em] text-[#ff8a70] uppercase">
            YouTube & Reels
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
            AI YouTube & Reels Script Generator
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-zinc-400">
            Turn a topic into three scroll-stopping hooks and a script you can record in about a minute.
          </p>
        </header>

        <ScriptGenerator />
      </main>
    </div>
  );
}
