import type { PhotoMetadataPatch } from "../../types";

export function renderSpecIdempotencyKey(
  photoId: string,
  profileId: string,
  specName: string,
  destPrefix?: string
): string {
  return `render:${photoId}:${profileId}:${specName}:${destPrefix ?? "default"}`;
}

export function catalogThumbIdempotencyKey(photoId: string): string {
  return `catalog_thumb:${photoId}`;
}

export async function metadataPatchIdempotencyKey(
  photoId: string,
  patch: PhotoMetadataPatch
): Promise<string> {
  const normalized = JSON.stringify(patch, Object.keys(patch).sort());
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalized)
  );
  const hash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
  return `metadata:${photoId}:${hash}`;
}

export function syncCatalogIdempotencyKey(folderId: string): string {
  return `sync_catalog:${folderId}`;
}
