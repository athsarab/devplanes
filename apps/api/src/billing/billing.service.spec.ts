import { ConfigService } from "@nestjs/config";
import { BillingProviderPort } from "./billing.provider";
import { BillingService } from "./billing.service";
import { PrismaService } from "../prisma/prisma.service";

describe("BillingService premium trial entitlements", () => {
  function createService(trialEndsAt: string) {
    const prisma = {
      subscription: {
        upsert: jest.fn().mockResolvedValue({
          plan: "FREE",
          status: "ACTIVE",
        }),
      },
      entitlementOverride: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const config = {
      get: jest.fn().mockReturnValue(trialEndsAt),
    };
    return new BillingService(
      prisma as unknown as PrismaService,
      config as unknown as ConfigService,
      {} as BillingProviderPort,
    );
  }

  it("grants unlimited premium entitlements until the configured deadline", async () => {
    const service = createService(new Date(Date.now() + 60_000).toISOString());

    await expect(service.getEffectiveEntitlements("workspace")).resolves.toMatchObject({
      plan: "TEAM",
      name: "Premium Trial",
      repositoryLimit: null,
      memberLimit: null,
      advancedAnalytics: true,
      repositoryHealth: true,
      weeklySummaries: true,
      historicalDays: null,
      sharedDashboards: true,
      teamAnalytics: true,
    });
  });

  it("returns the subscribed plan entitlements after the trial deadline", async () => {
    const service = createService("2000-01-01T00:00:00.000Z");

    await expect(service.getEffectiveEntitlements("workspace")).resolves.toMatchObject({
      plan: "FREE",
      name: "Free",
      repositoryLimit: 3,
      memberLimit: 1,
      advancedAnalytics: false,
      historicalDays: 30,
    });
  });
});
