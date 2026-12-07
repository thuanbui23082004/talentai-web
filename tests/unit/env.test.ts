import { afterEach, describe, expect, it, vi } from "vitest";
import { envSchema, getGatewayApiUrl, getServerEnv } from "@/lib/env";

describe("server configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts in mock mode without a backend", () => {
    expect(envSchema.parse({})).toEqual({
      DATA_MODE: "mock",
      CV_EDITOR_DATA_MODE: "mock",
    });
    expect(getGatewayApiUrl()).toBe("http://localhost:3000/api/v1");
    expect(getGatewayApiUrl("https://gateway.example/api/v1")).toBe(
      "https://gateway.example/api/v1",
    );
  });
  it("requires an explicit HTTP backend for real mode", () => {
    for (const value of [
      undefined,
      "",
      "ftp://example.com",
      "https://user:secret@example.com",
      "https://example.com/?token=secret",
    ]) {
      expect(
        envSchema.safeParse({ DATA_MODE: "real", BACKEND_API_URL: value })
          .success,
      ).toBe(false);
    }
    expect(
      envSchema.safeParse({
        DATA_MODE: "real",
        BACKEND_API_URL: "http://localhost:3000/api/v1",
      }).success,
    ).toBe(true);
  });
  it("uses persistent CV editor storage in production even when mock is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CV_EDITOR_DATA_MODE", "mock");
    vi.stubEnv("BACKEND_API_URL", "https://gateway.example/api/v1");

    expect(getServerEnv().CV_EDITOR_DATA_MODE).toBe("real");
  });
  it("rejects misspelled modes instead of silently choosing a source", () => {
    expect(envSchema.safeParse({ DATA_MODE: "mocks" }).success).toBe(false);
    expect(envSchema.safeParse({ COMPANY_DATA_MODE: "mocks" }).success).toBe(
      false,
    );
    expect(
      envSchema.safeParse({ APPLICATION_DATA_MODE: "mocks" }).success,
    ).toBe(false);
    expect(envSchema.safeParse({ PROFILE_DATA_MODE: "mocks" }).success).toBe(
      false,
    );
    expect(
      envSchema.safeParse({
        PROFILE_DATA_MODE: "real",
        BACKEND_API_URL: "https://user:secret@example.com",
      }).success,
    ).toBe(false);
  });
});
