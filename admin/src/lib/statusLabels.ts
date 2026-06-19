import type { PhotoStatus } from "./types";

export const statusLabel: Record<PhotoStatus, string> = {
  pending: "No thumbnail",
  processing: "Processing",
  completed: "Ready",
  error: "Failed",
};

export const statusIcon: Record<PhotoStatus, string> = {
  pending: "▧",
  processing: "◌",
  completed: "✓",
  error: "!",
};

export type LibraryFilter =
  | "all"
  | "ready"
  | "missing"
  | "processing"
  | "failed"
  | "untagged";

export function matchesLibraryFilter(
  status: PhotoStatus,
  tags: string[] | undefined,
  filter: LibraryFilter
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "ready":
      return status === "completed";
    case "missing":
      return status === "pending";
    case "processing":
      return status === "processing";
    case "failed":
      return status === "error";
    case "untagged":
      return !tags?.length;
    default:
      return true;
  }
}
