import { describe, it, expect } from "vitest";
import {
  parseAppProperties,
  serializeAppProperties,
  formatDriveApiError,
} from "./client";

describe("parseAppProperties", () => {
  it("parses tags, collections, sort order, and archived flag", () => {
    const result = parseAppProperties({
      tags: "landscape, urban",
      collections: "prints,featured",
      sortOrder: "42",
      archived: "true",
    });

    expect(result).toEqual({
      tags: ["landscape", "urban"],
      collections: ["prints", "featured"],
      sortOrder: 42,
      archived: true,
    });
  });

  it("returns defaults when appProperties are missing", () => {
    expect(parseAppProperties()).toEqual({
      tags: [],
      collections: [],
      sortOrder: null,
      archived: false,
    });
  });
});

describe("serializeAppProperties", () => {
  it("serializes metadata for Drive appProperties", () => {
    expect(
      serializeAppProperties({
        tags: ["a", "b"],
        collections: ["prints"],
        sortOrder: 10,
        archived: false,
      })
    ).toEqual({
      tags: "a,b",
      collections: "prints",
      sortOrder: "10",
      archived: "false",
    });
  });
});

describe("formatDriveApiError", () => {
  it("explains 403 with service account email", () => {
    const msg = formatDriveApiError(
      403,
      '{"error":{}}',
      "svc@test.iam.gserviceaccount.com"
    );
    expect(msg).toContain("Editor");
    expect(msg).toContain("svc@test.iam.gserviceaccount.com");
  });
});
