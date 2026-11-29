/**
 * Creates (or updates) the SynapticOwl ElevenLabs agent from files in this repo:
 *   - system prompt     ← prompts/persona.md
 *   - client tools      ← config/board-tools.json (client_tools)
 *   - knowledge base    ← config/agent-knowledge.json (quick-start RAG)
 *
 *   npm run setup:agent            # create, or update if NEXT_PUBLIC_ELEVENLABS_AGENT_ID is set
 *   npm run setup:agent -- --no-kb # skip the knowledge base step
 *
 * Needs ELEVENLABS_API_KEY in .env. Safe to re-run: tools and docs are matched by name
 * and updated instead of duplicated.
 *
 * Server tools (search_docs → Firecrawl/Supabase docs, submit_quiz_result → credentials) need
 * the deployed app's public URL. Pass it to register them too:
 *   APP_URL=https://your-app.vercel.app npm run setup:agent
 * They send AGENT_WEBHOOK_SECRET (from .env) in the x-owl-secret header, so set the same
 * value in Vercel.
 */
import "dotenv/config";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { ElevenLabsClient, type ElevenLabs } from "@elevenlabs/elevenlabs-js";
import boardTools from "../config/board-tools.json";
import knowledge from "../config/agent-knowledge.json";
import { optionalEnv } from "../src/lib/env";

const AGENT_NAME = "SynapticOwl";
const FIRST_MESSAGE = "Hey, I'm Owl! Ask me anything about Solana and I'll build it on the board while I explain.";
const LLM = (process.env.ELEVENLABS_LLM ?? "claude-sonnet-4-5") as ElevenLabs.Llm;
/** Hard cap per conversation (seconds), so a forgotten session can't burn credits for long. */
const MAX_CONVERSATION_SECS = 600;
const OPENROUTER_URL = "https://openrouter.ai/api/v1";
const OPENROUTER_SECRET_NAME = "synapticowl-openrouter";
/**
 * Optional ElevenLabs-hosted backup brain (off by default: the brain is OpenRouter only).
 * Set BACKUP_LLM to an ElevenLabs model id to answer a turn with it when OpenRouter
 * errors or is slower than CASCADE_TIMEOUT_SECS.
 */
const CASCADE_TIMEOUT_SECS = 4;
const BACKUP_LLM = optionalEnv("BACKUP_LLM") as ElevenLabs.Llm | undefined;

type JsonSchema = {
  type: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
};

/** ElevenLabs wants a description on every property; fill one in from the key if missing. */
function toElevenSchema(s: JsonSchema, key: string): any {
  const description = s.description ?? key;
  if (s.type === "object") {
    return {
      type: "object",
      description,
      properties: Object.fromEntries(
        Object.entries(s.properties ?? {}).map(([k, v]) => [k, toElevenSchema(v, k)])
      ),
      required: s.required ?? [],
    };
  }
  if (s.type === "array") {
    return { type: "array", description, items: toElevenSchema(s.items ?? { type: "string" }, `${key} item`) };
  }
  return { type: s.type, description };
}

async function listAll<T>(fetchPage: (cursor?: string) => Promise<{ items: T[]; next?: string; hasMore: boolean }>) {
  const out: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchPage(cursor);
    out.push(...page.items);
    cursor = page.hasMore ? page.next : undefined;
  } while (cursor);
  return out;
}

/** Write NEXT_PUBLIC_ELEVENLABS_AGENT_ID into .env (replacing the placeholder line, or appending it). */
function saveAgentIdToEnv(agentId: string) {
  const envPath = join(__dirname, "../.env");
  const line = `NEXT_PUBLIC_ELEVENLABS_AGENT_ID=${agentId}`;
  if (!existsSync(envPath)) {
    console.log(`\n👉 No .env found. Add this line to it:\n${line}`);
    return;
  }
  const current = readFileSync(envPath, "utf8");
  const updated = /^NEXT_PUBLIC_ELEVENLABS_AGENT_ID=.*$/m.test(current)
    ? current.replace(/^NEXT_PUBLIC_ELEVENLABS_AGENT_ID=.*$/m, line)
    : `${current.replace(/\n?$/, "\n")}${line}\n`;
  writeFileSync(envPath, updated);
  console.log(`\n✅ Saved to .env: ${line}`);
  console.log("   Restart `npm run dev` so the app picks it up.");
}

