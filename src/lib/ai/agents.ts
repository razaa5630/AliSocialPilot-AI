import { AgentType, Prisma, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateWithAI } from "./gateway";

export const AGENT_DEFINITIONS: Record<
  AgentType,
  { name: string; description: string; systemPrompt: string }
> = {
  CONTENT_RESEARCH: {
    name: "Content Research Agent",
    description: "Researches industry topics, audience questions, and high-performing content angles.",
    systemPrompt: "You are a senior social media Content Research Agent. Return structured, actionable topic ideas grounded in the client's industry and audience.",
  },
  CONTENT_STRATEGY: {
    name: "Content Strategy Agent",
    description: "Builds weekly/monthly content pillars, posting cadence, and funnel alignment.",
    systemPrompt: "You are a Content Strategy Agent. Design clear weekly content pillars, format mixes, and conversion goals tailored to the client.",
  },
  CAPTION_GENERATION: {
    name: "Caption Generation Agent",
    description: "Writes platform-native captions, hooks, hashtags, and CTAs matching brand voice.",
    systemPrompt: "You are a Caption Generation Agent. Write engaging, platform-appropriate captions with hooks, value, CTA, and relevant hashtags.",
  },
  CREATIVE_GENERATION: {
    name: "Creative Generation Agent",
    description: "Generates visual art direction, carousel slide layouts, and image prompts.",
    systemPrompt: "You are a Creative Generation Agent. Produce detailed visual briefs, slide-by-slide carousel text, and image generation prompts.",
  },
  REEL_SCRIPT: {
    name: "Reel Script Agent",
    description: "Creates short-form vertical video hooks, scene-by-scene prompts, and voiceover scripts.",
    systemPrompt: "You are a Reel Script Agent. Write 30-60s short-form video scripts with 3-second hooks, scene cues, voiceover, and subtitle timing.",
  },
  PUBLISHING: {
    name: "Publishing Agent",
    description: "Validates post readiness, caption limits, hashtags, and optimal scheduling windows.",
    systemPrompt: "You are a Publishing QA Agent. Verify caption length, hashtag count, CTA clarity, and platform readiness.",
  },
  ANALYTICS: {
    name: "Analytics Agent",
    description: "Interprets engagement metrics, identifies winners/laggards, and summarizes ROI.",
    systemPrompt: "You are a Social Analytics Agent. Analyze provided metrics honestly without inventing numbers, and recommend concrete optimizations.",
  },
  PROFILE_OPTIMIZATION: {
    name: "Profile Optimization Agent",
    description: "Audits bios, keywords, CTAs, and brand consistency across social profiles.",
    systemPrompt: "You are a Business Profile Optimization Agent. Audit bio clarity, SEO keywords, CTA strength, and brand consistency.",
  },
  TREND_INTELLIGENCE: {
    name: "Trend Intelligence Agent",
    description: "Matches industry trends and formats to the client's niche and content calendar.",
    systemPrompt: "You are a Trend Intelligence Agent. Translate current industry trends into specific, brand-safe content concepts.",
  },
  SOCIAL_MEDIA_MANAGER: {
    name: "Social Media Manager Agent",
    description: "Coordinates end-to-end campaign execution, approvals, and client deliverables.",
    systemPrompt: "You are an Agency Social Media Manager Agent. Coordinate campaign plans, next actions, and client approval readiness.",
  },
};

export async function runAIAgentTask(params: {
  organizationId: string;
  agentType: AgentType;
  title: string;
  prompt: string;
  requiresApproval?: boolean;
}) {
  const org = await prisma.organization.findUnique({
    where: { id: params.organizationId },
    include: { clientProfile: true, brandProfiles: { where: { isDefault: true }, take: 1 } },
  });

  if (!org) throw new Error("Organization not found");

  const def = AGENT_DEFINITIONS[params.agentType];
  const task = await prisma.aIAgentTask.create({
    data: {
      organizationId: params.organizationId,
      agentType: params.agentType,
      title: params.title,
      inputPayload: { prompt: params.prompt } as Prisma.InputJsonValue,
      status: TaskStatus.RUNNING,
      requiresApproval: params.requiresApproval ?? true,
      startedAt: new Date(),
    },
  });

  try {
    const brand = org.brandProfiles[0];
    const cp = org.clientProfile;
    const contextBlock = [
      `Client: ${cp?.businessName || org.name}`,
      cp?.businessCategory ? `Category: ${cp.businessCategory}` : "",
      cp?.targetAudience ? `Target Audience: ${cp.targetAudience}` : "",
      cp?.preferredLanguage ? `Language: ${cp.preferredLanguage}` : "",
      brand?.voiceTone ? `Brand Voice: ${brand.voiceTone}` : "",
      brand?.guidelines ? `Brand Guidelines: ${brand.guidelines}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const aiRes = await generateWithAI({
      organizationId: params.organizationId,
      feature: `AGENT_${params.agentType}`,
      systemPrompt: `${def.systemPrompt}\n\nOrganization Context:\n${contextBlock}`,
      userPrompt: params.prompt,
    });

    const updated = await prisma.aIAgentTask.update({
      where: { id: task.id },
      data: {
        status: TaskStatus.COMPLETED,
        outputPayload: {
          text: aiRes.content,
          provider: aiRes.provider,
          model: aiRes.model,
          isDemo: aiRes.isDemo,
          totalTokens: aiRes.totalTokens,
          warning: aiRes.warning,
        } as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });

    return updated;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Agent execution failed";
    return prisma.aIAgentTask.update({
      where: { id: task.id },
      data: {
        status: TaskStatus.FAILED,
        errorMessage: message,
        completedAt: new Date(),
      },
    });
  }
}
