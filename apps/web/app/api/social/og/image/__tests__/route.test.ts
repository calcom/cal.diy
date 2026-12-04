import { WEBAPP_URL } from "@calcom/lib/constants";
import { getOGImageVersion } from "@calcom/lib/OgImages";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "../route";

vi.mock("next/og", () => ({
  ImageResponse: vi.fn().mockImplementation(function () {
    return {
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3, 4]));
          controller.close();
        },
      }),
    };
  }),
}));

vi.mock("@calcom/lib/OgImages", async (importOriginal) => {
  return await importOriginal();
});

vi.mock(import("@calcom/lib/constants"), async (importOriginal) => {
  return await importOriginal();
});

vi.mock("@calcom/web/public/app-store/svg-hashes.json", () => ({
  default: {
    huddle01video: "81a0653b",
    zoomvideo: "d1c78abf",
  },
}));

global.fetch = vi.fn();

function createNextRequest(url: string): NextRequest {
  const request = new Request(url, { method: "GET" });
  return new NextRequest(request);
}

describe("GET /api/social/og/image", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(global.fetch).mockResolvedValue({
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
    } as any);
  });

  describe("Validation errors (400 Bad Request)", () => {
    test("meeting type: returns 400 when required parameters are missing", async () => {
      const request = createNextRequest("http://example.com/api/social/og/image?type=meeting");
      const response = await GET(request);

      expect(response.status).toBe(400);
      expect(response.headers.get("Content-Type")).toBe("application/json");

      const errorData = await response.json();
      expect(errorData.error).toBe("Invalid parameters for meeting image");
      expect(errorData.message).toBe(
        "Required parameters: title, meetingProfileName. Optional: names, usernames, meetingImage, description, duration, url"
      );
    });

    test("app type: returns 400 when required parameters are missing", async () => {
      const request = createNextRequest("http://example.com/api/social/og/image?type=app");
      const response = await GET(request);

      expect(response.status).toBe(400);
      const errorData = await response.json();
      expect(errorData.error).toBe("Invalid parameters for app image");
      expect(errorData.message).toBe("Required parameters: name, description, slug");
    });

    test("generic type: returns 400 when required parameters are missing", async () => {
      const request = createNextRequest("http://example.com/api/social/og/image?type=generic");
      const response = await GET(request);

      expect(response.status).toBe(400);
      const errorData = await response.json();
      expect(errorData.error).toBe("Invalid parameters for generic image");
      expect(errorData.message).toBe("Required parameters: title, description");
    });
  });

  describe("Not found errors (404 Not Found)", () => {
    test("returns 404 when no type parameter is provided", async () => {
      const request = createNextRequest("http://example.com/api/social/og/image");
      const response = await GET(request);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe("Wrong image type");
    });

    test("returns 404 when invalid type parameter is provided", async () => {
      const request = createNextRequest("http://example.com/api/social/og/image?type=invalid");
      const response = await GET(request);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe("Wrong image type");
    });
  });

  describe("Server errors (500 Internal Server Error)", () => {
    test("returns 500 when ImageResponse throws", async () => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        throw new Error("ImageResponse failed");
      });

      const request = createNextRequest(
        "http://example.com/api/social/og/image?type=meeting&title=Test&meetingProfileName=John"
      );
      const response = await GET(request);

      expect(response.status).toBe(500);
      expect(await response.text()).toBe("Internal server error");
    });
  });

  describe("getOGImageVersion with SVG hash", () => {
    test("app type: ETag changes when SVG hash is provided", async () => {
      const etagWithoutHash = await getOGImageVersion("app");
      const etagWithHash = await getOGImageVersion("app", {
        slug: "huddle01video",
        svgHash: "81a0653b",
      });

      expect(etagWithoutHash).toBeTruthy();
      expect(etagWithHash).toBeTruthy();
      expect(etagWithHash).not.toBe(etagWithoutHash);
    });

    test("app type: different SVG hashes produce different ETags", async () => {
      const etagHash1 = await getOGImageVersion("app", {
        slug: "huddle01video",
        svgHash: "81a0653b",
      });
      const etagHash2 = await getOGImageVersion("app", {
        slug: "zoomvideo",
        svgHash: "d1c78abf",
      });

      expect(etagHash1).toBeTruthy();
      expect(etagHash2).toBeTruthy();
      expect(etagHash1).not.toBe(etagHash2);
    });
  });

  describe("Meeting params plumbing and 2x render config", () => {
    test("passes description, duration, and url into Meeting and loads newsreader font at 2400x1260", async () => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([1, 2, 3, 4]));
              controller.close();
            },
          }),
        } as any;
      });

      const request = createNextRequest(
        "http://example.com/api/social/og/image?type=meeting&title=Kwill.io+intro+call&meetingProfileName=Joshua+Huckabee&description=Short+call&duration=30&url=https%3A%2F%2Fcal.kwill.io%2Fjosh%2Fkwill-intro"
      );
      const response = await GET(request);
      expect(response.status).toBe(200);

      const [element, config] = vi.mocked(ImageResponse).mock.calls[0];
      expect(element.props.description).toBe("Short call");
      expect(element.props.duration).toBe(30);
      expect(element.props.url).toBe("https://cal.kwill.io/josh/kwill-intro");
      expect(element.props.scale).toBe(2);
      expect(config?.width).toBe(2400);
      expect(config?.height).toBe(1260);
      expect(config?.fonts?.some((f) => f.name === "newsreader")).toBe(true);
    });

    test("treats empty duration= as absent instead of returning 400", async () => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([1, 2, 3, 4]));
              controller.close();
            },
          }),
        } as any;
      });

      const request = createNextRequest(
        "http://example.com/api/social/og/image?type=meeting&title=Test&meetingProfileName=John&duration="
      );
      const response = await GET(request);
      expect(response.status).toBe(200);
      const [element] = vi.mocked(ImageResponse).mock.calls[0];
      expect(element.props.duration).toBeUndefined();
    });
  });

  describe("Meeting input validation & SSRF protection", () => {
    test.each([
      ["external URL", "https://evil.com/big.png"],
      ["metadata IP", "http://169.254.169.254/latest/meta-data"],
      ["data URI", "data:image/png;base64,AAAA"],
    ])("drops unsafe meetingImage (%s) and renders without avatar", async (_label, unsafeUrl) => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([1, 2, 3, 4]));
              controller.close();
            },
          }),
        } as any;
      });

      const request = createNextRequest(
        `http://example.com/api/social/og/image?type=meeting&title=Test&meetingProfileName=John&meetingImage=${encodeURIComponent(unsafeUrl)}`
      );
      const response = await GET(request);
      expect(response.status).toBe(200);
      const [element] = vi.mocked(ImageResponse).mock.calls[0];
      expect(element.props.profile.image).toBeNull();
    });

    test("preserves same-origin meetingImage under WEBAPP_URL", async () => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([1, 2, 3, 4]));
              controller.close();
            },
          }),
        } as any;
      });

      const request = createNextRequest(
        "http://example.com/api/social/og/image?type=meeting&title=Test&meetingProfileName=John&meetingImage=%2Fapi%2Favatar%2F41008cc9.png"
      );
      const response = await GET(request);
      expect(response.status).toBe(200);
      const [element] = vi.mocked(ImageResponse).mock.calls[0];
      expect(element.props.profile.image).toBe(`${WEBAPP_URL}/api/avatar/41008cc9.png`);
    });

    test("clamps a 500-char title and 25-host collective event instead of returning 400", async () => {
      const { ImageResponse } = await import("next/og");
      vi.mocked(ImageResponse).mockImplementation(function () {
        return {
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([1, 2, 3, 4]));
              controller.close();
            },
          }),
        } as any;
      });

      const hostParams = Array.from({ length: 25 }, (_, i) => `names=Host+${i}&usernames=host${i}`).join("&");
      const request = createNextRequest(
        `http://example.com/api/social/og/image?type=meeting&title=${"T".repeat(500)}&meetingProfileName=${"P".repeat(300)}&${hostParams}`
      );
      const response = await GET(request);
      expect(response.status).toBe(200);
      const [element] = vi.mocked(ImageResponse).mock.calls[0];
      expect(element.props.title.length).toBe(300);
      expect(element.props.profile.name.length).toBe(200);
      expect(element.props.users).toHaveLength(20);
    });

    test.each([
      ["absurdly long title (>10x cap)", `title=${"a".repeat(3500)}`],
      ["absurdly long description (>10x cap)", `title=Test&description=${"a".repeat(5500)}`],
      [
        "absurdly long url (>10x cap)",
        `title=Test&url=${encodeURIComponent(`https://cal.kwill.io/${"a".repeat(5500)}`)}`,
      ],
      ["absurdly long name (>10x cap)", `title=Test&names=${"a".repeat(1500)}&usernames=josh`],
      ["absurdly long username (>10x cap)", `title=Test&names=Josh&usernames=${"a".repeat(1500)}`],
    ])("rejects %s with 400", async (_label, querySuffix) => {
      const request = createNextRequest(
        `http://example.com/api/social/og/image?type=meeting&meetingProfileName=John&${querySuffix}`
      );
      const response = await GET(request);
      expect(response.status).toBe(400);
    });
  });
});
