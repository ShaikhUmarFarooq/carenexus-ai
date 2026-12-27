import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const livePath = "/api/v1/health/live";
const readyPath = "/api/v1/health/ready";
const checks = "**/api/v1/health/*";
const status = (page: Page) => page.getByRole("region", { name: "System status" });
const refresh = (page: Page) => page.getByRole("button", { name: "Refresh status" });

async function expectConnected(page: Page) {
  await expect(status(page).getByText("Connected", { exact: true })).toBeVisible();
  await expect(status(page).getByText("Ready", { exact: true })).toBeVisible();
  await expect(status(page)).toHaveAttribute("aria-busy", "false");
}

async function checkConnections(page: Page, action: () => Promise<unknown>) {
  const [live, ready] = await Promise.all([
    page.waitForResponse(`**${livePath}`),
    page.waitForResponse(`**${readyPath}`),
    action(),
  ]);
  expect(live.request().method()).toBe("GET");
  expect(ready.request().method()).toBe("GET");
  expect(live.status()).toBe(200);
  expect(ready.status()).toBe(200);
  expect(await live.json()).toEqual({ status: "live" });
  expect(await ready.json()).toEqual({ status: "ready" });
  await expectConnected(page);
}

async function openFoundation(page: Page) {
  await checkConnections(page, () => page.goto("/status"));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.locator(".brand img").evaluate((element: HTMLImageElement) => element.decode());
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".service > :last-child")].every((node) =>
      window.getComputedStyle(node).opacity === "1"),
  );
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.map(({ id, nodes }) => ({
    rule: id,
    elements: nodes.map((node) => node.target),
  }))).toEqual([]);
}

const screens = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

for (const [size, viewport] of Object.entries(screens)) {
  test.describe(size, () => {
    test.use({ viewport });

    test("renders live health results without horizontal overflow", async ({ page }) => {
      await openFoundation(page);
      await expect(page.getByRole("heading", {
        level: 1,
        name: /^Better care\.\s*Beyond the consultation\.$/i,
      })).toBeVisible();
      for (const label of ["Backend API", "Database"]) {
        await expect(status(page).getByText(label, { exact: true })).toBeVisible();
      }
      await expect(refresh(page)).toBeEnabled();
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(viewport.width);
      await checkAccessibility(page);
    });

    test("matches the reviewed foundation @visual", async ({ page }) => {
      await openFoundation(page);
      await expect(page).toHaveScreenshot(`foundation-${size}.png`, {
        fullPage: true,
        mask: [page.locator("[data-checked-at]")],
        maskColor: "#F5F8F6",
      });
    });
  });
}

test("keyboard users can inspect the build, dismiss it and refresh both checks", async ({ page }) => {
  await openFoundation(page);
  const about = page.getByRole("button", { name: "About this build" });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to system status" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "CareNexus AI" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(about).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "About this build" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("link", { name: /Backend API/ })).toBeFocused();
  await checkAccessibility(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(about).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(refresh(page)).toBeFocused();
  await checkConnections(page, () => page.keyboard.press("Space"));
});

test("pending checks show loading before real responses arrive", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(checks, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await Promise.all([page.waitForRequest(checks), page.goto("/status")]);
    await expect(status(page)).toHaveAttribute("aria-busy", "true");
    await expect(status(page)).toContainText("Checking");
    await expect(status(page).getByText("Ready", { exact: true })).toHaveCount(0);
  } finally {
    release();
  }
  await expectConnected(page);
});

// Only failure cases are injected. Recovery and all healthy results use the running stack.
test("a simulated readiness 503 leaves the live API connected", async ({ page }) => {
  await page.route(`**${readyPath}`, (route) =>
    route.fulfill({ status: 503, json: { status: "unavailable" } }),
  );
  await page.goto("/status");
  await expect(status(page).getByText("Connected", { exact: true })).toBeVisible();
  await expect(status(page).getByText("Unavailable", { exact: true })).toBeVisible();
});

test("a blocked API leaves database state unknown until a real refresh", async ({ page }) => {
  await page.route(checks, (route) => route.abort("connectionrefused"));
  await page.goto("/status");
  await expect(status(page).getByText("Unreachable", { exact: true })).toBeVisible();
  await expect(status(page).getByText("Unknown", { exact: true })).toBeVisible();
  await page.unroute(checks);
  await checkConnections(page, () => refresh(page).click());
});
