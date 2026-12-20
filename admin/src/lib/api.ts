import { STORAGE_ADMIN } from "./constants";
import type { JobSummary, PhotoRecord } from "./types";

export function getAdminToken(): string {
  return localStorage.getItem(STORAGE_ADMIN) || "";
}

export function setAdminToken(token: string): void {
  localStorage.setItem(STORAGE_ADMIN, token);
}

export function clearAdminToken(): void {
  localStorage.removeItem(STORAGE_ADMIN);
}

async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string
): Promise<{ res: Response; json: T }> {
  const token = tokenOverride ?? getAdminToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let json: T;
  try {
    json = JSON.parse(text) as T;
  } catch {
    json = { raw: text } as T;
  }
  return { res, json };
}

export async function verifyAdmin(
  token?: string
): Promise<{ ok: boolean; authDisabled?: boolean }> {
  const { res, json } = await api<{ authDisabled?: boolean }>(
    "/v1/admin/verify",
    {},
    token
  );
  if (!res.ok) {
    return { ok: false };
  }
  return { ok: true, authDisabled: json.authDisabled };
}

export async function loadPhotos(params: {
  limit: number;
  offset: number;
  archived?: string;
  tag?: string;
}): Promise<{ photos: PhotoRecord[]; total: number }> {
  const search = new URLSearchParams({
    limit: String(params.limit),
    offset: String(params.offset),
  });
  if (params.archived && params.archived !== "all") {
    search.set("archived", params.archived === "archived" ? "true" : "false");
  }
  if (params.tag) {
    search.set("tag", params.tag);
  }

  const { res, json } = await api<{
    photos?: PhotoRecord[];
    total?: number;
    error?: string;
  }>(`/v1/photos?${search}`);
  if (!res.ok) {
    throw new Error(json.error || `${res.status} ${res.statusText}`);
  }
  return { photos: json.photos || [], total: json.total || 0 };
}

export async function loadJobs(
  limit = 50
): Promise<{ jobs: JobSummary[]; hasActive: boolean }> {
  const { res, json } = await api<{
    jobs?: JobSummary[];
    hasActive?: boolean;
  }>(`/v1/jobs?limit=${limit}`);
  if (!res.ok) {
    return { jobs: [], hasActive: false };
  }
  return { jobs: json.jobs || [], hasActive: json.hasActive ?? false };
}

export async function enqueueActions(actions: unknown[]): Promise<{
  jobs: JobSummary[];
  created: number;
  reused: number;
  requeued: number;
}> {
  const { res, json } = await api<{
    jobs?: JobSummary[];
    created?: number;
    reused?: number;
    requeued?: number;
    error?: string;
  }>("/v1/jobs/batch", {
    method: "POST",
    body: JSON.stringify({ actions }),
  });
  if (!res.ok) {
    throw new Error(json.error || `${res.status} ${res.statusText}`);
  }
  return {
    jobs: json.jobs || [],
    created: json.created ?? 0,
    reused: json.reused ?? 0,
    requeued: json.requeued ?? 0,
  };
}

export async function checkHealth(): Promise<string> {
  const { res, json } = await api("/health");
  return `/health → ${res.status}\n${JSON.stringify(json, null, 2)}`;
}

export function parseList(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function formatJobTime(iso: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
