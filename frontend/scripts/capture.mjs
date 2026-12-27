import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const output = process.env.CAPTURE_DIR ?? "test-results/preview";
const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)) {
  throw new Error("Capture the local development build only.");
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === "darwin" ? "chrome" : undefined),
});
try {
  for (const [device, width, height] of [["desktop", 1440, 900], ["tablet", 768, 1024], ["mobile", 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, baseURL, reducedMotion: "reduce" });
    page.on("pageerror", (error) => { throw error; });
    const [live, ready] = await Promise.all([
      page.waitForResponse("**/api/v1/health/live"),
      page.waitForResponse("**/api/v1/health/ready"),
      page.goto("/status"),
    ]);
    await page.locator('section[aria-busy="false"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".brand img").evaluate((element) => element.decode());
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".service > :last-child")].every((node) =>
        window.getComputedStyle(node).opacity === "1"),
    );
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
      text: document.querySelector(".services")?.innerText,
      mark: document.querySelector(".brand img")?.naturalWidth,
    }));
    console.log(device, live.status(), ready.status(), layout);
    if (!layout.mark) throw new Error("Missing brand mark");
    if (layout.width > width) throw new Error("Horizontal overflow");
    await page.screenshot({ path: join(output, device + ".png"), fullPage: true, animations: "disabled" });
    await page.close();
  }
} finally {
  await browser.close();
}
