import type { JobSummary, PhotoRecord, PhotoStatus } from "./types";

const RENDER_JOB_TYPES = new Set(["catalog_thumb", "render_spec"]);
const STATUS_JOB_TYPES = new Set([
  "catalog_thumb",
  "render_spec",
  "metadata_patch",
]);

export function isCatalogThumbnailUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const decoded = decodeURIComponent(url);
  return decoded.includes("catalog/") && decoded.includes("thumb.webp");
}

function hasGeneratedOutput(
  photo: Pick<PhotoRecord, "thumbnailLink">,
  statusJobs: JobSummary[]
): boolean {
  if (isCatalogThumbnailUrl(photo.thumbnailLink)) {
    return true;
  }
  return statusJobs.some(
    (job) =>
      job.status === "ok" &&
      (job.type === "catalog_thumb" || job.type === "render_spec")
  );
}

export function photoStatusFromJobs(
  photo: Pick<PhotoRecord, "id" | "thumbnailLink">,
  jobs: JobSummary[]
): PhotoStatus {
  const photoJobs = jobs.filter((job) => job.photoId === photo.id);

  const activeRenderJob = photoJobs.some(
    (job) =>
      RENDER_JOB_TYPES.has(job.type) &&
      (job.status === "queued" || job.status === "running")
  );
  if (activeRenderJob) {
    return "processing";
  }

  const statusJobs = photoJobs.filter((job) =>
    STATUS_JOB_TYPES.has(job.type)
  );

  if (hasGeneratedOutput(photo, statusJobs)) {
    return "completed";
  }

  const sorted = [...statusJobs].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const latestRenderJob = sorted.find((job) => RENDER_JOB_TYPES.has(job.type));
  if (latestRenderJob?.status === "error") {
    return "error";
  }

  if (sorted.length > 0 && sorted[0].status === "error") {
    return "error";
  }

  return "pending";
}
