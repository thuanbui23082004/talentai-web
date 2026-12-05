import { expect, test } from "@playwright/test";

test.setTimeout(60_000);

test.beforeEach(async ({ page }) => {
    // The public section is tested as a guest without depending on the auth gateway.
    await page.route("**/api/bff/me", route => route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Guest" } } }));
});

test("AI introduction follows industries and keeps matching behind the existing candidate entry", async ({ page, request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain("Đối sánh CV thông minh");
    expect(html).toContain("Kỹ năng cần bổ sung");
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const section = page.locator("#ai-matching");
    await expect(section).toHaveCount(1);
    expect(await section.evaluate(element => Boolean(document.querySelector("#industries")!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await section.scrollIntoViewIfNeeded();
    await expect(section.locator("[data-orbit-card]")).toHaveCount(6);
    await expect(section.getByText("Gợi ý từ AI", { exact: true })).toHaveCount(0);
    await expect(section.getByText("Đối sánh CV với công việc để hiểu điểm phù hợp", { exact: false })).toHaveCount(0);
    await expect(section).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(section.getByRole("heading")).toHaveCSS("font-family", /inter/i);
    await expect(section.getByRole("heading", { name: "Đối sánh CV thông minh cùng TalentAI" })).toBeVisible();
    await expect(section.getByRole("img", { name: "TalentAI" })).toBeVisible();
    await expect(section.getByRole("link", { name: "Thử đối sánh CV–JD" })).toHaveAttribute("href", "/candidate/matching");
    const asset = await request.get("/images/home/ai-cv-mascot.webp");
    expect(asset.ok()).toBe(true);
    expect((await asset.body()).byteLength).toBeLessThan(100_000);
});

test("orbit changes depth, pauses on hover and stops outside the viewport", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const section = page.locator("#ai-matching");
    await expect(section).toHaveCount(1);
    const scene = section.locator("[data-running]");
    await expect(scene).toHaveAttribute("data-running", "false");
    await section.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute("data-running", "true");
    const depths = await section.locator("[data-orbit-card]").evaluateAll(cards => cards.map(card => {
        const style = getComputedStyle(card);
        return { opacity: Number(style.opacity), blur: parseFloat(style.filter.replace("blur(", "")) };
    }));
    expect(Math.min(...depths.map(value => value.opacity))).toBeLessThan(0.45);
    expect(Math.max(...depths.map(value => value.opacity))).toBeGreaterThan(0.9);
    expect(Math.max(...depths.map(value => value.blur))).toBeGreaterThan(1);
    await expect(section.getByRole("button", { name: "Tạm dừng chuyển động" })).toHaveCount(0);
    await section.locator("[data-orbit-card]").first().hover({ force: true });
    await expect(scene).toHaveAttribute("data-running", "false");
    const transforms = await section.locator("[data-orbit-card]").evaluateAll(async cards => {
        const before = cards.map(card => getComputedStyle(card).transform);
        await new Promise(resolve => setTimeout(resolve, 200));
        return { before, after: cards.map(card => getComputedStyle(card).transform) };
    });
    expect(transforms.before).toEqual(transforms.after);
    await section.getByRole("heading").hover();
    await expect(scene).toHaveAttribute("data-running", "true");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(scene).toHaveAttribute("data-running", "false");
});

test("orbit and copy fit mobile through desktop throughout a full rotation", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const section = page.locator("#ai-matching");
    await expect(section).toHaveCount(1);
    for (const width of [375, 768, 1280, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await section.scrollIntoViewIfNeeded();
        await expect(section.locator("[data-orbit-ready]")).toHaveAttribute("data-orbit-ready", "true");
        await expect(section.locator("[data-orbit-card]").first()).toHaveCSS("position", "absolute");
        await expect(section.locator("[data-orbit-card]").first()).toHaveCSS("border-radius", "50%");
        await expect(section.locator(".home-ai-mascot-image")).toBeVisible();
        await expect.poll(() => section.locator("img").evaluateAll(images => images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
        const bounds = await section.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const cards = Array.from(element.querySelectorAll<HTMLElement>("[data-orbit-card]"));
            const issues: string[] = [];
            for (const time of [0, 10_000, 20_000, 30_000, 40_000, 50_000]) {
                for (const card of cards) {
                    const animation = card.getAnimations()[0];
                    animation.pause();
                    animation.currentTime = time;
                    const box = card.getBoundingClientRect();
                    if (box.left < rect.left - 1 || box.right > rect.right + 1 || box.top < rect.top - 1 || box.bottom > rect.bottom + 1) issues.push(card.innerText);
                    if (card.scrollHeight > card.clientHeight + 1) issues.push(`text overflow: ${card.innerText}`);
                }
            }
            for (const card of cards) card.getAnimations()[0].currentTime = 0;
            return issues;
        });
        expect(bounds, `orbit bounds at ${width}px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await section.screenshot({ path: info.outputPath(`ai-matching-${width}.png`) });
    }
    expect(errors).toEqual([]);
});

test("reduced motion keeps all six insights sharp and static, including after preference changes", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const section = page.locator("#ai-matching");
    await expect(section).toHaveCount(1);
    await section.scrollIntoViewIfNeeded();
    await expect(section.locator("[data-running]")).toHaveAttribute("data-running", "false");
    await expect(section.getByRole("button", { name: "Tạm dừng chuyển động" })).toBeHidden();
    const staticCards = () => section.locator("[data-orbit-card]").evaluateAll(cards => cards.every(card => {
        const style = getComputedStyle(card);
        return card.getAnimations().length === 0 && style.filter === "none" && style.opacity === "1";
    }));
    await expect.poll(staticCards).toBe(true);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(section.locator("[data-running]")).toHaveAttribute("data-running", "true");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(staticCards).toBe(true);
});
