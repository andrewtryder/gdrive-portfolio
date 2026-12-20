import { updatePhotoThumbnail } from "../catalog/db";
import type { DevotionalRenderUrls, RenderResponse } from "../../types";
import { getDriveCredential } from "../drive/auth";
import { downloadDriveFile } from "../drive/client";
import {
  buildCatalogThumbKey,
  buildR2Key,
  getRenderProfile,
  getThumbRenderSpec,
  type RenderProfile,
  type RenderSpec,
} from "./profiles";
import { getImageDimensions, renderSpecFromJpeg } from "./photon";
import { expectedKeysForProfile, objectExists, publicUrlForKey } from "./r2";

export interface SingleSpecResult {
  status: "ok" | "skipped";
  key: string;
  url: string;
  width: number;
  height: number;
  contentType: string;
}

export function resolveRequestOrigin(env: Env, requestOrigin?: string): string {
  if (requestOrigin) {
    return requestOrigin.replace(/\/$/, "");
  }
  if (env.WORKER_PUBLIC_ORIGIN?.trim()) {
    return env.WORKER_PUBLIC_ORIGIN.trim().replace(/\/$/, "");
  }
  return "http://localhost:8787";
}

export async function renderSingleSpec(
  env: Env,
  photoId: string,
  profileId: string,
  specName: string,
  requestOrigin: string,
  destPrefix?: string
): Promise<SingleSpecResult> {
  const profile = getRenderProfile(profileId);
  if (!profile) {
    throw new Error(`Unknown render profile: ${profileId}`);
  }

  const spec = profile.specs.find((s) => s.name === specName);
  if (!spec) {
    throw new Error(`Unknown spec "${specName}" for profile ${profileId}`);
  }

  const key = buildR2Key(profile, photoId, spec.name, destPrefix);
  const base = env.R2_PUBLIC_BASE_URL ?? null;
  const url = publicUrlForKey(base, key, `${requestOrigin}/`);

  if (await objectExists(env.RENDERS, key)) {
    return {
      status: "skipped",
      key,
      url,
      width: spec.width ?? 0,
      height: spec.height ?? 0,
      contentType: spec.contentType,
    };
  }

  const creds = getDriveCredential({
    GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
  });
  const bytes = await downloadDriveFile(creds, photoId);
  if (!bytes.byteLength) {
    throw new Error(`Drive file ${photoId} is empty.`);
  }

  const rendered = renderSpecFromJpeg(new Uint8Array(bytes), spec);
  await env.RENDERS.put(key, rendered.bytes, {
    httpMetadata: {
      contentType: spec.contentType,
      cacheControl: "public, max-age=31536000",
    },
  });

  return {
    status: "ok",
    key,
    url,
    width: rendered.width,
    height: rendered.height,
    contentType: spec.contentType,
  };
}

export async function renderCatalogThumbnail(
  env: Env,
  photoId: string,
  profileId: string,
  requestOrigin: string
): Promise<SingleSpecResult> {
  const profile = getRenderProfile(profileId);
  if (!profile) {
    throw new Error(`Unknown render profile: ${profileId}`);
  }

  const thumbSpec = getThumbRenderSpec(profile);
  if (!thumbSpec) {
    throw new Error(`Profile ${profileId} has no thumb spec.`);
  }

  const key = buildCatalogThumbKey(photoId);
  const base = env.R2_PUBLIC_BASE_URL ?? null;
  const url = publicUrlForKey(base, key, `${requestOrigin}/`);

  if (await objectExists(env.RENDERS, key)) {
    await updatePhotoThumbnail(env.DB, photoId, url);
    return {
      status: "skipped",
      key,
      url,
      width: thumbSpec.width ?? 0,
      height: 0,
      contentType: thumbSpec.contentType,
    };
  }

  const creds = getDriveCredential({
    GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
  });
  const bytes = await downloadDriveFile(creds, photoId);
  if (!bytes.byteLength) {
    throw new Error(`Drive file ${photoId} is empty.`);
  }

  const rendered = renderSpecFromJpeg(new Uint8Array(bytes), thumbSpec);
  await env.RENDERS.put(key, rendered.bytes, {
    httpMetadata: {
      contentType: thumbSpec.contentType,
      cacheControl: "public, max-age=31536000",
    },
  });

  await updatePhotoThumbnail(env.DB, photoId, url);

  return {
    status: "ok",
    key,
    url,
    width: rendered.width,
    height: rendered.height,
    contentType: thumbSpec.contentType,
  };
}

