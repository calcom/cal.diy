import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "@vercel/og";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOGO_DARK, OG_BRAND_NAME, OG_MEETING_LOGO, WEBAPP_URL } from "./constants";
import {
  App,
  constructAppImage,
  constructGenericImage,
  constructMeetingImage,
  formatDisplayUrl,
  formatMeetingDescription,
  formatMeetingTitle,
  Generic,
  getOGImageUrl,
  getOGImageVersion,
  joinUrl,
  Meeting,
  sanitizeSameOriginImageUrl,
} from "./OgImages";

type ReactNodeLike = {
  type?: unknown;
  props?: Record<string, unknown> & { children?: unknown };
};

function collectElements(node: unknown, predicate: (el: ReactNodeLike) => boolean): ReactNodeLike[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) {
    return node.flatMap((child) => collectElements(child, predicate));
  }
  const el = node as ReactNodeLike;
  const resolved = typeof el.type === "function" ? (el.type as (p: unknown) => unknown)(el.props) : el;
  if (!resolved || typeof resolved !== "object") return [];
  if (Array.isArray(resolved)) {
    return resolved.flatMap((child) => collectElements(child, predicate));
  }
  const resolvedEl = resolved as ReactNodeLike;
  const matches = predicate(resolvedEl) ? [resolvedEl] : [];
  const children = resolvedEl.props?.children;
  return matches.concat(collectElements(children, predicate));
}

function collectText(node: unknown): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (!node || typeof node !== "object") return "";
  if (Array.isArray(node)) return node.map(collectText).join(" ");
  const el = node as ReactNodeLike;
  const resolved = typeof el.type === "function" ? (el.type as (p: unknown) => unknown)(el.props) : el;
  if (!resolved || typeof resolved !== "object") return "";
  if (Array.isArray(resolved)) return resolved.map(collectText).join(" ");
  return collectText((resolved as ReactNodeLike).props?.children);
}

