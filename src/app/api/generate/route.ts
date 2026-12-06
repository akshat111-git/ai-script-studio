import { buildPrompt, isTone, type ScriptResult } from "@/lib/script";

const MODEL = "gemini-3.5-flash-lite";


type GeminiPart = {
  text?: string;
  thought?: boolean;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  error?: { message?: string };
};

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: "Add GEMINI_API_KEY to .env.local, then restart the dev server." },
      { status: 500 },
    );
  }

  let body: { topic?: unknown; tone?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a topic and a tone." }, { status: 400 });
  }

  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const tone = body.tone;

  if (topic.length < 3 || topic.length > 400) {
    return Response.json(
      { error: "Enter a topic between 3 and 400 characters." },
      { status: 400 },
    );
  }

  if (!isTone(tone)) {
    return Response.json(
      { error: "Choose Educational, Storytelling, or Fast-Paced." },
      { status: 400 },
    );
  }

  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: buildPrompt(topic, tone) }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              hooks: {
                type: "ARRAY",
                items: { type: "STRING" },
              },
              script: { type: "STRING" },
            },
            required: ["hooks", "script"],
          },
        },
      }),
    },
  );

  const payload = (await geminiResponse.json().catch(() => null)) as GeminiResponse | null;

  if (!geminiResponse.ok) {
    const message = payload?.error?.message ?? "Gemini could not generate a script.";
    return Response.json({ error: message }, { status: geminiResponse.status });
  }

  const text = (payload?.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim();

  const script = parseScript(text);
  if (!script) {
    return Response.json(
      { error: "The model returned an unexpected script. Try generating again." },
      { status: 502 },
    );
  }

  return Response.json(script);
}

function parseScript(text: string): ScriptResult | null {
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  if (!cleaned) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;

  const hooks = (parsed as { hooks?: unknown }).hooks;
  const script = (parsed as { script?: unknown }).script;

  if (!Array.isArray(hooks) || typeof script !== "string") return null;

  const lines = hooks
    .filter((hook): hook is string => typeof hook === "string")
    .map((hook) => hook.trim())
    .filter(Boolean);

  const spoken = script.trim();
  if (lines.length < 3 || !spoken) return null;

  return {
    hooks: [lines[0], lines[1], lines[2]],
    script: spoken,
  };
}
