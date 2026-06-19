export type PhotoStatus = "pending" | "processing" | "completed" | "error";

export interface PhotoRecord {
  id: string;
  filename: string;
  thumbnailLink: string | null;
  driveCreatedAt: string | null;
  syncedAt: string;
  tags: string[];
  collections: string[];
  sortOrder: number | null;
  archived: boolean;
}

export interface JobSummary {
  id: string;
  type: string;
  photoId: string | null;
  filename: string | null;
  label: string;
  status: "queued" | "running" | "ok" | "skipped" | "error";
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface GridPhoto {
  id: string;
  filename: string;
  thumbnail?: string;
  status: PhotoStatus;
  tags?: string[];
  archived?: boolean;
}

export interface DetailPhoto extends GridPhoto {
  largeUrl?: string;
  collections?: string[];
  sortOrder?: string;
  generatedImages?: GeneratedImageLink[];
}

export interface GeneratedImageLink {
  name: string;
  url: string;
  size?: string;
}

export type ArchivedFilter = "all" | "active" | "archived";
