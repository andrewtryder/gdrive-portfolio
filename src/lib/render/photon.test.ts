import { describe, it, expect } from "vitest";
import { computeResizeDimensions } from "./dimensions";
import type { RenderSpec } from "./profiles";

describe("computeResizeDimensions", () => {
  const heroSpec: RenderSpec = {
    name: "hero-2560.webp",
    contentType: "image/webp",
    width: 2560,
    format: "webp",
    quality: 75,
  };

  const ogSpec: RenderSpec = {
    name: "og.jpg",
    contentType: "image/jpeg",
    width: 1200,
    height: 630,
    fit: "cover",
    format: "jpeg",
    quality: 85,
  };

  it("downscales wide images to target width", () => {
    expect(computeResizeDimensions(4000, 3000, heroSpec)).toEqual({
      width: 2560,
      height: 1920,
    });
  });

  it("does not enlarge images smaller than target width", () => {
    expect(computeResizeDimensions(800, 600, heroSpec)).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("returns fixed dimensions for cover crops", () => {
    expect(computeResizeDimensions(4000, 3000, ogSpec)).toEqual({
      width: 1200,
      height: 630,
    });
  });
});
