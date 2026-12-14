import {
  PrismaClient,
  Prisma,
  UserRole,
  PlatformType,
  PostStatus,
  ApprovalStatus,
  AIProviderType,
  WorkflowType,
  MediaType,
  ConnectionStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  console.log("Seeding AliSocialPilot AI database...");

  // 1. Seed Social Platforms Capability Registry
  const platforms: Array<{
    platform: PlatformType;
    displayName: string;
    supportsDirectPost: boolean;
    supportsVideo: boolean;
    supportsCarousel: boolean;
    supportsAnalytics: boolean;
    supportsProfileWrite: boolean;
    maxCaptionLength: number;
    requiredScopes: string[];
    capabilities: Prisma.InputJsonValue;
  }> = [
    {
      platform: "INSTAGRAM",
      displayName: "Instagram Business",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 2200,
      requiredScopes: ["instagram_basic", "instagram_content_publish", "instagram_manage_insights"],
      capabilities: { reels: true, stories: false, bioUpdateViaApi: false, note: "Requires Instagram Business/Creator linked to a Facebook Page." },
    },
    {
      platform: "FACEBOOK",
      displayName: "Facebook Pages",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: true,
      supportsProfileWrite: true,
      maxCaptionLength: 63206,
      requiredScopes: ["pages_manage_posts", "pages_read_engagement", "pages_show_list"],
      capabilities: { reels: true, bioUpdateViaApi: true, note: "Supports Page posts, videos, and Page insights." },
    },
    {
      platform: "YOUTUBE",
      displayName: "YouTube",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: false,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 5000,
      requiredScopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/yt-analytics.readonly"],
      capabilities: { shorts: true, communityPostsApi: false, note: "Community posts are not supported via official YouTube Data API v3; manual posting instructions provided." },
    },
    {
      platform: "TIKTOK",
      displayName: "TikTok",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: false,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 2200,
      requiredScopes: ["user.info.basic", "video.publish", "video.list"],
      capabilities: { directVideoPublish: true, bioUpdateViaApi: false, note: "Requires Content Posting API audit for public posting." },
    },
    {
      platform: "LINKEDIN",
      displayName: "LinkedIn",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 3000,
      requiredScopes: ["w_member_social", "w_organization_social", "r_organization_social"],
      capabilities: { documents: true, bioUpdateViaApi: false, note: "Supports personal & organization page posts." },
    },
    {
      platform: "PINTEREST",
      displayName: "Pinterest",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: false,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 500,
      requiredScopes: ["pins:read", "pins:write", "boards:read", "user_accounts:read"],
      capabilities: { pins: true, boards: true, bioUpdateViaApi: false },
    },
    {
      platform: "X",
      displayName: "X (Twitter)",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 280,
      requiredScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
      capabilities: { threads: true, mediaLimit: 4, note: "Analytics depth depends on X API tier." },
    },
    {
      platform: "THREADS",
      displayName: "Threads",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: true,
      supportsProfileWrite: false,
      maxCaptionLength: 500,
      requiredScopes: ["threads_basic", "threads_content_publish", "threads_manage_insights"],
      capabilities: { carouselLimit: 20, bioUpdateViaApi: false },
    },
    {
      platform: "TELEGRAM",
      displayName: "Telegram Channels",
      supportsDirectPost: true,
      supportsVideo: true,
      supportsCarousel: true,
      supportsAnalytics: false,
      supportsProfileWrite: false,
      maxCaptionLength: 4096,
      requiredScopes: ["bot_admin_channel"],
      capabilities: { botTokenAuth: true, analyticsApi: false, note: "Uses Bot API; channel analytics are limited to member count." },
    },
  ];

  const platformMap = new Map<PlatformType, string>();
  for (const p of platforms) {
    const record = await prisma.socialPlatform.upsert({
      where: { platform: p.platform },
      update: p,
      create: p,
    });
    platformMap.set(p.platform, record.id);
  }

  // 2. Seed Users
  const adminPassword = await bcrypt.hash("Admin@12345", 12);
  const teamPassword = await bcrypt.hash("Team@12345", 12);
  const clientPassword = await bcrypt.hash("Client@12345", 12);
  const approverPassword = await bcrypt.hash("Approver@12345", 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@alisocialpilot.ai" },
    update: {},
    create: {
      email: "admin@alisocialpilot.ai",
      name: "Ali Raza (Agency Owner)",
      passwordHash: adminPassword,
      role: UserRole.SUPER_ADMIN,
    },
  });

  const teamMember = await prisma.user.upsert({
    where: { email: "team@alisocialpilot.ai" },
    update: {},
    create: {
      email: "team@alisocialpilot.ai",
      name: "Sara Khan (Social Strategist)",
      passwordHash: teamPassword,
      role: UserRole.AGENCY_TEAM_MEMBER,
    },
  });

  const novafitOwner = await prisma.user.upsert({
    where: { email: "owner@novafit.com" },
    update: {},
    create: {
      email: "owner@novafit.com",
      name: "Marcus Vance",
      passwordHash: clientPassword,
      role: UserRole.CLIENT_OWNER,
    },
  });

  const novafitApprover = await prisma.user.upsert({
    where: { email: "approver@novafit.com" },
    update: {},
    create: {
      email: "approver@novafit.com",
      name: "Elena Rostova",
      passwordHash: approverPassword,
      role: UserRole.CLIENT_CONTENT_APPROVER,
    },
  });

  const luminaOwner = await prisma.user.upsert({
    where: { email: "owner@luminatech.io" },
    update: {},
    create: {
      email: "owner@luminatech.io",
      name: "David Chen",
      passwordHash: clientPassword,
      role: UserRole.CLIENT_OWNER,
    },
  });

  // 3. Seed Client Organizations
  const org1 = await prisma.organization.upsert({
    where: { orgCode: "ORG-1001" },
    update: {},
    create: {
      orgCode: "ORG-1001",
      name: "NovaFit Wellness",
      slug: "novafit-wellness",
      status: "ACTIVE",
      requireApproval: true,
    },
  });

  const org2 = await prisma.organization.upsert({
    where: { orgCode: "ORG-1002" },
    update: {},
    create: {
      orgCode: "ORG-1002",
      name: "Lumina Tech Studio",
      slug: "lumina-tech-studio",
      status: "ACTIVE",
      requireApproval: true,
    },
  });

  // Memberships
  const memberships = [
    { organizationId: org1.id, userId: novafitOwner.id, role: UserRole.CLIENT_OWNER, isPrimary: true },
    { organizationId: org1.id, userId: novafitApprover.id, role: UserRole.CLIENT_CONTENT_APPROVER, isPrimary: false },
    { organizationId: org1.id, userId: teamMember.id, role: UserRole.AGENCY_TEAM_MEMBER, isPrimary: false },
    { organizationId: org2.id, userId: luminaOwner.id, role: UserRole.CLIENT_OWNER, isPrimary: true },
    { organizationId: org2.id, userId: teamMember.id, role: UserRole.AGENCY_TEAM_MEMBER, isPrimary: false },
  ];

  for (const m of memberships) {
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: m.organizationId, userId: m.userId } },
      update: {},
      create: m,
    });
  }

  // Client Profiles & Brand Profiles
  await prisma.clientProfile.upsert({
    where: { organizationId: org1.id },
    update: {},
    create: {
      organizationId: org1.id,
      businessName: "NovaFit Wellness",
      clientName: "Marcus Vance",
      email: "owner@novafit.com",
      phone: "+1-555-0142",
      businessCategory: "Health & Fitness",
      website: "https://novafit.example.com",
      businessLocation: "Austin, TX",
      targetAudience: "Busy professionals aged 25-45 seeking sustainable fitness & nutrition",
      preferredLanguage: "English",
      timezone: "America/Chicago",
      brandDescription: "Science-backed personal coaching, mobility programs, and clean nutrition.",
    },
  });

  await prisma.clientProfile.upsert({
    where: { organizationId: org2.id },
    update: {},
    create: {
      organizationId: org2.id,
      businessName: "Lumina Tech Studio",
      clientName: "David Chen",
      email: "owner@luminatech.io",
      phone: "+1-555-0198",
      businessCategory: "B2B SaaS & AI",
      website: "https://luminatech.example.com",
      businessLocation: "San Francisco, CA",
      targetAudience: "Product leaders, CTOs, and growth teams",
      preferredLanguage: "English",
      timezone: "America/Los_Angeles",
      brandDescription: "Modern workflow automation and developer productivity tools.",
    },
  });

  const brand1 = await prisma.brandProfile.create({
    data: {
      organizationId: org1.id,
      name: "NovaFit Core",
      tagline: "Move Better. Live Stronger.",
      voiceTone: "Energetic, Encouraging, Evidence-Based",
      primaryColor: "#10b981",
      secondaryColor: "#0f172a",
      guidelines: "Avoid miracle claims. Focus on consistency, hydration, and 20-minute workouts.",
      keywords: ["mobility", "strength", "nutrition", "wellness", "longevity"],
      targetPillars: ["Educational Tips", "Client Transformations", "Quick Reels", "Nutrition Myths"],
      completenessScore: 86,
      isDefault: true,
    },
  }).catch(() => null);

  await prisma.brandProfile.create({
    data: {
      organizationId: org2.id,
      name: "Lumina Enterprise",
      tagline: "Ship Faster with Clarity.",
      voiceTone: "Crisp, Authoritative, Technical",
      primaryColor: "#6366f1",
      secondaryColor: "#020617",
      guidelines: "Lead with measurable outcomes. Use clean product visuals and concise threads.",
      keywords: ["automation", "saas", "engineering", "ai-workflows", "devops"],
      targetPillars: ["Product Updates", "Engineering Deep Dives", "Customer Stories"],
      completenessScore: 78,
      isDefault: true,
    },
  }).catch(() => null);

  // Client Services
  for (const svc of ["AI Content Studio", "Reel & Video Studio", "Automated Publishing", "Competitor Intelligence", "Weekly PDF Reports"]) {
    await prisma.clientService.upsert({
      where: { organizationId_serviceName: { organizationId: org1.id, serviceName: svc } },
      update: {},
      create: { organizationId: org1.id, serviceName: svc, enabled: true, monthlyQuota: 30 },
    });
  }

  // 4. Demo Social Accounts (clearly flagged isDemo: true)
  const igAccount = await prisma.socialAccount.upsert({
    where: {
      organizationId_platform_externalId: {
        organizationId: org1.id,
        platform: "INSTAGRAM",
        externalId: "demo-ig-novafit",
      },
    },
    update: {},
    create: {
      organizationId: org1.id,
      platformId: platformMap.get("INSTAGRAM")!,
      platform: "INSTAGRAM",
      accountName: "NovaFit Wellness",
      handle: "@novafit.wellness",
      externalId: "demo-ig-novafit",
      followersCount: 18420,
      connectionStatus: ConnectionStatus.DEMO,
      isDemo: true,
      permissions: ["instagram_basic", "instagram_content_publish"],
    },
  });

  await prisma.socialAccount.upsert({
    where: {
      organizationId_platform_externalId: {
        organizationId: org1.id,
        platform: "LINKEDIN",
        externalId: "demo-li-novafit",
      },
    },
    update: {},
    create: {
      organizationId: org1.id,
      platformId: platformMap.get("LINKEDIN")!,
      platform: "LINKEDIN",
      accountName: "NovaFit Corporate Wellness",
      handle: "novafit-wellness",
      externalId: "demo-li-novafit",
      followersCount: 6240,
      connectionStatus: ConnectionStatus.DEMO,
      isDemo: true,
      permissions: ["w_organization_social", "r_organization_social"],
    },
  });

  await prisma.socialAccount.upsert({
    where: {
      organizationId_platform_externalId: {
        organizationId: org2.id,
        platform: "X",
        externalId: "demo-x-lumina",
      },
    },
    update: {},
    create: {
      organizationId: org2.id,
      platformId: platformMap.get("X")!,
      platform: "X",
      accountName: "Lumina Tech Studio",
      handle: "@luminatechio",
      externalId: "demo-x-lumina",
      followersCount: 12900,
      connectionStatus: ConnectionStatus.DEMO,
      isDemo: true,
      permissions: ["tweet.read", "tweet.write"],
    },
  });

  // 5. Seed Posts + Approval Request + Calendar
  const existingPost = await prisma.post.findFirst({ where: { organizationId: org1.id } });
  if (!existingPost) {
    const post1 = await prisma.post.create({
      data: {
        organizationId: org1.id,
        brandProfileId: brand1?.id,
        createdById: teamMember.id,
        title: "5-Minute Desk Mobility Reset",
        caption: "Sitting for 6+ hours? Try this 5-minute thoracic & hip mobility reset between meetings. Save this for your 3 PM slump!",
        hashtags: ["#Mobility", "#DeskWorkout", "#NovaFit", "#WellnessTips"],
        cta: "Comment 'RESET' for our full 7-day mobility guide.",
        targetPlatforms: ["INSTAGRAM", "LINKEDIN"],
        status: PostStatus.PENDING_APPROVAL,
        scheduledFor: new Date(Date.now() + 86400 * 1000 * 2),
        timezone: "America/Chicago",
      },
    });

    await prisma.approvalRequest.create({
      data: {
        organizationId: org1.id,
        postId: post1.id,
        status: ApprovalStatus.PENDING,
      },
    });

    await prisma.contentCalendar.create({
      data: {
        organizationId: org1.id,
        postId: post1.id,
        title: post1.title,
        platform: "INSTAGRAM",
        scheduledDate: post1.scheduledFor!,
        timezone: "America/Chicago",
        status: PostStatus.PENDING_APPROVAL,
      },
    });
  }

  // 6. Seed Analytics Snapshots (Demo)
  const existingAnalytics = await prisma.analyticsSnapshot.findFirst({ where: { organizationId: org1.id } });
  if (!existingAnalytics) {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400 * 1000);
      await prisma.analyticsSnapshot.create({
        data: {
          organizationId: org1.id,
          socialAccountId: igAccount.id,
          platform: "INSTAGRAM",
          periodDate: d,
          followers: 18100 + (6 - i) * 55,
          followerGrowth: 42 + (6 - i) * 6,
          reach: 4200 + (6 - i) * 350,
          impressions: 5800 + (6 - i) * 420,
          engagement: 390 + (6 - i) * 28,
          likes: 310 + (6 - i) * 22,
          comments: 34 + (6 - i) * 4,
          shares: 26 + (6 - i) * 2,
          saves: 45 + (6 - i) * 5,
          videoViews: 1900 + (6 - i) * 180,
          isDemo: true,
        },
      });
    }
  }

  // 7. Seed AI Providers & Models
  const providers: Array<{ type: AIProviderType; name: string; defaultModel: string; fallbackModel: string; models: string[] }> = [
    {
      type: "GEMINI",
      name: "Google Gemini",
      defaultModel: "gemini-2.0-flash",
      fallbackModel: "gemini-1.5-flash",
      models: ["gemini-2.0-flash", "gemini-1.5-flash", "gemini-1.5-pro"],
    },
    {
      type: "GROQ",
      name: "Groq (Fast Inference)",
      defaultModel: "llama-3.3-70b-versatile",
      fallbackModel: "llama-3.1-8b-instant",
      models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
    },
    {
      type: "HUGGINGFACE",
      name: "Hugging Face Inference",
      defaultModel: "meta-llama/Llama-3.3-70B-Instruct",
      fallbackModel: "mistralai/Mistral-7B-Instruct-v0.3",
      models: ["meta-llama/Llama-3.3-70B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3", "black-forest-labs/FLUX.1-schnell"],
    },
    {
      type: "OPENROUTER",
      name: "OpenRouter",
      defaultModel: "google/gemini-2.0-flash-exp:free",
      fallbackModel: "meta-llama/llama-3.3-70b-instruct:free",
      models: ["google/gemini-2.0-flash-exp:free", "meta-llama/llama-3.3-70b-instruct:free"],
    },
  ];

  for (const p of providers) {
    const prov = await prisma.aIProvider.upsert({
      where: { providerType: p.type },
      update: {},
      create: {
        providerType: p.type,
        displayName: p.name,
        isEnabled: false,
        defaultModel: p.defaultModel,
        fallbackModel: p.fallbackModel,
        monthlyLimit: 500000,
      },
    });

    for (const m of p.models) {
      await prisma.aIModel.upsert({
        where: { providerId_modelId: { providerId: prov.id, modelId: m } },
        update: {},
        create: {
          providerId: prov.id,
          modelId: m,
          label: m,
          isFreeTier: true,
          isDefault: m === p.defaultModel,
          isFallback: m === p.fallbackModel,
        },
      });
    }
  }

  // 8. Seed 6 Automation Workflows (A - F)
  const existingWorkflows = await prisma.automationWorkflow.count();
  if (existingWorkflows === 0) {
    const workflows: Array<{ type: WorkflowType; name: string; description: string; cron: string }> = [
      {
        type: "DAILY_CONTENT_RESEARCH",
        name: "Workflow A: Daily Content Research",
        description: "Retrieves brand info, researches industry topics & trends, generates content ideas, and notifies the agency.",
        cron: "0 8 * * *",
      },
      {
        type: "WEEKLY_CONTENT_CALENDAR",
        name: "Workflow B: Weekly Content Calendar",
        description: "Analyzes previous performance, builds weekly strategy, drafts captions, prepares calendar, and submits for approval.",
        cron: "0 9 * * 1",
      },
      {
        type: "AI_CONTENT_PRODUCTION",
        name: "Workflow C: AI Content Production",
        description: "Takes client request + brand guidelines, generates content, caption, hashtags, creative prompt, and submits for approval.",
        cron: "MANUAL_OR_WEBHOOK",
      },
      {
        type: "AUTOMATED_PUBLISHING",
        name: "Workflow D: Automated Publishing",
        description: "Validates approved scheduled posts, checks account & media, publishes via official API, and notifies client & agency.",
        cron: "*/15 * * * *",
      },
      {
        type: "TREND_MONITORING",
        name: "Workflow E: Trend Monitoring",
        description: "Monitors available trend data, matches client industry, generates content suggestions, and alerts agency.",
        cron: "0 */6 * * *",
      },
      {
        type: "WEEKLY_ANALYTICS",
        name: "Workflow F: Weekly Analytics & PDF Report",
        description: "Aggregates client analytics, compares previous period, generates AI insights, and prepares downloadable report.",
        cron: "0 7 * * 0",
      },
    ];

    for (const wf of workflows) {
      await prisma.automationWorkflow.create({
        data: {
          organizationId: org1.id,
          workflowType: wf.type,
          name: wf.name,
          description: wf.description,
          cronSchedule: wf.cron,
          isEnabled: true,
        },
      });
    }
  }

  // 9. Seed Sample Media & Notifications
  const existingMedia = await prisma.mediaAsset.count({ where: { organizationId: org1.id } });
  if (existingMedia === 0) {
    await prisma.mediaAsset.createMany({
      data: [
        {
          organizationId: org1.id,
          name: "NovaFit Brand Logo.svg",
          type: MediaType.LOGO,
          mimeType: "image/svg+xml",
          sizeBytes: 14200,
          url: "/api/media/placeholder?label=NovaFit+Logo&bg=10b981",
          tags: ["logo", "brand"],
          isGenerated: false,
        },
        {
          organizationId: org1.id,
          name: "Mobility Carousel Cover.png",
          type: MediaType.GRAPHIC,
          mimeType: "image/png",
          sizeBytes: 245000,
          url: "/api/media/placeholder?label=Mobility+Reset&bg=0f172a",
          tags: ["carousel", "instagram"],
          isGenerated: true,
        },
      ],
    });
  }

  await prisma.notification.create({
    data: {
      organizationId: org1.id,
      userId: superAdmin.id,
      title: "Platform Initialized",
      message: "AliSocialPilot AI workspace is seeded with NovaFit Wellness & Lumina Tech Studio.",
      category: "SYSTEM",
      actionUrl: "/admin/clients",
    },
  }).catch(() => null);

  console.log("Seeding complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
