import type React from "react";
import { CAL_URL, LOGO, LOGO_DARK, OG_BRAND_NAME, OG_MEETING_LOGO, WEBAPP_URL } from "./constants";

// Ensures tw prop is typed.
declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface HTMLAttributes<T> {
    tw?: string;
  }
}

export interface MeetingImageProps {
  title: string;
  profile: { name: string; image?: string | null };
  users?: { name: string; username: string }[];
  description?: string | null;
  duration?: number | null;
  url?: string | null;
  scale?: 1 | 2;
}

export interface AppImageProps {
  name: string;
  description: string;
  slug: string;
  logoUrl: string;
}

export interface GenericImageProps {
  title: string;
  description: string;
}

export interface ScreenshotImageProps {
  image: string;
  /**
   * Fallback image to use if the image prop fails to load.
   */
  fallbackImage: string;
}

interface WrapperProps {
  children: React.ReactNode;
  variant?: "light" | "dark";
  rotateBackground?: boolean;
}

const SHORT_TITLE_MAX_CHARS = 32;
const LONG_TITLE_MAX_CHARS = 72;
const SHORT_TITLE_DESC_MAX_CHARS = 125;
const LONG_TITLE_DESC_MAX_CHARS = 68;
const FOOTER_URL_MAX_CHARS = 68;
const SAFE_STATIC_IMAGE_PATH_RE = /^\/[a-zA-Z0-9_.-]+\.(png|jpg|jpeg|webp|svg)$/i;

export const OG_MEETING_LIMITS = {
  title: 300,
  meetingProfileName: 200,
  description: 500,
  url: 500,
  name: 120,
  username: 120,
  maxUsers: 20,
} as const;

const joinMultipleNames = (names: string[] = []) => {
  if (names.length === 0) return "";
  const copy = [...names];
  const lastName = copy.pop();
  return `${copy.length > 0 ? `${copy.join(", ")} & ${lastName}` : lastName}`;
};

/**
 * Join a base URL and relative path with a single slash, preserving absolute or data URLs.
 */
export const joinUrl = (base: string, path: string): string => {
  if (!path) return base;
  if (/^https?:\/\/|^data:/i.test(path)) return path;
  const normalizedBase = base.replace(/\/+$/, "");
  const normalizedPath = path.replace(/^\/+/, "");
  return normalizedPath ? `${normalizedBase}/${normalizedPath}` : normalizedBase;
};

/**
 * Allow only same-origin avatar/image URLs under WEBAPP_URL (or CAL_URL) to prevent SSRF
 * and oversized arbitrary external fetches during OG rendering.
 */
