import { getDriveCredential } from "../drive/auth";
import {
  getDriveFile,
  parseAppProperties,
  serializeAppProperties,
  updateDriveAppProperties,
} from "../drive/client";
import { getPhotoById, updatePhotoMetadata } from "./db";
import type { PhotoMetadataPatch } from "../../types";

export async function applyMetadataPatch(
  env: Env,
  photoId: string,
  patch: PhotoMetadataPatch
) {
  const existing = await getPhotoById(env.DB, photoId);
  if (!existing) {
    throw new Error(`Photo not found: ${photoId}`);
  }

  const creds = getDriveCredential({
    GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY,
  });

  const driveFile = await getDriveFile(creds, photoId);
  const current = parseAppProperties(driveFile.appProperties);

  const merged = {
    tags: patch.tags ?? current.tags,
    collections: patch.collections ?? current.collections,
    sortOrder:
      patch.sortOrder !== undefined ? patch.sortOrder : current.sortOrder,
    archived: patch.archived !== undefined ? patch.archived : current.archived,
  };

  await updateDriveAppProperties(
    creds,
    photoId,
    serializeAppProperties(merged)
  );

  const photo = await updatePhotoMetadata(env.DB, photoId, merged);
  return { photo, merged };
}
