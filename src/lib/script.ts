export const TONES = ["Educational", "Storytelling", "Fast-Paced"] as const;

export type Tone = (typeof TONES)[number];

export type ScriptResult = {
  hooks: [string, string, string];
  script: string;
};

export function isTone(value: unknown): value is Tone {
  return typeof value === "string" && (TONES as readonly string[]).includes(value);
}

const TONE_NOTES: Record<Tone, string> = {
  Educational: "Clear, concrete, and useful. Teach one idea the viewer can use immediately.",
  Storytelling: "Open on a specific moment, then reveal the point. Keep it human and visual.",
  "Fast-Paced": "Short sentences, quick beats, high energy. No filler.",
};

export function buildPrompt(topic: string, tone: Tone) {
  return `You write spoken scripts for YouTube Shorts and Instagram Reels.

Topic: ${topic}
Tone: ${tone}
Tone notes: ${TONE_NOTES[tone]}

Return JSON with:
- hooks: exactly 3 opening lines. Each is one spoken sentence a creator can say in the first 2 seconds. Make them specific to this topic, distinct from each other, and strong enough to stop a scroll. No hashtags, emojis, quotes around the line, or labels like "Hook 1".
- script: a spoken script timed for about 60 seconds (140 to 160 words) in the requested tone. Write it as continuous voiceover the creator can read aloud. Open strong, deliver the idea in the middle, and end with a clear close or call to action. Use short paragraphs. Do not include stage directions, camera notes, timestamps, hashtags, markdown, or section labels. Do not mention that you are an AI.`;
}
