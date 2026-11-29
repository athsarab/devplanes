import { ConfigService } from "@nestjs/config";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { User } from "@supabase/supabase-js";
import { PrismaService } from "../prisma/prisma.service";
import { SupabaseAuthService } from "./supabase-auth.service";

describe("SupabaseAuthService multi-factor assurance", () => {
  function createService(currentLevel: string | null, assuranceError?: Error) {
    const user = { id: "supabase-user" } as User;
    const client = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user }, error: null }),
        mfa: {
          getAuthenticatorAssuranceLevel: jest.fn().mockResolvedValue({
            data: { currentLevel },
            error: assuranceError ?? null,
          }),
        },
      },
    };
    const service = new SupabaseAuthService(
      {} as PrismaService,
      { get: jest.fn() } as unknown as ConfigService,
    );
    Object.defineProperty(service, "client", { value: client });
    return { service, user };
  }

  it("rejects sessions without aal2", async () => {
    const { service } = createService("aal1");

    await expect(service.verifyAccessToken("access-token")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects when the assurance level cannot be verified", async () => {
    const { service } = createService(null, new Error("provider unavailable"));

    await expect(service.verifyAccessToken("access-token")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("accepts verified aal2 sessions", async () => {
    const { service, user } = createService("aal2");

    await expect(service.verifyAccessToken("access-token")).resolves.toBe(user);
  });
});
