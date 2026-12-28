import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const p = await context.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    await p.goto("http://localhost:3000", {
      waitUntil: "networkidle",
      timeout: 90000,
    });
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const fits = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await fits();
    assert(
      await p
        .locator("h1")
        .evaluate(
          (el) => el.clientHeight > 130 && el.scrollWidth <= el.clientWidth + 3,
        ),
      "Headline size or overflow",
    );
    await p.screenshot({
      path: "../../docs/" + (width === 390 ? "mobile" : "desktop") + ".jpg",
      quality: 85,
      fullPage: false,
    });
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    console.log(
      width,
      "axe violations",
      result.violations.map((v) => v.id),
    );
    assert.equal(result.violations.length, 0);
    assert(
      await p.evaluate(
        () =>
          new Promise((resolve) => {
            const w = new Worker("/inference.js", { type: "module" });
            w.onmessage = (e) => {
              resolve(e.data.ready);
              w.terminate();
            };
            w.onerror = () => resolve(false);
            w.postMessage({ type: "probe" });
            setTimeout(() => resolve(false), 15000);
          }),
      ),
      "Local inference worker did not initialize",
    );
    if (width === 390) await button("Navigation menu").click();
    await p.getByRole("navigation").getByText("Languages").click();
    await p.locator("#languages button[title^='Hindi']").click();
    assert.equal(await p.getByLabel("Spoken language").inputValue(), "hi");
    await p.getByLabel("Spoken language").selectOption("auto");
    await button("Compare two PDFs").click();
    await p.getByText("Documents agent").waitFor();
    await button("Start Speaking").click();
    await p.locator("main").getByRole("alert").waitFor({ timeout: 15000 });
    await button("Dismiss").click();
    await button("Start Free Trial").click();
    await p.getByLabel("Message", { exact: true }).fill("Hello");
    await fits();
    await button("Translate").click();
    await button("Swap speakers").click();
    await p.getByText("Offline travel phrasebook").click();
    await p.getByLabel("Phrasebook language").selectOption("ta");
    await p.getByText(/ரயில் நிலையம்/).waitFor();
    await fits();
    await button("Tasks").click();
    await p.getByLabel("Task", { exact: true }).fill("Read chapter 2");
    await button("Add").click();
    await p.getByText("Read chapter 2").waitFor();
    await p.reload({ waitUntil: "networkidle" });
    await button("Start Free Trial").click();
    await button("Tasks").click();
    await p.getByText("Read chapter 2").waitFor();
    await p.getByLabel("Reminder", { exact: true }).fill("Test scheduled task");
    await p.getByLabel("Remind at").fill("2025-01-01T12:30");
    await button("Schedule").click();
    await p.getByText(/Due now/).waitFor();
    await button("Complete").click();
    await button("Reopen").waitFor();
    await fits();
    await button("Settings").click();
    await fits();
    await button("Documents").click();
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(
          "Deadlock occurs when processes wait indefinitely for resources.",
        ),
      });
    await p.getByText(/notes.txt/).waitFor({ timeout: 90000 });
    await p.getByLabel("Message", { exact: true }).fill("deadlock");
    await button("Search passages without AI").click();
    await p.getByText("Matching passages").waitFor();
    await fits();
    await button("Save offline").click();
    await p.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await p.reload({ waitUntil: "domcontentloaded" });
    await button("Start Free Trial").click();
    if (width === 390) await button("Menu").click();
    await button("History").click();
    await p.getByText(/Saved on this device · 1/).click();
    await p.getByText("Matching passages").waitFor();
    await context.setOffline(false);
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await context.close();
  }
} finally {
  await browser.close();
}
