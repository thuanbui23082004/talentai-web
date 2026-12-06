import { expect, test } from "@playwright/test";
import { startSubscriptionAuthServer } from "../support/subscription-auth-server";

let stopAuth: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  stopAuth = await startSubscriptionAuthServer({
    role: "CANDIDATE",
    displayName: "CV Templates Test",
  });
});
test.afterAll(async () => {
  await stopAuth?.();
});

test("template catalog has six choices, handles an API error and retries", async ({
  page,
}) => {
  await page.request.post("/api/bff/auth/register", {
    data: {
      email: "cv-catalog@example.test",
      password: "TalentAI123!",
      fullName: "CV Templates Test",
      role: "candidate",
      acceptedPrivacyPolicy: true,
    },
  });
  await page.route("**/api/bff/cv-templates", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "SERVICE_UNAVAILABLE", message: "Unavailable" } },
    }),
  );
  await page.goto("/candidate/cv");
  const catalog = page.locator("#cv-template-library");
  await expect(catalog).toContainText("Không tải được mẫu");
  await page.unroute("**/api/bff/cv-templates");
  await catalog.getByRole("button", { name: "Thử lại" }).click();
  await expect(catalog.getByRole("button", { name: /Dùng mẫu/ })).toHaveCount(
    6,
  );
  await expect(catalog.getByRole("article")).toHaveCount(6);
});
