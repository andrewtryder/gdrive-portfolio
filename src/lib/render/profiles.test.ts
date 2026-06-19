import { describe, it, expect } from "vitest";
import {
  getRenderProfile,
  buildR2Key,
  buildCatalogThumbKey,
  isCatalogThumbnailUrl,
} from "./profiles";

describe("render profiles", () => {
  it("defines devotional profile with hero, thumb, og, png, and social outputs", () => {
    const profile = getRenderProfile("devotional");
    expect(profile?.specs).toHaveLength(8);
    expect(profile?.specs.map((s) => s.name)).toEqual([
      "hero-2560.webp",
      "hero-1600.webp",
      "hero-1080.webp",
      "thumb.webp",
      "og.jpg",
      "preview.png",
      "social-twitter.jpg",
      "social-instagram.jpg",
    ]);
  });

  it("builds stable R2 keys", () => {
    const profile = getRenderProfile("devotional");
    expect(profile).not.toBeNull();
    const key = buildR2Key(profile!, "abc123", "hero-2560.webp");
    expect(key).toBe("renders/devotional/abc123/1/hero-2560.webp");
  });

  it("builds catalog thumbnail keys", () => {
    expect(buildCatalogThumbKey("abc123")).toBe("catalog/abc123/thumb.webp");
    expect(
      isCatalogThumbnailUrl(
        "http://localhost:8787/v1/renders/file/catalog%2Fabc%2Fthumb.webp"
      )
    ).toBe(true);
    expect(isCatalogThumbnailUrl("https://lh3.googleusercontent.com/x")).toBe(
      false
    );
  });
});
