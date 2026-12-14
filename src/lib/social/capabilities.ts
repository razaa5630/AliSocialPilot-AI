import { PlatformType } from "@prisma/client";

export interface PlatformCapability {
  platform: PlatformType;
  displayName: string;
  supportsDirectPost: boolean;
  supportsVideo: boolean;
  supportsCarousel: boolean;
  supportsAnalytics: boolean;
  supportsProfileWrite: boolean;
  maxCaptionLength: number;
  requiredScopes: string[];
  oauthEnvPrefix: string;
  authorizeBaseUrl: string | null;
  limitationsNote: string;
}

export const PLATFORM_CAPABILITIES: Record<PlatformType, PlatformCapability> = {
  INSTAGRAM: {
    platform: "INSTAGRAM",
    displayName: "Instagram Business",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 2200,
    requiredScopes: ["instagram_basic", "instagram_content_publish", "instagram_manage_insights"],
    oauthEnvPrefix: "INSTAGRAM",
    authorizeBaseUrl: "https://www.facebook.com/v20.0/dialog/oauth",
    limitationsNote: "Requires Business/Creator account linked to a Facebook Page. Bio updates are not supported via API.",
  },
  FACEBOOK: {
    platform: "FACEBOOK",
    displayName: "Facebook Pages",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: true,
    supportsProfileWrite: true,
    maxCaptionLength: 63206,
    requiredScopes: ["pages_manage_posts", "pages_read_engagement", "pages_show_list"],
    oauthEnvPrefix: "FACEBOOK",
    authorizeBaseUrl: "https://www.facebook.com/v20.0/dialog/oauth",
    limitationsNote: "Supports Page posts, videos, insights, and Page about/bio updates.",
  },
  YOUTUBE: {
    platform: "YOUTUBE",
    displayName: "YouTube",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: false,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 5000,
    requiredScopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/yt-analytics.readonly"],
    oauthEnvPrefix: "YOUTUBE",
    authorizeBaseUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    limitationsNote: "Supports video & Shorts uploads. YouTube Community Posts are not exposed via official Data API v3 (manual workflow provided).",
  },
  TIKTOK: {
    platform: "TIKTOK",
    displayName: "TikTok",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: false,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 2200,
    requiredScopes: ["user.info.basic", "video.publish", "video.list"],
    oauthEnvPrefix: "TIKTOK",
    authorizeBaseUrl: "https://www.tiktok.com/v2/auth/authorize/",
    limitationsNote: "Requires TikTok Content Posting API audit approval for public direct publishing.",
  },
  LINKEDIN: {
    platform: "LINKEDIN",
    displayName: "LinkedIn",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 3000,
    requiredScopes: ["w_member_social", "w_organization_social", "r_organization_social"],
    oauthEnvPrefix: "LINKEDIN",
    authorizeBaseUrl: "https://www.linkedin.com/oauth/v2/authorization",
    limitationsNote: "Supports Member & Organization posts and page analytics.",
  },
  PINTEREST: {
    platform: "PINTEREST",
    displayName: "Pinterest",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: false,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 500,
    requiredScopes: ["pins:read", "pins:write", "boards:read", "user_accounts:read"],
    oauthEnvPrefix: "PINTEREST",
    authorizeBaseUrl: "https://www.pinterest.com/oauth/",
    limitationsNote: "Requires selecting a target Board ID when creating Pins.",
  },
  X: {
    platform: "X",
    displayName: "X (Twitter)",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 280,
    requiredScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    oauthEnvPrefix: "X",
    authorizeBaseUrl: "https://twitter.com/i/oauth2/authorize",
    limitationsNote: "280-char limit for standard posts. Analytics endpoints depend on X API tier.",
  },
  THREADS: {
    platform: "THREADS",
    displayName: "Threads",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: true,
    supportsProfileWrite: false,
    maxCaptionLength: 500,
    requiredScopes: ["threads_basic", "threads_content_publish", "threads_manage_insights"],
    oauthEnvPrefix: "THREADS",
    authorizeBaseUrl: "https://threads.net/oauth/authorize",
    limitationsNote: "Supports text, image, video, and up to 20-item carousels.",
  },
  TELEGRAM: {
    platform: "TELEGRAM",
    displayName: "Telegram Channels",
    supportsDirectPost: true,
    supportsVideo: true,
    supportsCarousel: true,
    supportsAnalytics: false,
    supportsProfileWrite: false,
    maxCaptionLength: 4096,
    requiredScopes: ["bot_admin_channel"],
    oauthEnvPrefix: "TELEGRAM",
    authorizeBaseUrl: null,
    limitationsNote: "Connects via Telegram Bot Token as channel admin. Channel engagement analytics are not available via Bot API.",
  },
};

export function isPlatformOAuthConfigured(platform: PlatformType): boolean {
  const cap = PLATFORM_CAPABILITIES[platform];
  if (platform === "TELEGRAM") {
    return Boolean(process.env.TELEGRAM_BOT_TOKEN);
  }
  const clientId = process.env[`${cap.oauthEnvPrefix}_CLIENT_ID`];
  const clientSecret = process.env[`${cap.oauthEnvPrefix}_CLIENT_SECRET`];
  return Boolean(clientId && clientSecret);
}

export function buildOAuthAuthorizeUrl(
  platform: PlatformType,
  state: string,
  redirectUri: string
): string | null {
  const cap = PLATFORM_CAPABILITIES[platform];
  if (!cap.authorizeBaseUrl) return null;
  const clientId = process.env[`${cap.oauthEnvPrefix}_CLIENT_ID`];
  if (!clientId) return null;

  const url = new URL(cap.authorizeBaseUrl);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", cap.requiredScopes.join(" "));
  url.searchParams.set("state", state);
  return url.toString();
}
