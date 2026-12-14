import { AIProviderType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";

export interface AIGenerateRequest {
  organizationId?: string | null;
  feature: string;
  systemPrompt: string;
  userPrompt: string;
  preferredProvider?: AIProviderType;
  temperature?: number;
}

export interface AIGenerateResult {
  content: string;
  provider: AIProviderType | "DEMO_FALLBACK";
  model: string;
  isDemo: boolean;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  warning?: string;
}

async function callProviderApi(
  providerType: AIProviderType,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  baseUrl?: string | null,
  temperature = 0.7
): Promise<{ text: string; promptTokens: number; completionTokens: number }> {
  if (providerType === "GEMINI") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const usage = data?.usageMetadata || {};
    return {
      text,
      promptTokens: usage.promptTokenCount ?? 0,
      completionTokens: usage.candidatesTokenCount ?? 0,
    };
  }

  if (providerType === "HUGGINGFACE") {
    const endpoint = `https://api-inference.huggingface.co/models/${model}/v1/chat/completions`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature,
        max_tokens: 1200,
      }),
    });
    if (!res.ok) {
      throw new Error(`HuggingFace HTTP ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    return {
      text: data?.choices?.[0]?.message?.content || "",
      promptTokens: data?.usage?.prompt_tokens ?? 0,
      completionTokens: data?.usage?.completion_tokens ?? 0,
    };
  }

  // GROQ, OPENROUTER, OPENAI_COMPATIBLE
  const url =
    providerType === "GROQ"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : providerType === "OPENROUTER"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : `${(baseUrl || "https://api.openai.com/v1").replace(/\/$/, "")}/chat/completions`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature,
    }),
  });
  if (!res.ok) {
    throw new Error(`${providerType} HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return {
    text: data?.choices?.[0]?.message?.content || "",
    promptTokens: data?.usage?.prompt_tokens ?? 0,
    completionTokens: data?.usage?.completion_tokens ?? 0,
  };
}

export async function generateWithAI(req: AIGenerateRequest): Promise<AIGenerateResult> {
  const providers = await prisma.aIProvider.findMany({
    where: {
      isEnabled: true,
      encryptedApiKey: { not: null },
      ...(req.preferredProvider ? { providerType: req.preferredProvider } : {}),
    },
    orderBy: { updatedAt: "desc" },
  });

  for (const prov of providers) {
    if (!prov.encryptedApiKey || !prov.apiKeyIv || !prov.apiKeyAuthTag) continue;
    if (prov.monthlyLimit && prov.requestsCount >= prov.monthlyLimit) continue;

    let apiKey = "";
    try {
      apiKey = decryptSecret({
        ciphertext: prov.encryptedApiKey,
        iv: prov.apiKeyIv,
        authTag: prov.apiKeyAuthTag,
      });
    } catch {
      continue;
    }

    const modelsToTry = [prov.defaultModel, prov.fallbackModel].filter(Boolean) as string[];
    for (const model of modelsToTry) {
      try {
        const result = await callProviderApi(
          prov.providerType,
          apiKey,
          model,
          req.systemPrompt,
          req.userPrompt,
          prov.baseUrl,
          req.temperature
        );

        const totalTokens = result.promptTokens + result.completionTokens;
        await prisma.aIProvider.update({
          where: { id: prov.id },
          data: { requestsCount: { increment: 1 } },
        });
        await prisma.aIUsageLog.create({
          data: {
            organizationId: req.organizationId ?? null,
            providerId: prov.id,
            modelId: model,
            feature: req.feature,
            promptTokens: result.promptTokens,
            completionTokens: result.completionTokens,
            totalTokens,
            success: true,
            isDemo: false,
          },
        });

        return {
          content: result.text,
          provider: prov.providerType,
          model,
          isDemo: false,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown AI provider error";
        await prisma.aIProvider.update({
          where: { id: prov.id },
          data: { errorCount: { increment: 1 }, lastError: message.slice(0, 500) },
        });
        await prisma.aIUsageLog.create({
          data: {
            organizationId: req.organizationId ?? null,
            providerId: prov.id,
            modelId: model,
            feature: req.feature,
            success: false,
            errorMessage: message.slice(0, 500),
            isDemo: false,
          },
        });
      }
    }
  }

  // Clearly labeled Demo Fallback when no live AI provider key is configured
  return {
    content: buildStructuredDemoOutput(req.feature, req.userPrompt),
    provider: "DEMO_FALLBACK",
    model: "demo-template-engine",
    isDemo: true,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    warning: "No live AI API key is currently enabled. Showing clearly labeled demo output — configure Gemini, Groq, Hugging Face, or OpenRouter in AI API Settings.",
  };
}

function buildStructuredDemoOutput(feature: string, prompt: string): string {
  const snippet = prompt.slice(0, 120).replace(/\s+/g, " ");
  return `[DEMO AI OUTPUT — ${feature}]\n\nHeadline: High-Impact Strategy for ${snippet}\n\nCaption:\nStop guessing what to post next. Here is a focused, brand-aligned framework built around your audience's biggest pain point—clear, actionable, and designed for saves and shares.\n\nKey Takeaways:\n1. Lead with a scroll-stopping hook in the first 2 seconds.\n2. Deliver 3 concise, practical steps your audience can apply today.\n3. Close with a low-friction conversation starter.\n\nCall to Action: Save this post and comment "GUIDE" for the full breakdown.\n\nHashtags: #SocialMediaStrategy #BrandGrowth #ContentMarketing #DigitalAgency #AliSocialPilot`;
}
