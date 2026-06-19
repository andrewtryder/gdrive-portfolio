import { describe, it, expect, vi, afterEach } from "vitest";
import {
  getDriveCredential,
  resetAccessTokenCacheForTests,
  GOOGLE_DRIVE_SCOPES,
} from "./auth";

describe("getDriveCredential", () => {
  const validCreds = {
    type: "service_account",
    project_id: "test-project",
    private_key_id: "test-key-id",
    private_key: "test-private-key",
    client_email: "test@example.com",
    client_id: "test-client-id",
  };
  const validCredsJson = JSON.stringify(validCreds);

  it("returns credentials from GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY if present and valid", () => {
    const result = getDriveCredential({
      GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: validCredsJson,
    });
    expect(result).toEqual(validCreds);
  });

  it("returns credentials from GCP_SERVICE_ACCOUNT_KEY if drive key is missing", () => {
    const result = getDriveCredential({
      GCP_SERVICE_ACCOUNT_KEY: validCredsJson,
    });
    expect(result).toEqual(validCreds);
  });

  it("falls back when GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY is a placeholder", () => {
    const result = getDriveCredential({
      GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY:
        '{"type":"service_account","project_id":"..."}',
      GCP_SERVICE_ACCOUNT_KEY: validCredsJson,
    });
    expect(result).toEqual(validCreds);
  });

  it("throws when both keys are missing", () => {
    expect(() => getDriveCredential({})).toThrow(
      "Google Drive service account key is missing from environment."
    );
  });

  it("throws when JSON is invalid", () => {
    expect(() =>
      getDriveCredential({
        GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: "not valid json",
      })
    ).toThrow(/Failed to parse Service Account Key JSON/);
  });

  it("throws when client_email is missing", () => {
    const invalid = { ...validCreds };
    delete (invalid as { client_email?: string }).client_email;
    expect(() =>
      getDriveCredential({
        GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: JSON.stringify(invalid),
      })
    ).toThrow("Service account key is missing client_email or private_key.");
  });
});

describe("GOOGLE_DRIVE_SCOPES", () => {
  it("requests drive scope for metadata writes", () => {
    expect(GOOGLE_DRIVE_SCOPES).toContain(
      "https://www.googleapis.com/auth/drive"
    );
  });
});

describe("getDriveCredential edge cases", () => {
  afterEach(() => {
    resetAccessTokenCacheForTests();
  });

  it("throws with String(err) when JSON.parse throws a non-Error", () => {
    const originalParse = JSON.parse;
    JSON.parse = vi.fn().mockImplementation(() => {
      throw "Not an error instance";
    });

    expect(() =>
      getDriveCredential({
        GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY: '{"type": "service_account"}',
      })
    ).toThrow(
      "Failed to parse Service Account Key JSON: Not an error instance"
    );

    JSON.parse = originalParse;
  });
});
