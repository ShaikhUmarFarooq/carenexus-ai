import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";

const out="../codex-evidence/screenshots/CN-008";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({baseURL:"http://127.0.0.1:3000",reducedMotion:"reduce"});
  const capture=async name=>{
    for(const [width,height] of [[1440,900],[768,1024],[390,844],[320,720]]){
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{globalThis.scrollTo(0,0);await document.fonts.ready;});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(width!==320) {
        const content=await page.evaluate(()=>document.documentElement.scrollHeight);
        await page.setViewportSize({width,height:Math.max(height,content)});
        await page.evaluate(()=>new Promise(resolve=>globalThis.requestAnimationFrame(()=>globalThis.requestAnimationFrame(resolve))));
        await page.screenshot({path:out+"/"+name+"-"+width+".png",fullPage:false,
        animations:"disabled",mask:[page.locator(".reference")],maskColor:"#d9ede7"});
      }
    }
    console.log(name);
  };
  await page.goto("/register/patient");
  await page.getByLabel("Full name").fill("River Example");
  await page.getByLabel("Email address").fill(randomUUID()+"@example.test");
  await page.getByLabel("Password",{exact:true}).fill(randomUUID());
  await page.getByRole("button",{name:"Create account"}).click();
  await page.getByText("Your account",{exact:true}).waitFor();
  await page.goto("/doctors");
  const result=page.locator("article").filter({hasText:"Mira Example"});
  await result.waitFor();
  await capture("directory");
  await result.getByText("View profile").click();
  await page.locator(".day-options button").first().click();
  await page.locator(".times button").first().click();
  await capture("profile");
  await page.getByText("Review appointment").click();
  await capture("review");
  await page.getByText("Confirm appointment",{exact:true}).click();
  await page.getByText("Appointment confirmed").waitFor();
  await capture("confirmed");
  await page.getByText("View appointments").click();
  await page.locator(".appointment-row").click();
  await capture("appointments");
  await page.getByText("Reschedule",{exact:true}).click();
  await page.locator(".times button").first().click();
  await page.getByText("Review appointment").click();
  await page.getByText("Confirm change").click();
  await page.getByText("Return to appointments").click();
  await page.locator(".appointment-row").click();
  await page.getByText("Cancel appointment",{exact:true}).click();
  await page.getByText("Confirm cancellation").click();
  await page.getByText(/Appointment updated/).waitFor();
  await page.getByText("History",{exact:true}).click();
  await expect(page.getByText("Cancelled",{exact:true})).toBeVisible();
  console.log("Reschedule and cancellation passed");
}finally{await browser.close();}
