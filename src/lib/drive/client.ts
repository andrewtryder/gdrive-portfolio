import type { GoogleServiceAccountKey } from "./auth";
import { getGoogleAccessToken } from "./auth";

const DRIVE_API = "https://www.googleapis.com/drive/v3";

/** Required for Shared drives (Team drives) — list/get/download often work without this; PATCH does not. */
function sharedDriveQuery(extra?: Record<string, string>): string {
  const params = new URLSearchParams({ supportsAllDrives: "true" });
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      params.set(key, value);
    }
  }
  return params.toString();
}

export function formatDriveApiError(
  status: number,
  body: string,
  clientEmail?: string
): string {
  if (status === 403) {
    const account = clientEmail ? ` (${clientEmail})` : "";
    return (
      `Google Drive denied write access. Share the photo folder with the service account${account} as Editor (not Viewer). ` +
      `If the folder lives in a Shared drive, give that account at least Content manager. ` +
      `Raw: ${body}`
    );
  }
  return `Drive API failed (${status}): ${body}`;
}

export interface DriveFile {
  id: string;
  name: string;
  createdTime?: string;
  thumbnailLink?: string;
  appProperties?: Record<string, string>;
}

export interface DriveListResult {
  files: DriveFile[];
}

async function driveFetch(
  creds: GoogleServiceAccountKey,
  path: string,
  init?: RequestInit
): Promise<Response> {
  const token = await getGoogleAccessToken(creds);
  const url = path.startsWith("http") ? path : `${DRIVE_API}${path}`;

  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
}

export async function listDriveJpegs(
  creds: GoogleServiceAccountKey,
  folderId: string
): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and mimeType = 'image/jpeg' and trashed = false`,
      fields:
        "nextPageToken,files(id,name,createdTime,thumbnailLink,appProperties)",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const response = await driveFetch(creds, `/files?${params.toString()}`);
    if (!response.ok) {
      throw new Error(
        formatDriveApiError(
          response.status,
          await response.text(),
          creds.client_email
        )
      );
    }

    const data = (await response.json()) as DriveListResult & {
      nextPageToken?: string;
    };
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files.filter((f) => f.id && f.name);
}

export async function getDriveFile(
  creds: GoogleServiceAccountKey,
  fileId: string
): Promise<DriveFile> {
  const params = new URLSearchParams({
    fields: "id,name,createdTime,thumbnailLink,appProperties",
    supportsAllDrives: "true",
  });
  const response = await driveFetch(
    creds,
    `/files/${fileId}?${params.toString()}`
  );
  if (!response.ok) {
    throw new Error(
      formatDriveApiError(
        response.status,
        await response.text(),
        creds.client_email
      )
    );
  }
  return (await response.json()) as DriveFile;
}

export async function downloadDriveFile(
  creds: GoogleServiceAccountKey,
  fileId: string
): Promise<ArrayBuffer> {
  const response = await driveFetch(
    creds,
    `/files/${fileId}?${sharedDriveQuery({ alt: "media" })}`
  );
  if (!response.ok) {
    throw new Error(
      formatDriveApiError(
        response.status,
        await response.text(),
        creds.client_email
      )
    );
  }
  return response.arrayBuffer();
}

export async function updateDriveAppProperties(
  creds: GoogleServiceAccountKey,
  fileId: string,
  appProperties: Record<string, string>
): Promise<DriveFile> {
  const response = await driveFetch(
    creds,
    `/files/${fileId}?${sharedDriveQuery()}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appProperties }),
    }
  );

  if (!response.ok) {
    throw new Error(
      formatDriveApiError(
        response.status,
        await response.text(),
        creds.client_email
      )
    );
  }

  return (await response.json()) as DriveFile;
}

export function parseAppProperties(appProperties?: Record<string, string>): {
  tags: string[];
  collections: string[];
  sortOrder: number | null;
  archived: boolean;
} {
  const tags =
    appProperties?.tags
      ?.split(",")
      .map((t) => t.trim())
      .filter(Boolean) ?? [];
  const collections =
    appProperties?.collections
      ?.split(",")
      .map((c) => c.trim())
      .filter(Boolean) ?? [];
  const sortOrderRaw = appProperties?.sortOrder;
  const sortOrder =
    sortOrderRaw !== undefined && sortOrderRaw !== ""
      ? Number.parseInt(sortOrderRaw, 10)
      : null;
  const archived = appProperties?.archived === "true";

  return {
    tags,
    collections,
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : null,
    archived,
  };
}

export function serializeAppProperties(input: {
  tags?: string[];
  collections?: string[];
  sortOrder?: number | null;
  archived?: boolean;
}): Record<string, string> {
  const props: Record<string, string> = {};
  if (input.tags) {
    props.tags = input.tags.join(",");
  }
  if (input.collections) {
    props.collections = input.collections.join(",");
  }
  if (input.sortOrder !== undefined && input.sortOrder !== null) {
    props.sortOrder = String(input.sortOrder);
  }
  if (input.archived !== undefined) {
    props.archived = input.archived ? "true" : "false";
  }
  return props;
}
