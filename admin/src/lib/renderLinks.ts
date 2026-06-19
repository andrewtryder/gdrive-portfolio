import { DEVOTIONAL_SPECS, PROFILE_VERSION } from "./constants";
import type { GeneratedImageLink } from "./types";

function buildR2Key(
  profileId: string,
  photoId: string,
  fileName: string,
  destPrefix?: string
): string {
  if (destPrefix) {
    return `${destPrefix}/${fileName}`;
  }
  return `renders/${profileId}/${photoId}/${PROFILE_VERSION}/${fileName}`;
}

function buildCatalogThumbKey(photoId: string): string {
  return `catalog/${photoId}/thumb.webp`;
}

export function renderFileUrl(r2Key: string): string {
  return `${window.location.origin}/v1/renders/file/${encodeURIComponent(r2Key)}`;
}

export function getRenderLinksForPhoto(photoId: string): GeneratedImageLink[] {
  const destPrefix = `admin/generated/${photoId.slice(0, 8)}`;
  const items = [
    {
      name: "Catalog thumb (grid)",
      key: buildCatalogThumbKey(photoId),
    },
    ...DEVOTIONAL_SPECS.map((spec) => ({
      name: spec.label,
      key: buildR2Key("devotional", photoId, spec.name, destPrefix),
    })),
  ];

  return items.map((item) => ({
    name: item.name,
    url: renderFileUrl(item.key),
  }));
}

export function verifyImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    const sep = url.includes("?") ? "&" : "?";
    img.src = `${url}${sep}t=${Date.now()}`;
  });
}

export function placeholderThumb(filename: string): string {
  const label = encodeURIComponent((filename || "?").slice(0, 8));
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#1a1a24"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#888">${label}</text></svg>`
  )}`;
}
