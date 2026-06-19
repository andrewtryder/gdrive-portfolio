import { describe, it, expect } from "vitest";
import {
  renderSpecIdempotencyKey,
  catalogThumbIdempotencyKey,
  metadataPatchIdempotencyKey,
  syncCatalogIdempotencyKey,
} from "./keys";

describe("job idempotency keys", () => {
  it("builds stable render spec keys", () => {
    expect(renderSpecIdempotencyKey("abc", "devotional", "hero-2560.webp")).toBe(
      "render:abc:devotional:hero-2560.webp:default"
    );
    expect(
      renderSpecIdempotencyKey("abc", "devotional", "thumb.webp", "daily/x")
    ).toBe("render:abc:devotional:thumb.webp:daily/x");
  });

  it("builds catalog thumb keys", () => {
    expect(catalogThumbIdempotencyKey("abc")).toBe("catalog_thumb:abc");
  });

  it("builds sync catalog keys", () => {
    expect(syncCatalogIdempotencyKey("folder1")).toBe("sync_catalog:folder1");
  });

  it("hashes metadata patches", async () => {
    const a = await metadataPatchIdempotencyKey("p1", { tags: ["a"] });
    const b = await metadataPatchIdempotencyKey("p1", { tags: ["a"] });
    const c = await metadataPatchIdempotencyKey("p1", { tags: ["b"] });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a.startsWith("metadata:p1:")).toBe(true);
  });
});
