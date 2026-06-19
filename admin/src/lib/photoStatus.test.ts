import { describe, expect, it } from "vitest";
import { isCatalogThumbnailUrl, photoStatusFromJobs } from "./photoStatus";
import type { JobSummary } from "./types";

function job(
  overrides: Partial<JobSummary> & Pick<JobSummary, "id" | "type" | "status">
): JobSummary {
  return {
    photoId: "photo-1",
    filename: "test.jpg",
    label: "",
    error: null,
    createdAt: "2026-01-01T12:00:00.000Z",
    startedAt: null,
    finishedAt: null,
    ...overrides,
  };
}

describe("isCatalogThumbnailUrl", () => {
  it("detects R2 catalog thumb URLs", () => {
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

describe("photoStatusFromJobs", () => {
  const photo = { id: "photo-1", thumbnailLink: null as string | null };

  it("returns processing when a render job is active", () => {
    expect(
      photoStatusFromJobs(photo, [
        job({ id: "j1", type: "render_spec", status: "running" }),
      ])
    ).toBe("processing");
  });

  it("returns completed for R2 catalog thumb without jobs", () => {
    expect(
      photoStatusFromJobs(
        {
          id: "photo-1",
          thumbnailLink:
            "http://localhost:8787/v1/renders/file/catalog%2Fphoto-1%2Fthumb.webp",
        },
        []
      )
    ).toBe("completed");
  });

  it("returns error when the latest render job failed", () => {
    expect(
      photoStatusFromJobs(photo, [
        job({
          id: "j1",
          type: "render_spec",
          status: "error",
          createdAt: "2026-01-02T12:00:00.000Z",
        }),
      ])
    ).toBe("error");
  });

  it("returns pending when there is no thumbnail and no jobs", () => {
    expect(photoStatusFromJobs(photo, [])).toBe("pending");
  });

  it("returns pending when only a Drive thumbnail exists", () => {
    expect(
      photoStatusFromJobs(
        { id: "photo-1", thumbnailLink: "https://lh3.googleusercontent.com/x" },
        []
      )
    ).toBe("pending");
  });

  it("stays completed when generated despite older render error", () => {
    expect(
      photoStatusFromJobs(
        {
          id: "photo-1",
          thumbnailLink:
            "http://localhost:8787/v1/renders/file/catalog%2Fphoto-1%2Fthumb.webp",
        },
        [
          job({
            id: "j1",
            type: "render_spec",
            status: "error",
            createdAt: "2026-01-02T12:00:00.000Z",
          }),
        ]
      )
    ).toBe("completed");
  });
});
