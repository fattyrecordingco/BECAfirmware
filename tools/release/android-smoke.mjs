// Run from apps/beca-phone against Chrome on the disposable Android emulator.
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright");
const version = require("./package.json").version;
const browser = await chromium.connectOverCDP("http://127.0.0.1:9222", { timeout: 30000 });
try {
  const context = browser.contexts()[0];
  const page = context.pages().find(p => p.url().startsWith("http://127.0.0.1:8170/")) || await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto("http://127.0.0.1:8170/");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const ua = await page.evaluate(() => navigator.userAgent);
  console.log(ua);
  assert.match(ua, /Android/);
  assert.equal(await page.locator("#appVersion").textContent(), "v" + version);
  await page.screenshot({path: "android-play.png"});
  for (const name of ["Settings", "Synth", "Performance"]) {
    await page.locator(".tabs").getByRole("button", { name, exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.locator("#panicButton").click();
  await page.screenshot({path: "android-perform.png"});
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.locator("#appVersion").textContent(), "v" + version);
  console.log("Offline launch verified", version);
} finally {
  await browser.close();
}