async function main() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Set ELEVENLABS_API_KEY in .env first");
  const client = new ElevenLabsClient({ apiKey });
  // Only real agent IDs count; the .env.example placeholder ("your_agent_id") means "create one".
  const envAgentId = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID?.trim();
  const existingAgentId = envAgentId?.startsWith("agent_") ? envAgentId : undefined;
  const skipKb = process.argv.includes("--no-kb");

  // 1. Client tools ----------------------------------------------------------
  console.log("🔧 Client tools");
  const existingTools = await listAll(async (cursor) => {
    const r = await client.conversationalAi.tools.list({ cursor } as any);
    return { items: r.tools, next: r.nextCursor, hasMore: r.hasMore };
  });
  const byName = new Map(existingTools.map((t) => [t.toolConfig.name, t.id]));

  const toolIds: string[] = [];
  for (const t of boardTools.client_tools) {
    const params = t.parameters as JsonSchema;
    const hasParams = Object.keys(params.properties ?? {}).length > 0;
    const request: ElevenLabs.ToolRequestModel = {
      toolConfig: {
        type: "client",
        name: t.name,
        description: t.description,
        expectsResponse: true, // the board replies "ok" or "error: ..." for the agent to act on
        responseTimeoutSecs: 10,
        ...(hasParams ? { parameters: toElevenSchema(params, t.name) } : {}),
      },
    };
    const id = byName.get(t.name);
    if (id) {
      await client.conversationalAi.tools.update(id, request);
      console.log(`   ↻ ${t.name}`);
      toolIds.push(id);
    } else {
      const created = await client.conversationalAi.tools.create(request);
      console.log(`   + ${t.name}`);
      toolIds.push(created.id);
    }
  }

  // 1b. Server tools (need a public URL) ----------------------------------------
  const appUrl = optionalEnv("APP_URL")?.replace(/\/$/, "");
  const secret = optionalEnv("AGENT_WEBHOOK_SECRET");
  if (appUrl) {
    if (!/^https:\/\//.test(appUrl)) throw new Error("APP_URL must be the public https:// URL of the deployed app");
    if (!secret || secret === "change_me") throw new Error("Set AGENT_WEBHOOK_SECRET in .env (and the same value in Vercel)");
    console.log(`🌐 Server tools → ${appUrl}`);
    for (const t of boardTools.server_tools) {
      const body = t.api_schema.request_body_schema as unknown as JsonSchema;
      const bodySchema = toElevenSchema(body, t.name);
      // submit_quiz_result: ElevenLabs fills `wallet` from the session's {{wallet}} variable,
      // so the model never has to copy a 44-character address.
      if (bodySchema.properties?.wallet) {
        // ElevenLabs allows only one of description / dynamicVariable on a field.
        bodySchema.properties.wallet = { type: "string", dynamicVariable: "wallet" };
        bodySchema.required = (bodySchema.required as string[]).filter((r) => r !== "wallet");
      }
      const request: ElevenLabs.ToolRequestModel = {
        toolConfig: {
          type: "webhook",
          name: t.name,
          description: t.description,
          // search_docs may do a live Firecrawl lookup (~10-17s on a new topic).
          responseTimeoutSecs: t.name === "search_docs" ? 28 : 20,
          apiSchema: {
            url: t.api_schema.url.replace("https://YOUR_DEPLOYMENT", appUrl),
            method: "POST",
            requestHeaders: { "x-owl-secret": secret },
            requestBodySchema: bodySchema,
          },
        },
      };
      const id = byName.get(t.name);
      if (id) {
        await client.conversationalAi.tools.update(id, request);
        console.log(`   ↻ ${t.name}`);
        toolIds.push(id);
      } else {
        const created = await client.conversationalAi.tools.create(request);
        console.log(`   + ${t.name}`);
        toolIds.push(created.id);
      }
    }
  }

  // 2. Knowledge base --------------------------------------------------------
  const kb: ElevenLabs.KnowledgeBaseLocator[] = [];
  const failed: string[] = [];
  if (!skipKb) {
    console.log("📚 Knowledge base");
    const docs = await listAll(async (cursor) => {
      const r = await client.conversationalAi.knowledgeBase.list({ cursor, pageSize: 100 });
      return { items: r.documents, next: r.nextCursor, hasMore: r.hasMore };
    });
    const docByName = new Map(docs.filter((d) => d.type === "url").map((d) => [d.name, d.id]));

    for (const url of knowledge.urls) {
      try {
        let id = docByName.get(url);
        if (!id) {
          id = (await client.conversationalAi.knowledgeBase.documents.createFromUrl({ url, name: url })).id;
          console.log(`   + ${url}`);
        } else {
          console.log(`   ✓ ${url}`);
        }
        kb.push({ type: "url", name: url, id, usageMode: "auto" });
      } catch (e) {
        failed.push(url);
        console.log(`   ✗ ${url} (${e instanceof Error ? e.message.split("\n")[0] : e})`);
      }
    }
  }

  // 3. Agent -----------------------------------------------------------------
  // On update, keep tools and docs that were added in the dashboard (server tools,
  // manually uploaded PDFs) so re-running this script never removes them.
  if (existingAgentId) {
    const current = await client.conversationalAi.agents.get(existingAgentId);
    const prompt = current.conversationConfig.agent?.prompt;
    for (const id of prompt?.toolIds ?? []) if (!toolIds.includes(id)) toolIds.push(id);
    if (!skipKb) {
      for (const doc of prompt?.knowledgeBase ?? []) {
        if (!kb.some((d) => d.id === doc.id)) kb.push(doc as ElevenLabs.KnowledgeBaseLocator);
      }
    }
  }

  // 4. LLM: ElevenLabs-hosted by default, or your own OpenRouter credits (CUSTOM_LLM_MODEL).
  //    With OpenRouter, ElevenLabs only bills the voice; the model's tokens go to OpenRouter.
  const customModel = optionalEnv("CUSTOM_LLM_MODEL");
  let llmConfig: Record<string, unknown> = { llm: LLM };
  let llmLabel: string = LLM;
  if (customModel) {
    const orKey =
      optionalEnv("OPENROUTER_API_KEY") ??
      (optionalEnv("EMBEDDINGS_BASE_URL")?.includes("openrouter.ai") ? optionalEnv("EMBEDDINGS_API_KEY") : undefined);
    if (!orKey) throw new Error("CUSTOM_LLM_MODEL needs OPENROUTER_API_KEY in .env (or an OpenRouter EMBEDDINGS_API_KEY)");
    // Store the key as an ElevenLabs workspace secret; the agent references it by id.
    const secrets = await client.conversationalAi.secrets.list({ search: OPENROUTER_SECRET_NAME } as any);
    const existing = secrets.secrets.find((x) => x.name === OPENROUTER_SECRET_NAME);
    const secretId = existing
      ? (await client.conversationalAi.secrets.update(existing.secretId, { name: OPENROUTER_SECRET_NAME, value: orKey })).secretId
      : (await client.conversationalAi.secrets.create({ name: OPENROUTER_SECRET_NAME, value: orKey })).secretId;
    llmConfig = {
      llm: "custom-llm",
      customLlm: { url: OPENROUTER_URL, modelId: customModel, apiKey: { secretId } },
      ...(BACKUP_LLM
        ? { backupLlmConfig: { preference: "override", order: [BACKUP_LLM] }, cascadeTimeoutSeconds: CASCADE_TIMEOUT_SECS }
        : { backupLlmConfig: { preference: "disabled" } }),
    };
    llmLabel = `${customModel} via OpenRouter (your OpenRouter credits)${BACKUP_LLM ? `, ElevenLabs backup ${BACKUP_LLM}` : ", no ElevenLabs backup"}`;
    console.log(`🧠 LLM → OpenRouter: ${customModel} (key stored as ElevenLabs secret "${OPENROUTER_SECRET_NAME}")`);
  }

  const persona = readFileSync(join(__dirname, "../prompts/persona.md"), "utf8");
  const conversationConfig = {
    conversation: { maxDurationSeconds: MAX_CONVERSATION_SECS },
    agent: {
      firstMessage: FIRST_MESSAGE,
      language: "en",
      dynamicVariables: {
        dynamicVariablePlaceholders: { wallet: "", persona: "Sol, a high-energy tech YouTuber: enthusiastic, uses analogies, always accurate" },
      },
      prompt: {
        prompt: persona,
        ...llmConfig,
        temperature: 0.4,
        toolIds,
        ...(skipKb ? {} : { knowledgeBase: kb, rag: { enabled: kb.length > 0 } }),
      },
    },
    ...(optionalEnv("ELEVENLABS_VOICE_ID") ? { tts: { voiceId: optionalEnv("ELEVENLABS_VOICE_ID") } } : {}),
  } as ElevenLabs.ConversationalConfig;

  // Session overrides the app is allowed to send.
  const platformSettings = {
    // textOnly: type mode for learners without a mic.  tts.voiceId: each persona has its own voice.
    overrides: { conversationConfigOverride: { conversation: { textOnly: true }, tts: { voiceId: true } } },
  } as ElevenLabs.AgentPlatformSettingsRequestModel;

  let agentId = existingAgentId;
  if (agentId) {
    await client.conversationalAi.agents.update(agentId, { name: AGENT_NAME, conversationConfig, platformSettings } as any);
    console.log(`🦉 Updated agent ${agentId}`);
  } else {
    agentId = (await client.conversationalAi.agents.create({ name: AGENT_NAME, conversationConfig, platformSettings })).agentId;
    console.log(`🦉 Created agent ${agentId}`);
    saveAgentIdToEnv(agentId);
  }

  console.log(`\nLLM: ${llmLabel}  ·  max ${MAX_CONVERSATION_SECS / 60} min/session  ·  tools: ${toolIds.length}  ·  docs: ${kb.length}${failed.length ? `  ·  failed: ${failed.length}` : ""}`);
  if (failed.length) {
    console.log("\nElevenLabs couldn't fetch these pages. Open each in your browser, save it as PDF, and upload it");
    console.log("in the dashboard (your agent → Knowledge Base → Add document). Re-running this script keeps them:");
    failed.forEach((u) => console.log(`  - ${u}`));
  }
  if (!appUrl) {
    console.log("\nServer tools (search_docs, submit_quiz_result) not registered yet: they need the deployed URL.");
    console.log("Run: APP_URL=https://<your-app>.vercel.app npm run setup:agent");
  }
}

main().catch((e) => {
  // API errors carry a JSON body explaining what was rejected; plain errors just need the message.
  console.error("\n❌", e?.body ? JSON.stringify(e.body, null, 2) : e?.message ?? e);
  process.exit(1);
});
