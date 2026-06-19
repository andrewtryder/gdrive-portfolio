import { describe, it, expect } from "vitest";
import { Hono } from "hono";
import {
  isAuthDisabled,
  isAuthorized,
  isLocalDevRequest,
  isAuthBypassed,
} from "./auth";

const env = {
  API_SECRET: "api-secret-value",
  ADMIN_API_SECRET: "admin-secret-value",
} as Env;

describe("isAuthDisabled", () => {
  it("is true for common truthy flags", () => {
    expect(isAuthDisabled({ DISABLE_AUTH: "true" } as Env)).toBe(true);
    expect(isAuthDisabled({ DISABLE_AUTH: "1" } as Env)).toBe(true);
    expect(isAuthDisabled({ DISABLE_AUTH: "yes" } as Env)).toBe(true);
  });

  it("is false when unset or false", () => {
    expect(isAuthDisabled({} as Env)).toBe(false);
    expect(isAuthDisabled({ DISABLE_AUTH: "false" } as Env)).toBe(false);
  });
});

describe("isLocalDevRequest", () => {
  async function ctx(url: string) {
    const app = new Hono<{ Bindings: Env }>();
    let captured: ReturnType<typeof isLocalDevRequest> | undefined;
    app.get("/test", (c) => {
      captured = isLocalDevRequest(c);
      return c.text("ok");
    });
    await app.request(new Request(url));
    return captured;
  }

  it("is true for localhost URLs", async () => {
    expect(await ctx("http://localhost:8787/test")).toBe(true);
    expect(await ctx("http://127.0.0.1:8787/test")).toBe(true);
  });

  it("is false for deployed hostnames", async () => {
    expect(
      await ctx("https://gdrive-portfolio-api.example.workers.dev/test")
    ).toBe(false);
  });
});

describe("isAuthBypassed", () => {
  async function ctx(url: string, bindings: Env) {
    const app = new Hono<{ Bindings: Env }>();
    let captured: ReturnType<typeof isAuthBypassed> | undefined;
    app.get("/test", (c) => {
      captured = isAuthBypassed(c);
      return c.text("ok");
    });
    await app.request(new Request(url), {}, bindings);
    return captured;
  }

  it("bypasses on localhost without DISABLE_AUTH", async () => {
    expect(await ctx("http://localhost:8787/test", {} as Env)).toBe(true);
  });

  it("bypasses when DISABLE_AUTH is set", async () => {
    expect(
      await ctx("https://example.workers.dev/test", {
        DISABLE_AUTH: "true",
      } as Env)
    ).toBe(true);
  });

  it("requires auth on production host without DISABLE_AUTH", async () => {
    expect(await ctx("https://example.workers.dev/test", {} as Env)).toBe(
      false
    );
  });
});

describe("isAuthorized", () => {
  it("accepts API secret for api mode", () => {
    expect(isAuthorized("api-secret-value", env, "api")).toBe(true);
    expect(isAuthorized("admin-secret-value", env, "api")).toBe(false);
  });

  it("accepts admin secret for admin mode", () => {
    expect(isAuthorized("admin-secret-value", env, "admin")).toBe(true);
    expect(isAuthorized("api-secret-value", env, "admin")).toBe(false);
  });

  it("accepts either secret for apiOrAdmin mode", () => {
    expect(isAuthorized("api-secret-value", env, "apiOrAdmin")).toBe(true);
    expect(isAuthorized("admin-secret-value", env, "apiOrAdmin")).toBe(true);
    expect(isAuthorized("wrong", env, "apiOrAdmin")).toBe(false);
  });
});