export const sanitizeSameOriginImageUrl = (
  image: string | null | undefined,
  allowedOrigins: string[] = [WEBAPP_URL, CAL_URL]
): string | null => {
  if (!image || typeof image !== "string") return null;
  const trimmed = image.trim();
  if (
    !trimmed ||
    /^data:/i.test(trimmed) ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /%2f|%5c/i.test(trimmed)
  ) {
    return null;
  }

  let baseOrigin: string;
  try {
    baseOrigin = new URL(WEBAPP_URL).origin;
  } catch {
    return null;
  }

  const normalizedOrigins = new Set<string>();
  for (const candidate of allowedOrigins) {
    try {
      normalizedOrigins.add(new URL(candidate).origin);
    } catch {
      // Ignore invalid origin entries
    }
  }

  let parsed: URL;
  try {
    parsed = trimmed.startsWith("/") ? new URL(trimmed, baseOrigin) : new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (!normalizedOrigins.has(parsed.origin)) return null;

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  if (decodedPath.includes("\\") || /(^|\/)\.\.($|\/)/.test(decodedPath)) {
    return null;
  }

  const isAllowedPath = decodedPath.startsWith("/api/avatar/") || SAFE_STATIC_IMAGE_PATH_RE.test(decodedPath);
  if (!isAllowedPath) return null;

  return parsed.toString();
};

const makeAbsoluteUrl = (url: string) => joinUrl(CAL_URL, url);

export const stripHtmlAndNormalize = (input: string): string =>
  input
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

export const truncateWords = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  const slice = text.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.5 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:!?-]+$/, "")}…`;
};

/**
 * Format event title for Satori: replace ASCII hyphens with U+2011 so lines never break
 * after a hyphen, and step long titles down before applying word-boundary ellipsis.
 */
export const formatMeetingTitle = (title: string): { text: string; isLong: boolean } => {
  const normalized = stripHtmlAndNormalize(title).replace(/-/g, "\u2011");
  const isLong = normalized.length > SHORT_TITLE_MAX_CHARS;
  return {
    text: isLong ? truncateWords(normalized, LONG_TITLE_MAX_CHARS) : normalized,
    isLong,
  };
};

export const formatMeetingDescription = (
  description: string | null | undefined,
  isLongTitle: boolean
): string => {
  if (!description) return "";
  const normalized = stripHtmlAndNormalize(description);
  if (!normalized) return "";
  return truncateWords(normalized, isLongTitle ? LONG_TITLE_DESC_MAX_CHARS : SHORT_TITLE_DESC_MAX_CHARS);
};

export const formatDisplayUrl = (url: string | null | undefined): string => {
  if (!url) return "";
  const stripped = url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  if (stripped.length <= FOOTER_URL_MAX_CHARS) return stripped;
  return `${stripped.slice(0, FOOTER_URL_MAX_CHARS - 1)}…`;
};

const OG_ASSETS = {
  meeting: {
    id: "meeting-og-image-v2", // Bump version when changing Meeting component structure/styling
    logo: OG_MEETING_LOGO,
    brandName: OG_BRAND_NAME,
    logoHeight: 60,
    avatarSize: 96,
  },
  app: {
    id: "app-og-image-v1", // Bump version when changing App component structure/styling
    logo: LOGO,
    logoWidth: 150,
    iconSize: 172,
    variant: "light" as const,
  },
  generic: {
    id: "generic-og-image-v1", // Bump version when changing Generic component structure/styling
    logo: LOGO_DARK,
    logoWidth: 350,
    variant: "light" as const,
  },
};

export const getOGImageVersion = async (
  type: keyof typeof OG_ASSETS,
  additionalInputs?: Record<string, string>
) => {
  const versionInputs: Record<string, unknown> = {
    ...OG_ASSETS[type],
    ...(additionalInputs ?? {}),
  };

  const content = JSON.stringify(versionInputs, Object.keys(versionInputs).sort());

  // Use Web Crypto API instead of Node.js crypto for Edge Runtime compatibility (`/api/social/og/image` is an Edge Runtime route)
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  return hashHex.substring(0, 8);
};

/**
 * Absolute og:image URL for a path returned by the construct*Image helpers below.
 *
 * Points straight at /api/social/og/image. It must not go through the /_next/image
 * optimizer: apps/web/next.config.ts sets `images.unoptimized`, so that route is not
 * served and an optimizer URL 404s.
 */
export const getOGImageUrl = (encodedPath: string, baseUrl: string = CAL_URL): string =>
  joinUrl(baseUrl, decodeURIComponent(encodedPath));

/**
 * Test urls:
 * 1. 1 user http://localhost:3000/api/social/og/image?type=meeting&title=super%20long%20event%20title%20for%20testing%20purposes&meetingProfileName=Pro%20Example&meetingImage=http://localhost:3000/pro/avatar.png&names=Pro%20Example&usernames=pro
 * 2. Team event (collection), lot's of people, long title http://localhost:3000/api/social/og/image?type=meeting&title=Getting%20to%20know%20us%20and%20have%20a%20beer%20together&meetingProfileName=Seeded%20Team&names=Team%20Pro%20Example%202&names=Team%20Pro%20Example%203&names=Team%20Pro%20Example%204&names=Team%20Free%20Example&names=Team%20Pro%20Example&usernames=teampro2&usernames=teampro3&usernames=teampro4&usernames=teamfree&usernames=teampro
 * 3. Team event of 2 (collection), http://localhost:3000/api/social/og/image?type=meeting&title=Getting%20to%20know%20each%20other&meetingProfileName=Seeded%20Team&names=Team%20Pro%20Example%202&names=Team%20Pro%20Example%203&usernames=teampro2&usernames=teampro3
 * 4. Team event (round robin) http://localhost:3000/api/social/og/image?type=meeting&title=Round%20Robin%20Seeded%20Team%20Event&meetingProfileName=Seeded%20Team
 * 5. Dynamic collective (2 persons) http://localhost:3000/api/social/og/image?type=meeting&title=15min&meetingProfileName=Team%20Pro%20Example,%20Pro%20Example&names=Team%20Pro%20Example&names=Pro%20Example&usernames=teampro&usernames=pro
 */
export const constructMeetingImage = async ({
  title,
  users = [],
  profile,
  description,
  duration,
  url,
}: MeetingImageProps): Promise<string> => {
  const params = new URLSearchParams({
    type: "meeting",
    title: title.slice(0, OG_MEETING_LIMITS.title),
    meetingProfileName: profile.name.slice(0, OG_MEETING_LIMITS.meetingProfileName),
  });

  if (profile.image) {
    params.set("meetingImage", makeAbsoluteUrl(profile.image));
  }

  const cleanDescription = description ? stripHtmlAndNormalize(description) : "";
  if (cleanDescription) {
    params.set("description", truncateWords(cleanDescription, 160));
  }

  if (typeof duration === "number" && Number.isFinite(duration) && duration > 0) {
    params.set("duration", String(Math.round(duration)));
  }

  if (url) {
    params.set("url", url.slice(0, OG_MEETING_LIMITS.url));
  }

  users.slice(0, OG_MEETING_LIMITS.maxUsers).forEach((user) => {
    params.append("names", user.name.slice(0, OG_MEETING_LIMITS.name));
    params.append("usernames", user.username.slice(0, OG_MEETING_LIMITS.username));
  });

  params.set("v", await getOGImageVersion("meeting"));

  return encodeURIComponent(`/api/social/og/image?${params.toString()}`);
};

/**
 * Test url:
 * http://localhost:3000/api/social/og/image?type=app&name=Huddle01&slug=/api/app-store/huddle01video/icon.svg&description=Huddle01%20is%20a%20new%20video%20conferencing%20software%20native%20to%20Web3%20and%20is%20comparable%20to%20a%20decentralized%20version%20of%20Zoom.%20It%20supports%20conversations%20for...
 */
export const constructAppImage = async ({
  name,
  slug,
  logoUrl,
  description,
}: AppImageProps): Promise<string> => {
  const params = new URLSearchParams({
    type: "app",
    name,
    slug,
    description,
    logoUrl,
  });

  params.set("v", await getOGImageVersion("app"));

  return encodeURIComponent(`/api/social/og/image?${params.toString()}`);
};

export const constructGenericImage = async ({ title, description }: GenericImageProps): Promise<string> => {
  const params = new URLSearchParams({
    type: "generic",
    title,
    description,
  });

  params.set("v", await getOGImageVersion("generic"));

  return encodeURIComponent(`/api/social/og/image?${params.toString()}`);
};

const Wrapper = ({ children, variant = "light", rotateBackground }: WrapperProps) => (
  <div tw="flex w-full h-full">
    <img
      tw="flex absolute left-0 top-0 w-full h-[110%]"
      style={rotateBackground ? { transform: "rotate(180deg)" } : undefined}
      src={joinUrl(WEBAPP_URL, `/social-bg-${variant}-lines.jpg`)}
      alt="background"
      width={1200}
      height={600}
    />
    <div tw="flex flex-col w-full h-full px-[80px] py-[70px] items-start justify-center">{children}</div>
  </div>
);

/**
 * ⚠️ IMPORTANT: When modifying this component's structure, styling, or visual output,
 * remember to bump the version in OG_ASSETS.meeting.id (e.g., "meeting-og-image-v2" → "meeting-og-image-v3")
 * to ensure proper cache invalidation.
 */
export const Meeting = ({
  title,
  users = [],
  profile,
  description,
  duration,
  url,
  scale = 2,
}: MeetingImageProps) => {
  const config = OG_ASSETS.meeting;

  // We filter attendees here based on whether they have an image and filter duplicates.
  // Users ALWAYS have an image (albeit a gray empty person avatar), so this mainly filters out
  // any non existing images for dynamic collectives, while at the same time removing them from
  // the names list, because the profile name of that event is a concatenation of all names.
  const safeProfileImage = sanitizeSameOriginImageUrl(profile.image);
  const attendees = (safeProfileImage ? [{ ...profile, image: safeProfileImage }, ...users] : users).filter(
    (value, index, self) => self.findIndex((v) => v.name === value.name) === index
  );

  // Construct list of avatar urls, removes duplicates and empty/unsafe profile images
  const avatars = attendees
    .map((user) => {
      if ("image" in user && user?.image) return sanitizeSameOriginImageUrl(user.image);
      return null;
    })
    .filter(Boolean) as string[];

  // In case there is NO other attendee than the single meeting profile without an image, we add
  // that name back in here, since the event probably is a round robin event.
  const names = attendees.length > 0 ? attendees.map((user) => user.name) : [profile.name];

  const { text: formattedTitle, isLong: isLongTitle } = formatMeetingTitle(title);
  const formattedDescription = formatMeetingDescription(description, isLongTitle);
  const displayUrl = formatDisplayUrl(url);
  const avatarSize = config.avatarSize * scale;
  const logoHeight = config.logoHeight * scale;
  const titleFontSize = (isLongTitle ? 56 : 70) * scale;
  const hasFooter = Boolean(displayUrl || duration);

  return (
    <div
      tw={`flex flex-col w-full h-full px-[${72 * scale}px] py-[${52 * scale}px] justify-between`}
      style={{ backgroundColor: "#FAF8F5" }}>
      <div tw="flex w-full items-center">
        <img src={joinUrl(WEBAPP_URL, config.logo)} height={logoHeight} alt="Logo" />
        {config.brandName ? (
          <div
            tw={`flex ml-[${14 * scale}px] text-[${34 * scale}px]`}
            style={{ fontFamily: "cal", fontWeight: 600, color: "#171717", letterSpacing: "-0.02em" }}>
            {config.brandName}
          </div>
        ) : null}
      </div>

      <div tw={`flex flex-col w-full my-auto pt-[${48 * scale}px] pb-[${32 * scale}px]`}>
        <div tw={`flex items-center mb-[${18 * scale}px]`}>
          {avatars.length > 0 && (
            <div tw={`flex flex-row items-center mr-[${18 * scale}px]`}>
              {avatars.slice(0, 3).map((avatar, index) => (
                <img
                  key={avatar}
                  src={avatar}
                  alt="Profile"
                  width={avatarSize}
                  height={avatarSize}
                  tw={`rounded-full ${index < Math.min(avatars.length, 3) - 1 || avatars.length > 3 ? `mr-[-${14 * scale}px]` : ""}`}
                  style={{
                    border: `${3 * scale}px solid #E7E2DA`,
                    boxShadow: `0 ${3 * scale}px ${10 * scale}px rgba(23, 23, 23, 0.08)`,
                    objectFit: "cover",
                  }}
                />
              ))}
              {avatars.length > 3 && (
                <div
                  tw={`flex items-center justify-center w-[${avatarSize}px] h-[${avatarSize}px] rounded-full text-[${28 * scale}px]`}
                  style={{
                    backgroundColor: "#171717",
                    color: "#FAF8F5",
                    fontFamily: "inter",
                    fontWeight: 500,
                    border: `${3 * scale}px solid #E7E2DA`,
                  }}>
                  +{avatars.length - 3}
                </div>
              )}
            </div>
          )}
          <div
            tw={`flex text-[${32 * scale}px]`}
            style={{ fontFamily: "inter", fontWeight: 500, color: "#262626" }}>
            {joinMultipleNames(names)}
          </div>
        </div>

        <div
          tw="flex w-full"
          style={{
            fontFamily: "newsreader, inter",
            fontWeight: 500,
            fontSize: titleFontSize,
            color: "#171717",
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
            maxHeight: Math.ceil(titleFontSize * (isLongTitle ? 2.35 : 1.3)),
            overflow: "hidden",
          }}>
          {formattedTitle}
        </div>

        {formattedDescription ? (
          <div
            tw={`flex text-[${28 * scale}px] mt-[${14 * scale}px] w-full`}
            style={{
              fontFamily: "inter",
              fontWeight: 400,
              color: "#525252",
              lineHeight: 1.38,
              maxHeight: Math.ceil(28 * scale * (isLongTitle ? 1.5 : 2.9)),
              overflow: "hidden",
            }}>
            {formattedDescription}
          </div>
        ) : null}
      </div>

      {hasFooter ? (
        <div
          tw={`flex w-full items-center justify-between pt-[${18 * scale}px]`}
          style={{ borderTop: `${1.5 * scale}px solid #E7E2DA` }}>
          <div
            tw={`flex text-[${25 * scale}px]`}
            style={{
              fontFamily: "inter",
              fontWeight: 500,
              color: "#404040",
              maxWidth: 860 * scale,
              overflow: "hidden",
              whiteSpace: "nowrap",
            }}>
            {displayUrl}
          </div>
          {duration ? (
            <div
              tw={`flex text-[${25 * scale}px]`}
              style={{ fontFamily: "inter", fontWeight: 500, color: "#525252" }}>
              {`${Math.round(duration)} min`}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const VisualBlur = ({ logoUrl }: { logoUrl: string }) => {
  // Making a blur of a dark logo is very ugly. We use the filename to indicate,
  // when we don't want to render these blurry blob backgrounds.
  if (logoUrl.indexOf("dark") > -1) return null;

  return (
    <div tw="flex relative">
      {/* Blob top left */}
      <div
        tw="flex absolute top-[-100px] left-[-100px] w-[400px] h-[400px] opacity-80"
        style={{
          filter: "blur(98px)",
          backgroundColor: "rgba(255, 255, 255, 0.7)",
          backgroundImage: `url(${joinUrl(WEBAPP_URL, logoUrl)})`,
          backgroundSize: "400px 400px",
        }}
      />

      {/* Blob bottom right */}
      <div
        tw="flex absolute top-[230px] left-[660px] w-[630px] h-[630px] opacity-80"
        style={{
          filter: "blur(150px)",
          backgroundColor: "rgba(255, 255, 255, 0.7)",
          backgroundImage: `url(${joinUrl(WEBAPP_URL, logoUrl)})`,
          backgroundSize: "630px 630px",
        }}
      />
    </div>
  );
};

/**
 * ⚠️ IMPORTANT: When modifying this component's structure, styling, or visual output,
 * remember to bump the version in OG_ASSETS.app.id (e.g., "app-og-image-v1" → "app-og-image-v2")
 * to ensure proper cache invalidation.
 */
export const App = ({ name, description, logoUrl }: AppImageProps) => {
  const config = OG_ASSETS.app;

  return (
    <Wrapper variant={config.variant}>
      <img
        src={joinUrl(WEBAPP_URL, config.logo)}
        width={config.logoWidth}
        alt="Logo"
        tw="absolute right-[48px] top-[48px]"
      />

      <VisualBlur logoUrl={logoUrl} />

      <div tw="flex items-center w-full">
        <div tw="flex">
          <img
            src={joinUrl(WEBAPP_URL, logoUrl)}
            alt="App icon"
            width={config.iconSize}
            height={config.iconSize}
          />
        </div>
      </div>
      <div style={{ color: "#111827" }} tw="flex mt-auto w-full flex-col">
        <div tw="flex text-[64px] mb-7" style={{ fontFamily: "cal", fontWeight: 600 }}>
          {name}
        </div>
        <div tw="flex text-[36px]" style={{ fontFamily: "inter" }}>
          {description}
        </div>
      </div>
    </Wrapper>
  );
};

/**
 * ⚠️ IMPORTANT: When modifying this component's structure, styling, or visual output,
 * remember to bump the version in OG_ASSETS.generic.id (e.g., "generic-og-image-v1" → "generic-og-image-v2")
 * to ensure proper cache invalidation.
 */
export const Generic = ({ title, description }: GenericImageProps) => {
  const config = OG_ASSETS.generic;

  return (
    <Wrapper variant={config.variant}>
      <div tw="h-full flex flex-col justify-start">
        <div tw="flex items-center justify-center" style={{ fontFamily: "cal", fontWeight: 300 }}>
          <img src={joinUrl(WEBAPP_URL, config.logo)} width={config.logoWidth} alt="Logo" />
        </div>

        <div style={{ color: "#111827" }} tw="relative flex text-[54px] w-full flex-col mt-auto">
          <div tw="flex w-[1040px]" style={{ fontFamily: "cal" }}>
            {title}
          </div>
          <div tw="flex mt-3 w-[1040px]" style={{ fontFamily: "inter" }}>
            {description}
          </div>
        </div>
      </div>
    </Wrapper>
  );
};
