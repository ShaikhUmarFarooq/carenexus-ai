import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

test.use({ trace: "off", screenshot: "off" });

async function inspect(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
}

const sizes = { desktop: [1440,900], tablet: [768,1024], mobile: [390,844] } as const;
for (const [size, [width, height]] of Object.entries(sizes)) {
  test.describe(size, () => {
    test.use({ viewport: { width, height } });
    for (const path of ["/", "/register", "/login", "/register/patient", "/register/doctor"]) {
      test(path + " @visual", async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("link", {name:"Log in", exact:true}).first()).toBeVisible();
        await page.locator("img").evaluateAll(async images => {
          await Promise.all(images.map(image => { if (!(image instanceof HTMLImageElement)) return; image.loading="eager"; return image.decode(); }));
        });
        await inspect(page);
        await expect(page).toHaveScreenshot((path.slice(1).replace("/", "-") || "home") + "-" + size + ".png", { fullPage:true });
      });
    }
    for (const role of ["patient", "doctor"]) {
      test(role + " real session" + (process.env.VISUAL === "1" ? " @visual" : ""), async ({ page, baseURL }) => {
        if (!baseURL || !["localhost","127.0.0.1"].includes(new URL(baseURL).hostname)) throw Error("Local tests only");
        const email = randomUUID().slice(0,12)+"@example.test";
        const password = randomUUID();
        await page.goto("/register");
        await page.getByRole("main").getByRole("link",{name: new RegExp(role,"i")}).click();
        const create = page.getByRole("button",{name:"Create account"});
        await create.click();
        await expect(page.getByLabel("Full name")).toBeFocused();
        await inspect(page);
        const fill = async () => {
          await page.getByLabel("Email address").fill(email);
          await page.getByLabel("Password",{exact:true}).fill(password);
        };
        await page.getByLabel("Full name").fill("Example Account");
        await fill();
        await create.click();
        await expect(page).toHaveURL(/\/account$/);
        await expect(page.getByText(email)).toBeVisible();
        await expect(page.getByText(role,{exact:true})).toBeVisible();
        if (role==="doctor") await expect(page.getByText("Verification pending")).toBeVisible();
        await inspect(page);
        if (process.env.VISUAL === "1") {
          await expect(page).toHaveScreenshot(role + "-" + size + ".png", {
            fullPage:true, mask:[page.getByText(email)], maskColor:"#e3f5f0",
          });
        }
        await page.reload();
        await expect(page.getByText(email)).toBeVisible();
        await page.goto("/");
        await page.getByRole("link",{name:"My account"}).first().click();
        const logout = page.getByRole("button",{name:"Log out"});
        await logout.click();
        await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
        await fill();
        await page.getByLabel("Password",{exact:true}).fill("incorrect-password");
        await page.getByRole("button",{name:"Log in"}).click();
        await expect(page.locator("form").getByRole("alert")).toContainText("incorrect");
        await fill();
        await page.getByRole("button",{name:"Log in"}).click();
        await expect(page.getByText(email)).toBeVisible();
        await logout.click();
        await expect(page.getByText(/signed out/)).toBeVisible();
        await page.goto("/account");
        await expect(page.getByText(/signed out/)).toBeVisible();
      });
    }
  });
}

test("service availability and keyboard focus", async ({page}) => {
  await page.goto("/");
  await expect(page.getByText("Checking session…")).toHaveCount(0);
  for (const name of ["Prescriptions","Health records"]) {
    const button = page.getByRole("button",{name});
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Private workspace");
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  }
});

test("auth relay rejects unapproved requests",async ({request}) => {
  expect((await request.post("/api/v1/auth/register/admin",{data:{}})).status()).toBe(404);
  expect((await request.post("/api/v1/auth/login",{data:{}})).status()).toBe(403);
  expect((await request.post("/api/v1/auth/login",{data:{}, headers:{"Sec-Fetch-Site":"cross-site"}})).status()).toBe(403);
});

test("narrow menu and network recovery", async ({page}) => {
  await page.setViewportSize({width:320,height:680});
  await page.goto("/");
  await expect(page.getByRole("link",{ name:"Log in" })).toBeVisible();
  await inspect(page);
  await page.getByRole("button",{name:"Menu"}).click();
  await page.getByRole("dialog").getByText("Get started").click();
  await page.getByRole("main").getByText("Patient").click();
  await inspect(page);
  await page.getByLabel("Full name").fill("Example");
  await page.getByLabel("Email address").fill("example@example.test");
  await page.getByLabel("Password",{exact:true}).fill(randomUUID());
  await page.route("**/api/v1/auth/csrf", route => route.abort());
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Example");
  await expect(page.getByRole("button",{name:"Create account"})).toBeEnabled();
});
