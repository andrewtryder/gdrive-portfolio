import { describe, expect, it } from "vitest";
import { adminAssetPathname } from "./adminAssets";

describe("adminAssetPathname", () => {
  it("rewrites /admin/assets to /assets", () => {
    expect(adminAssetPathname("/admin/assets/index-abc.js")).toBe(
      "/assets/index-abc.js"
    );
    expect(adminAssetPathname("/admin/assets/index-abc.css")).toBe(
      "/assets/index-abc.css"
    );
  });

  it("serves index.html for /admin routes", () => {
    expect(adminAssetPathname("/admin")).toBe("/index.html");
    expect(adminAssetPathname("/admin/")).toBe("/index.html");
  });

  it("falls back to index.html for extensionless SPA paths", () => {
    expect(adminAssetPathname("/admin/settings")).toBe("/index.html");
  });
});
