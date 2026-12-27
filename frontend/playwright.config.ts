import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  grepInvert: process.env.VISUAL === "1" ? undefined : /@visual/,
  reporter: "list",
  expect: {
    timeout: 12_000,
    toHaveScreenshot: { animations: "disabled", caret: "hide" },
  },
  use: {
    baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3000",
    browserName: "chromium",
    channel:
      process.env.PLAYWRIGHT_CHANNEL ??
      (process.platform === "darwin" && !process.env.CI ? "chrome" : undefined),
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
