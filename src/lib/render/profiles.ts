export const PROFILE_VERSION = "1";

export const CATALOG_THUMB_FILE = "thumb.webp";

export interface RenderSpec {
  name: string;
  contentType: string;
  width?: number;
  height?: number;
  fit?: "cover" | "inside";
  format: "webp" | "jpeg" | "png";
  quality: number;
  urlKey?: string;
}

export interface RenderProfile {
  id: string;
  version: string;
  specs: RenderSpec[];
}

/** Mirrors esotericvernacular lib/photos/index.ts devotional outputs + social/PNG. */
export const DEVOTIONAL_PROFILE: RenderProfile = {
  id: "devotional",
  version: PROFILE_VERSION,
  specs: [
    {
      name: "hero-2560.webp",
      contentType: "image/webp",
      width: 2560,
      format: "webp",
      quality: 75,
      urlKey: "hero2560",
    },
    {
      name: "hero-1600.webp",
      contentType: "image/webp",
      width: 1600,
      format: "webp",
      quality: 75,
      urlKey: "hero1600",
    },
    {
      name: "hero-1080.webp",
      contentType: "image/webp",
      width: 1080,
      format: "webp",
      quality: 75,
      urlKey: "hero1080",
    },
    {
      name: "thumb.webp",
      contentType: "image/webp",
      width: 400,
      format: "webp",
      quality: 75,
      urlKey: "thumb",
    },
    {
      name: "og.jpg",
      contentType: "image/jpeg",
      width: 1200,
      height: 630,
      fit: "cover",
      format: "jpeg",
      quality: 85,
      urlKey: "og",
    },
    {
      name: "preview.png",
      contentType: "image/png",
      width: 1200,
      format: "png",
      quality: 0,
      urlKey: "previewPng",
    },
    {
      name: "social-twitter.jpg",
      contentType: "image/jpeg",
      width: 1200,
      height: 675,
      fit: "cover",
      format: "jpeg",
      quality: 85,
      urlKey: "socialTwitter",
    },
    {
      name: "social-instagram.jpg",
      contentType: "image/jpeg",
      width: 1080,
      height: 1080,
      fit: "cover",
      format: "jpeg",
      quality: 85,
      urlKey: "socialInstagram",
    },
  ],
};

export const PRINT_WEB_PROFILE: RenderProfile = {
  id: "print-web",
  version: PROFILE_VERSION,
  specs: [
    {
      name: "preview-1200.webp",
      contentType: "image/webp",
      width: 1200,
      format: "webp",
      quality: 80,
      urlKey: "preview",
    },
  ],
};

export const PRINT_LARGE_PROFILE: RenderProfile = {
  id: "print-large",
  version: PROFILE_VERSION,
  specs: [
    {
      name: "print-4000.jpg",
      contentType: "image/jpeg",
      width: 4000,
      format: "jpeg",
      quality: 90,
      urlKey: "print",
    },
  ],
};

const PROFILES: Record<string, RenderProfile> = {
  devotional: DEVOTIONAL_PROFILE,
  "print-web": PRINT_WEB_PROFILE,
  "print-large": PRINT_LARGE_PROFILE,
};

export function getRenderProfile(profileId: string): RenderProfile | null {
  return PROFILES[profileId] ?? null;
}

export function buildR2Key(
  profile: RenderProfile,
  photoId: string,
  fileName: string,
  destPrefix?: string
): string {
  const base = destPrefix
    ? `${destPrefix}/${fileName}`
    : `renders/${profile.id}/${photoId}/${profile.version}/${fileName}`;
  return base.replace(/^\/+/, "");
}

/** Stable admin-grid thumbnail path (independent of render destPrefix). */
export function buildCatalogThumbKey(photoId: string): string {
  return `catalog/${photoId}/${CATALOG_THUMB_FILE}`;
}

export function isCatalogThumbnailUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const decoded = decodeURIComponent(url);
  return decoded.includes("catalog/") && decoded.includes(CATALOG_THUMB_FILE);
}

export function getThumbRenderSpec(
  profile: RenderProfile
): RenderSpec | undefined {
  return profile.specs.find((spec) => spec.name === CATALOG_THUMB_FILE);
}