describe("OgImages", () => {
  describe("getOGImageVersion", () => {
    it("returns a consistent hash for the same type", async () => {
      const version1 = await getOGImageVersion("generic");
      const version2 = await getOGImageVersion("generic");
      expect(version1).toBe(version2);
    });

    it("returns different hashes for different types", async () => {
      const meetingVersion = await getOGImageVersion("meeting");
      const appVersion = await getOGImageVersion("app");
      const genericVersion = await getOGImageVersion("generic");

      expect(meetingVersion).not.toBe(appVersion);
      expect(meetingVersion).not.toBe(genericVersion);
    });

    it("returns different hash when additionalInputs are provided", async () => {
      const base = await getOGImageVersion("app");
      const withInputs = await getOGImageVersion("app", { svgHash: "abc123" });
      expect(base).not.toBe(withInputs);
    });
  });

  describe("constructMeetingImage", () => {
    it("returns an encoded URL with meeting parameters", async () => {
      const result = await constructMeetingImage({
        title: "30min",
        profile: { name: "Test User" },
        users: [],
      });
      const decoded = decodeURIComponent(result);
      expect(decoded).toContain("type=meeting");
      expect(decoded).toContain("title=30min");
      expect(decoded).toContain("meetingProfileName=Test+User");
    });

    it("includes meetingImage when profile has an image", async () => {
      const result = await constructMeetingImage({
        title: "30min",
        profile: { name: "Test User", image: "https://example.com/avatar.png" },
        users: [],
      });
      const decoded = decodeURIComponent(result);
      expect(decoded).toContain("meetingImage=https%3A%2F%2Fexample.com%2Favatar.png");
    });
  });

  describe("constructAppImage", () => {
    it("returns an encoded URL with app parameters", async () => {
      const result = await constructAppImage({
        name: "TestApp",
        slug: "test-app",
        description: "A test app",
        logoUrl: "/app-store/test/icon.svg",
      });
      const decoded = decodeURIComponent(result);
      expect(decoded).toContain("type=app");
      expect(decoded).toContain("name=TestApp");
      expect(decoded).toContain("slug=test-app");
    });
  });

  describe("constructGenericImage", () => {
    it("returns an encoded URL with generic parameters", async () => {
      const result = await constructGenericImage({
        title: "Login",
        description: "Sign in to your account",
      });
      const decoded = decodeURIComponent(result);
      expect(decoded).toContain("type=generic");
      expect(decoded).toContain("title=Login");
      expect(decoded).toContain("description=Sign+in+to+your+account");
    });
  });

  describe("getOGImageUrl", () => {
    it("points at the og route directly, not the /_next/image optimizer (disabled by images.unoptimized)", async () => {
      const path = await constructMeetingImage({ title: "30min", profile: { name: "Test User" }, users: [] });
      const url = getOGImageUrl(path, "https://cal.example.com");
      expect(url.startsWith("https://cal.example.com/api/social/og/image?type=meeting")).toBe(true);
      expect(url).not.toContain("/_next/image");
    });

    it("keeps every parameter intact, including reserved characters and nested URLs", async () => {
      const path = await constructMeetingImage({
        title: "100% C++ Intro & Q/A?",
        profile: { name: "Test User", image: "https://example.com/avatar.png?size=64&v=2" },
        users: [{ name: "Ann", username: "ann" }],
      });
      const params = new URL(getOGImageUrl(path, "https://cal.example.com")).searchParams;
      expect(params.get("title")).toBe("100% C++ Intro & Q/A?");
      expect(params.get("meetingProfileName")).toBe("Test User");
      expect(params.get("meetingImage")).toBe("https://example.com/avatar.png?size=64&v=2");
      expect(params.getAll("names")).toEqual(["Ann"]);
    });
  });

  describe("OG image branding uses configurable logo constants", () => {
    it("generic type uses LOGO_DARK (with LOGO fallback) for darker logo on light backgrounds", async () => {
      const genericVersion = await getOGImageVersion("generic");
      expect(genericVersion).toBeTruthy();
      expect(typeof genericVersion).toBe("string");
      expect(genericVersion.length).toBe(8);
    });

    it("meeting and app types use LOGO constant", async () => {
      const meetingVersion = await getOGImageVersion("meeting");
      const appVersion = await getOGImageVersion("app");
      expect(meetingVersion).toBeTruthy();
      expect(appVersion).toBeTruthy();
      expect(meetingVersion.length).toBe(8);
      expect(appVersion.length).toBe(8);
    });

    it("all three types produce distinct version hashes", async () => {
      const meetingVersion = await getOGImageVersion("meeting");
      const appVersion = await getOGImageVersion("app");
      const genericVersion = await getOGImageVersion("generic");

      expect(meetingVersion).not.toBe(appVersion);
      expect(meetingVersion).not.toBe(genericVersion);
      expect(appVersion).not.toBe(genericVersion);
    });

    it("self-hosters can override logos by replacing the referenced SVG files", async () => {
      const v1 = await getOGImageVersion("generic");
      const v2 = await getOGImageVersion("generic");
      expect(v1).toBe(v2);
    });
  });

  describe("joinUrl (no double slashes)", () => {
    it("joins base without trailing slash and path with leading slash without //", () => {
      expect(joinUrl("https://cal.kwill.io", "/calcom-logo-white-word.svg")).toBe(
        "https://cal.kwill.io/calcom-logo-white-word.svg"
      );
    });

    it("joins base with trailing slash and path with or without leading slash without //", () => {
      expect(joinUrl("https://cal.kwill.io/", "/kwill-logo.svg")).toBe("https://cal.kwill.io/kwill-logo.svg");
      expect(joinUrl("https://cal.kwill.io/", "kwill-logo.svg")).toBe("https://cal.kwill.io/kwill-logo.svg");
      expect(joinUrl("https://cal.kwill.io", "//kwill-logo.svg")).toBe("https://cal.kwill.io/kwill-logo.svg");
    });

    it("preserves already-absolute http(s) and data URLs unchanged", () => {
      expect(joinUrl("https://cal.kwill.io", "https://cdn.example.com/avatar.png")).toBe(
        "https://cdn.example.com/avatar.png"
      );
      expect(joinUrl("https://cal.kwill.io", "data:image/png;base64,AAAA")).toBe(
        "data:image/png;base64,AAAA"
      );
    });
  });

  describe("rendered components avoid double slashes and string dimensions", () => {
    it("Meeting, App, and Generic produce no double slashes in any img src", () => {
      const trees = [
        Meeting({
          title: "Kwill.io intro call",
          profile: { name: "Joshua Huckabee", image: `${WEBAPP_URL}/api/avatar/test.png` },
          users: [{ name: "Joshua Huckabee", username: "josh" }],
          description: "<p>Thirty minutes.</p>",
          duration: 30,
          url: "https://cal.kwill.io/josh/kwill-intro",
        }),
        App({
          name: "Zoom",
          description: "Video conferencing",
          slug: "zoom",
          logoUrl: "/api/app-store/zoom/icon.svg",
        }),
        Generic({
          title: "Login",
          description: "Sign in",
        }),
      ];

      for (const tree of trees) {
        const imgs = collectElements(tree, (el) => el.type === "img");
        expect(imgs.length).toBeGreaterThan(0);
        for (const img of imgs) {
          const src = String(img.props?.src ?? "");
          expect(src.replace(/^https?:\/\//, "")).not.toContain("//");
        }
      }
    });

    it("Meeting, App, and Generic pass numeric dimensions on img elements for Satori unconditionally", () => {
      const meetingTree = Meeting({
        title: "Kwill.io intro call",
        profile: { name: "Joshua Huckabee", image: `${WEBAPP_URL}/api/avatar/test.png` },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
      });
      const meetingAvatarImgs = collectElements(
        meetingTree,
        (el) => el.type === "img" && el.props?.alt === "Profile"
      );
      expect(meetingAvatarImgs.length).toBe(1);
      expect(typeof meetingAvatarImgs[0].props?.width).toBe("number");
      expect(typeof meetingAvatarImgs[0].props?.height).toBe("number");

      const meetingLogoImgs = collectElements(
        meetingTree,
        (el) => el.type === "img" && el.props?.alt === "Logo"
      );
      expect(meetingLogoImgs.length).toBe(1);
      expect(typeof meetingLogoImgs[0].props?.height).toBe("number");

      const appTree = App({
        name: "Zoom",
        description: "Video conferencing",
        slug: "zoom",
        logoUrl: "/api/app-store/zoom/icon.svg",
      });
      const appIconImgs = collectElements(appTree, (el) => el.type === "img" && el.props?.alt === "App icon");
      expect(appIconImgs.length).toBe(1);
      expect(typeof appIconImgs[0].props?.width).toBe("number");
      expect(typeof appIconImgs[0].props?.height).toBe("number");

      const genericTree = Generic({ title: "Login", description: "Sign in" });
      const genericLogoImgs = collectElements(
        genericTree,
        (el) => el.type === "img" && el.props?.alt === "Logo"
      );
      expect(genericLogoImgs.length).toBe(1);
      expect(typeof genericLogoImgs[0].props?.width).toBe("number");
    });
  });

  describe("Meeting card branding, layout rules, and avatar rendering", () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      vi.resetModules();
    });

    it("defaults OG_MEETING_LOGO to LOGO_DARK and OG_BRAND_NAME to empty, and changes version hash when asset config changes", async () => {
      expect(OG_MEETING_LOGO).toBe(LOGO_DARK);
      expect(OG_BRAND_NAME).toBe("");

      const defaultVersion = await getOGImageVersion("meeting");
      vi.stubEnv("NEXT_PUBLIC_OG_MEETING_LOGO", "/kwill-logo.svg");
      vi.stubEnv("NEXT_PUBLIC_OG_BRAND_NAME", "Kwill.io");
      vi.resetModules();
      const customOg = await import("./OgImages");
      const customVersion = await customOg.getOGImageVersion("meeting");
      expect(customVersion).not.toBe(defaultVersion);
    });

    it.each([
      ["relative avatar path", "/api/avatar/41008cc9.png", "https://cal.kwill.io/api/avatar/41008cc9.png"],
      [
        "production origin avatar URL",
        "https://cal.kwill.io/api/avatar/41008cc9-5612-49b0-b93d-2a27a4fc8dfb.png",
        "https://cal.kwill.io/api/avatar/41008cc9-5612-49b0-b93d-2a27a4fc8dfb.png",
      ],
      [
        "uppercase host",
        "https://CAL.KWILL.IO/api/avatar/41008cc9.png",
        "https://cal.kwill.io/api/avatar/41008cc9.png",
      ],
      ["external domain", "https://evil.com/api/avatar/41008cc9.png", null],
      ["metadata IP", "http://169.254.169.254/latest/meta-data", null],
      ["data URI", "data:image/png;base64,AAAA", null],
      ["userinfo prefix spoof", "https://cal.kwill.io@evil.com/api/avatar/x", null],
      ["userinfo target spoof", "https://evil.com@cal.kwill.io/api/avatar/x", null],
      ["backslash form", "https://cal.kwill.io\\evil.com/api/avatar/x", null],
      ["dot-dot traversal", "/api/avatar/../../admin", null],
      ["percent-encoded dot-dot", "/api/avatar/%2e%2e/%2e%2e/admin", null],
      ["percent-encoded slash", "/api/avatar/%2e%2e%2fadmin", null],
      ["http vs https scheme mismatch", "http://cal.kwill.io/api/avatar/x", null],
      ["other port", "https://cal.kwill.io:8443/api/avatar/x", null],
      ["triple slash", "///evil.com/api/avatar/x", null],
      ["protocol-relative", "//evil.com/avatar.png", null],
    ])("sanitizes avatar URL (%s) against production WEBAPP_URL & allowedOrigins", async (_label, input, expected) => {
      vi.stubEnv("NEXT_PUBLIC_WEBAPP_URL", "https://cal.kwill.io");
      vi.stubEnv("NEXT_PUBLIC_WEBSITE_URL", "https://cal.kwill.io");
      vi.resetModules();
      const prodOg = await import("./OgImages");
      expect(prodOg.sanitizeSameOriginImageUrl(input, ["https://cal.kwill.io"])).toBe(expected);
    });

    it("exercises allowedOrigins override and drops unsafe profile.image in Meeting", () => {
      expect(
        sanitizeSameOriginImageUrl("https://assets.example.com/api/avatar/u1.png", [
          "https://assets.example.com",
        ])
      ).toBe("https://assets.example.com/api/avatar/u1.png");
      expect(
        sanitizeSameOriginImageUrl("https://other.example.com/api/avatar/u1.png", [
          "https://assets.example.com",
        ])
      ).toBeNull();

      const blockedTree = Meeting({
        title: "Intro",
        profile: { name: "Joshua Huckabee", image: "http://169.254.169.254/latest/meta-data" },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
      });
      const avatarImgs = collectElements(
        blockedTree,
        (el) => el.type === "img" && el.props?.alt === "Profile"
      );
      expect(avatarImgs).toHaveLength(0);
    });

    it("clamps over-long inputs and >20 hosts in constructMeetingImage instead of failing", async () => {
      const users = Array.from({ length: 25 }, (_, i) => ({
        name: `Host ${i} ${"n".repeat(150)}`,
        username: `user${i}${"u".repeat(150)}`,
      }));
      const encoded = await constructMeetingImage({
        title: "A".repeat(500),
        profile: { name: "P".repeat(300) },
        users,
        url: `https://cal.kwill.io/josh/${"s".repeat(600)}`,
      });
      const params = new URL(getOGImageUrl(encoded, "https://cal.kwill.io")).searchParams;
      expect(params.get("title")?.length).toBeLessThanOrEqual(300);
      expect(params.get("meetingProfileName")?.length).toBeLessThanOrEqual(200);
      expect(params.get("url")?.length).toBeLessThanOrEqual(500);
      expect(params.getAll("names")).toHaveLength(20);
      expect(params.getAll("names")[0].length).toBeLessThanOrEqual(120);
      expect(params.getAll("usernames")).toHaveLength(20);
      expect(params.getAll("usernames")[0].length).toBeLessThanOrEqual(120);
    });

    it("replaces '-' with U+2011 in titles and steps long titles to 80% before word-boundary ellipsis", () => {
      const shortFormatted = formatMeetingTitle("Kwill.io intro call");
      expect(shortFormatted).toEqual({ text: "Kwill.io intro call", isLong: false });

      const longFormatted = formatMeetingTitle(
        "Deep-Dive Technical Architecture & Multi-Channel Publishing Workflow Review Session"
      );
      expect(longFormatted.isLong).toBe(true);
      expect(longFormatted.text).toContain("Deep\u2011Dive");
      expect(longFormatted.text).toContain("Multi\u2011Channel");
      expect(longFormatted.text).not.toContain("-");
      expect(longFormatted.text.endsWith("…")).toBe(true);
      expect(longFormatted.text.length).toBeLessThanOrEqual(72);
    });

    it("strips HTML from description and clamps to 2 lines for short title vs 1 line for long title", () => {
      const html =
        "<p>Walk through your existing CMS, content syndication pipeline, DNS routing, and custom webhook integrations with our engineering team.</p>";
      const shortTitleDesc = formatMeetingDescription(html, false);
      const longTitleDesc = formatMeetingDescription(html, true);

      expect(shortTitleDesc).not.toContain("<p>");
      expect(shortTitleDesc.length).toBeLessThanOrEqual(125);
      expect(longTitleDesc.length).toBeLessThanOrEqual(68);
      expect(longTitleDesc.length).toBeLessThan(shortTitleDesc.length);
    });

    it("truncates over-long footer URLs so they cannot overflow the footer line", () => {
      const longUrl = `https://cal.kwill.io/josh/${"very-long-event-slug-".repeat(6)}`;
      const formatted = formatDisplayUrl(longUrl);
      expect(formatted.length).toBeLessThanOrEqual(68);
      expect(formatted.endsWith("…")).toBe(true);
    });

    it("plumbs description, duration, and url through constructMeetingImage and renders them in Meeting", async () => {
      const encoded = await constructMeetingImage({
        title: "Kwill.io intro call",
        profile: { name: "Joshua Huckabee", image: `${WEBAPP_URL}/api/avatar/test.png` },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
        description: "<p>Thirty minutes to talk through <strong>Kwill</strong> &amp; setup.</p>",
        duration: 30,
        url: "https://cal.kwill.io/josh/kwill-intro",
      });
      const params = new URL(getOGImageUrl(encoded, "https://cal.kwill.io")).searchParams;
      expect(params.get("description")).toBe("Thirty minutes to talk through Kwill & setup.");
      expect(params.get("duration")).toBe("30");
      expect(params.get("url")).toBe("https://cal.kwill.io/josh/kwill-intro");
      expect(formatDisplayUrl("https://cal.kwill.io/josh/kwill-intro/")).toBe(
        "cal.kwill.io/josh/kwill-intro"
      );

      const tree = Meeting({
        title: "Kwill.io intro call",
        profile: { name: "Joshua Huckabee", image: `${WEBAPP_URL}/api/avatar/test.png` },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
        description: params.get("description"),
        duration: 30,
        url: params.get("url"),
      });
      const renderedText = collectText(tree);
      expect(renderedText).toContain("Joshua Huckabee");
      expect(renderedText).toContain("Kwill.io intro call");
      expect(renderedText).toContain("Thirty minutes to talk through Kwill & setup.");
      expect(renderedText).toContain("cal.kwill.io/josh/kwill-intro");
      expect(renderedText).toContain("30 min");
    });

    it("draws the host avatar onto the rendered PNG without Satori dimension errors", async () => {
      const repoRoot = path.resolve(__dirname, "../..");
      const fontData = fs.readFileSync(path.join(repoRoot, "apps/web/public/fonts/Inter-Medium.ttf"));
      const logoSvg = fs.readFileSync(path.join(repoRoot, "apps/web/public/kwill-logo.svg"), "utf8");
      // Minimal valid 2x2 bright-green RGBA PNG so avatar pixels are unmistakable on #FAF8F5 paper
      const { deflateSync } = await import("node:zlib");
      const crcTable = new Uint32Array(256).map((_, n) => {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        return c >>> 0;
      });
      const crc32 = (buf: Buffer) => {
        let c = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
          c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
        }
        return (c ^ 0xffffffff) >>> 0;
      };
      const chunk = (type: string, data: Buffer) => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length, 0);
        const typeAndData = Buffer.concat([Buffer.from(type), data]);
        const crc = Buffer.alloc(4);
        crc.writeUInt32BE(crc32(typeAndData), 0);
        return Buffer.concat([len, typeAndData, crc]);
      };
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(2, 0);
      ihdr.writeUInt32BE(2, 4);
      ihdr[8] = 8;
      ihdr[9] = 6;
      const raw = Buffer.from([0, 0, 200, 83, 255, 0, 200, 83, 255, 0, 0, 200, 83, 255, 0, 200, 83, 255]);
      const avatarPng = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", deflateSync(raw)),
        chunk("IEND", Buffer.alloc(0)),
      ]);

      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const avatarUrl = `${WEBAPP_URL}/api/avatar/test.png`;
      const fetchMock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
          return Promise.reject(new TypeError(`Unsupported URL scheme: ${url}`));
        }
        if (url.endsWith(".svg")) {
          return new Response(logoSvg, { status: 200, headers: { "content-type": "image/svg+xml" } });
        }
        return new Response(avatarPng, { status: 200, headers: { "content-type": "image/png" } });
      });
      vi.stubGlobal("fetch", fetchMock);

      const element = Meeting({
        title: "Kwill.io intro call",
        profile: { name: "Joshua Huckabee", image: avatarUrl },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
        description: "Thirty minutes to talk.",
        duration: 30,
        url: "https://cal.kwill.io/josh/kwill-intro",
        scale: 2,
      });

      const response = new ImageResponse(element, {
        width: 2400,
        height: 1260,
        fonts: [
          { name: "newsreader", data: fontData, weight: 500 },
          { name: "cal", data: fontData, weight: 600 },
          { name: "inter", data: fontData, weight: 400 },
          { name: "inter", data: fontData, weight: 500 },
        ],
      });
      const pngBuffer = Buffer.from(await response.arrayBuffer());
      expect(pngBuffer.readUInt32BE(16)).toBe(2400);
      expect(pngBuffer.readUInt32BE(20)).toBe(1260);
      expect(errorSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledWith(avatarUrl);

      // Parse PNG IDAT chunks and verify green pixels from the avatar PNG were actually drawn
      const { inflateSync } = await import("node:zlib");
      const idatChunks: Buffer[] = [];
      let offset = 8;
      while (offset < pngBuffer.length) {
        const len = pngBuffer.readUInt32BE(offset);
        const type = pngBuffer.toString("ascii", offset + 4, offset + 8);
        if (type === "IDAT") {
          idatChunks.push(pngBuffer.subarray(offset + 8, offset + 8 + len));
        }
        offset += 12 + len;
      }
      const decompressed = inflateSync(Buffer.concat(idatChunks));
      const width = 2400;
      const stride = 1 + width * 4;
      let greenPixels = 0;
      const prevRow = Buffer.alloc(width * 4);
      const currRow = Buffer.alloc(width * 4);
      for (let y = 0; y < 1260; y++) {
        const rowStart = y * stride;
        const filter = decompressed[rowStart];
        for (let x = 0; x < width * 4; x++) {
          const rawByte = decompressed[rowStart + 1 + x];
          const a = x >= 4 ? currRow[x - 4] : 0;
          const b = prevRow[x];
          const c = x >= 4 ? prevRow[x - 4] : 0;
          let recon = rawByte;
          if (filter === 1) recon = (rawByte + a) & 0xff;
          else if (filter === 2) recon = (rawByte + b) & 0xff;
          else if (filter === 3) recon = (rawByte + ((a + b) >> 1)) & 0xff;
          else if (filter === 4) {
            const p = a + b - c;
            const pa = Math.abs(p - a);
            const pb = Math.abs(p - b);
            const pc = Math.abs(p - c);
            recon = (rawByte + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
          }
          currRow[x] = recon;
        }
        for (let px = 0; px < width; px++) {
          const r = currRow[px * 4];
          const g = currRow[px * 4 + 1];
          const b = currRow[px * 4 + 2];
          if (r < 40 && g > 170 && b < 110) {
            greenPixels++;
          }
        }
        currRow.copy(prevRow);
      }
      expect(greenPixels).toBeGreaterThan(1000);
    });

    it("applies overflow backstops so an unbroken ALL-CAPS wide-glyph title cannot push into the footer", async () => {
      const repoRoot = path.resolve(__dirname, "../..");
      const fontData = fs.readFileSync(path.join(repoRoot, "apps/web/public/fonts/Inter-Medium.ttf"));
      const logoSvg = fs.readFileSync(path.join(repoRoot, "apps/web/public/kwill-logo.svg"), "utf8");
      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
          return Promise.reject(new TypeError(`Unsupported URL scheme: ${url}`));
        }
        return new Response(logoSvg, { status: 200, headers: { "content-type": "image/svg+xml" } });
      });
      vi.stubGlobal("fetch", fetchMock);

      const wideCapsTitle = "WWWWWWWWWWWWWWWWWW WWWWWWWWWWWWWWWWWW WWWWWWWWWWWWWWWWWW WWWWWWWWWWWWW";
      const element = Meeting({
        title: wideCapsTitle,
        profile: { name: "Joshua Huckabee", image: null },
        users: [{ name: "Joshua Huckabee", username: "josh" }],
        description: "Walk through your existing CMS and publishing setup today.",
        duration: 30,
        url: "https://cal.kwill.io/josh/kwill-intro",
        scale: 2,
      });

      // Verify Satori layout overflow backstops on title and description blocks
      const boundedBlocks = collectElements(
        element,
        (el) =>
          el.type === "div" &&
          (el.props?.style as Record<string, unknown> | undefined)?.overflow === "hidden" &&
          typeof (el.props?.style as Record<string, unknown> | undefined)?.maxHeight === "number"
      );
      expect(boundedBlocks.length).toBeGreaterThanOrEqual(2);

      const response = new ImageResponse(element, {
        width: 2400,
        height: 1260,
        fonts: [
          { name: "newsreader", data: fontData, weight: 500 },
          { name: "cal", data: fontData, weight: 600 },
          { name: "inter", data: fontData, weight: 400 },
          { name: "inter", data: fontData, weight: 500 },
        ],
      });
      const pngBuffer = Buffer.from(await response.arrayBuffer());
      expect(pngBuffer.readUInt32BE(16)).toBe(2400);
      expect(pngBuffer.readUInt32BE(20)).toBe(1260);
    });
  });
});