export async function renderPhoto(
  env: Env,
  photoId: string,
  profileId: string,
  requestUrl: string,
  destPrefix?: string
): Promise<RenderResponse> {
  const profile = getRenderProfile(profileId);
  if (!profile) {
    throw new Error(`Unknown render profile: ${profileId}`);
  }

  const origin = resolveRequestOrigin(env, new URL(requestUrl).origin);
  const keys = expectedKeysForProfile(profile, photoId, destPrefix);
  const cacheStates = await Promise.all(
    keys.map((key) => objectExists(env.RENDERS, key))
  );

  const allProfileCached = cacheStates.every(Boolean);
  let dimensions: { width: number; height: number } | null = null;

  if (!allProfileCached) {
    const creds = getDriveCredential({
      GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
    });
    const bytes = await downloadDriveFile(creds, photoId);
    if (!bytes.byteLength) {
      throw new Error(`Drive file ${photoId} is empty.`);
    }

    const sourceBytes = new Uint8Array(bytes);
    dimensions = getImageDimensions(sourceBytes);

    for (const [index, spec] of profile.specs.entries()) {
      if (cacheStates[index]) {
        continue;
      }
      await putRenderedSpec(
        env,
        photoId,
        profile,
        spec,
        sourceBytes,
        destPrefix
      );
    }
  }

  const catalogThumb = await renderCatalogThumbnail(
    env,
    photoId,
    profileId,
    origin
  );

  return buildResponse(
    env,
    profile,
    photoId,
    requestUrl,
    destPrefix,
    allProfileCached,
    dimensions,
    catalogThumb.url
  );
}

async function putRenderedSpec(
  env: Env,
  photoId: string,
  profile: RenderProfile,
  spec: RenderSpec,
  sourceBytes: Uint8Array,
  destPrefix?: string
): Promise<void> {
  const key = buildR2Key(profile, photoId, spec.name, destPrefix);
  const rendered = renderSpecFromJpeg(sourceBytes, spec);
  await env.RENDERS.put(key, rendered.bytes, {
    httpMetadata: {
      contentType: spec.contentType,
      cacheControl: "public, max-age=31536000",
    },
  });
}

async function buildResponse(
  env: Env,
  profile: RenderProfile,
  photoId: string,
  requestUrl: string,
  destPrefix: string | undefined,
  cached: boolean,
  dimensions: { width: number; height: number } | null,
  catalogThumbUrl: string
): Promise<RenderResponse> {
  if (profile.id !== "devotional") {
    throw new Error(
      `Non-devotional response mapping is not implemented for ${profile.id}.`
    );
  }

  const base = env.R2_PUBLIC_BASE_URL ?? null;
  const urlFor = (fileName: string) =>
    publicUrlForKey(
      base,
      buildR2Key(profile, photoId, fileName, destPrefix),
      requestUrl
    );

  const urls: DevotionalRenderUrls = {
    hero2560: urlFor("hero-2560.webp"),
    hero1600: urlFor("hero-1600.webp"),
    hero1080: urlFor("hero-1080.webp"),
    thumb: urlFor("thumb.webp"),
    og: urlFor("og.jpg"),
    previewPng: urlFor("preview.png"),
    socialTwitter: urlFor("social-twitter.jpg"),
    socialInstagram: urlFor("social-instagram.jpg"),
    socialFacebook: urlFor("og.jpg"),
    catalogThumb: catalogThumbUrl,
  };

  return {
    profile: profile.id,
    photoId,
    urls,
    width: dimensions?.width ?? 0,
    height: dimensions?.height ?? 0,
    cached,
  };
}
