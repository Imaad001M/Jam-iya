// POST /api/explain: an AI-written risk explanation and payday nudge for one
// member in one circle. Server-side only: the API key never reaches the browser.
//
// The demo must never break, so every path ends in a usable answer:
//   - no ANTHROPIC_API_KEY in .env.local      -> template, instantly
//   - API error, refusal or over 4 seconds    -> template
//   - reply uses a number not in the facts    -> template
// The response always says which one it is, and why.

import Anthropic from "@anthropic-ai/sdk";
import {
  AI_TIMEOUT_MS,
  SYSTEM_PROMPT,
  checkReply,
  factSheet,
  parseInput,
  templateResult,
  type ExplainInput,
  type ExplainResult,
} from "@/lib/explain";

const MODEL = "claude-opus-5-5";

const replySchema = {
  type: "object",
  properties: {
    explanation: { type: "string" },
    nudge: { type: "string" },
  },
  required: ["explanation", "nudge"],
  additionalProperties: false,
} as const;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const input = parseInput(body);
  if (!input) return Response.json({ error: "Expected { member, circle, advance }" }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(templateResult(input, "Template text: no API key is set"));
  }
  return Response.json(await askModel(input));
}

async function askModel(input: ExplainInput): Promise<ExplainResult> {
  const facts = factSheet(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 1024,
        // Refusals re-run on a fallback model chosen by the API; our template is the last resort.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        // Short, factual text: low effort keeps it inside the 4-second budget.
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema: replySchema },
        },
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: `Facts:\n${facts}` }],
      },
      { signal: controller.signal, timeout: AI_TIMEOUT_MS, maxRetries: 0 },
    );

    if (response.stop_reason === "refusal") {
      return templateResult(input, "Template text: the AI declined this request");
    }
    const text = response.content.find((b) => b.type === "text");
    let reply: unknown = null;
    try {
      reply = text && text.type === "text" ? JSON.parse(text.text) : null;
    } catch {
      reply = null;
    }
    const problem = checkReply(reply, facts);
    if (problem) {
      console.warn(`[explain] template used: ${problem}`);
      return templateResult(input, `Template text: ${problem}`);
    }
    const { explanation, nudge } = reply as { explanation: string; nudge: string };
    return {
      explanation: explanation.trim(),
      nudge: nudge.trim(),
      source: "ai",
      note: "Written by AI from the factors below, every number checked against them",
    };
  } catch (error) {
    const timedOut = controller.signal.aborted || error instanceof Anthropic.APIConnectionTimeoutError;
    if (!timedOut) console.warn("[explain] template used:", error instanceof Error ? error.message : error);
    const note = timedOut
      ? "Template text: the AI took longer than 4 seconds"
      : error instanceof Anthropic.AuthenticationError
        ? "Template text: the API key was rejected"
        : "Template text: the AI service could not be reached";
    return templateResult(input, note);
  } finally {
    clearTimeout(timer);
  }
}
