export interface GoogleServiceAccountKey {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri?: string;
  token_uri?: string;
  auth_provider_x509_cert_url?: string;
  client_x509_cert_url?: string;
  universe_domain?: string;
}

const DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive"] as const;

export function getDriveCredential(
  envData: Record<string, string | undefined>
): GoogleServiceAccountKey {
  const driveKey = envData.GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY;
  const isPlaceholder =
    !driveKey ||
    driveKey.includes('{"type":"service_account","project_id":"..."}') ||
    /project_id":"\.\.\."/.test(driveKey);

  const serviceAccountVar =
    (!isPlaceholder && driveKey) || envData.GCP_SERVICE_ACCOUNT_KEY;

  if (!serviceAccountVar) {
    throw new Error(
      "Google Drive service account key is missing from environment."
    );
  }

  try {
    const creds = JSON.parse(serviceAccountVar) as GoogleServiceAccountKey;
    if (!creds.client_email || !creds.private_key) {
      throw new Error(
        "Service account key is missing client_email or private_key."
      );
    }
    return creds;
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse Service Account Key JSON: ${errMsg}`);
  }
}

function base64UrlEncode(data: Uint8Array | string): string {
  const bytes =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const normalized = pem.replace(/\\n/g, "\n");
  const pemContents = normalized
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s/g, "");
  const binaryDer = Uint8Array.from(atob(pemContents), (c) => c.charCodeAt(0));

  return crypto.subtle.importKey(
    "pkcs8",
    binaryDer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function signJwt(
  creds: GoogleServiceAccountKey,
  scopes: readonly string[]
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: creds.client_email,
    scope: scopes.join(" "),
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedClaim = base64UrlEncode(JSON.stringify(claim));
  const unsigned = `${encodedHeader}.${encodedClaim}`;

  const key = await importPrivateKey(creds.private_key);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );

  return `${unsigned}.${base64UrlEncode(new Uint8Array(signature))}`;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getGoogleAccessToken(
  creds: GoogleServiceAccountKey,
  scopes: readonly string[] = DRIVE_SCOPES
): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.value;
  }

  const assertion = await signJwt(creds, scopes);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Failed to obtain Google access token: ${body}`);
  }

  const json = (await response.json()) as {
    access_token: string;
    expires_in: number;
  };

  cachedToken = {
    value: json.access_token,
    expiresAt: now + json.expires_in * 1000,
  };

  return json.access_token;
}

export function resetAccessTokenCacheForTests(): void {
  cachedToken = null;
}

export const GOOGLE_DRIVE_SCOPES = DRIVE_SCOPES;
