import { buildR2Key, getRenderProfile, type RenderProfile } from "./profiles";

export async function objectExists(
  bucket: R2Bucket,
  key: string
): Promise<boolean> {
  const head = await bucket.head(key);
  return head !== null;
}

export function publicUrlForKey(
  baseUrl: string | null,
  key: string,
  requestUrl: string
): string {
  if (baseUrl) {
    return `${baseUrl.replace(/\/$/, "")}/${key}`;
  }
  const origin = new URL(requestUrl).origin;
  return `${origin}/v1/renders/file/${encodeURIComponent(key)}`;
}

export async function listCachedRenderKeys(
  bucket: R2Bucket,
  profile: RenderProfile,
  photoId: string,
  destPrefix?: string
): Promise<string[]> {
  const prefix = destPrefix
    ? `${destPrefix.replace(/^\/+/, "")}/`
    : `renders/${profile.id}/${photoId}/${profile.version}/`;

  const listing = await bucket.list({ prefix, limit: 100 });
  return (listing.objects ?? []).map((obj) => obj.key);
}

export function expectedKeysForProfile(
  profile: RenderProfile,
  photoId: string,
  destPrefix?: string
): string[] {
  return profile.specs.map((spec) =>
    buildR2Key(profile, photoId, spec.name, destPrefix)
  );
}

export function getProfileById(profileId: string) {
  return getRenderProfile(profileId);
}
