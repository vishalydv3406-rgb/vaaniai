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
    await p.screenshot({
      path: "../../docs/" + (width === 390 ? "mobile" : "desktop") + ".jpg",
      quality: 85,
      fullPage: true,
    });
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    console.log(
      width,
      "axe violations",
      result.violations.map((v) => v.id),
    );
    await button("Start speaking").click();
    await p.locator("main").getByRole("alert").waitFor({ timeout: 15000 });
    await button("Dismiss").click();
    await button("Open app").click();
    await p.getByLabel("Message", { exact: true }).fill("Hello");
    await fits();
    await button("Translate").click();
    await button("Swap speakers").click();
    await fits();
    await button("Tasks").click();
    await p.getByLabel("Task", { exact: true }).fill("Read chapter 2");
    await button("Add").click();
    await p.getByText("Read chapter 2").waitFor();
    await p.reload({ waitUntil: "networkidle" });
    await button("Open app").click();
    await button("Tasks").click();
    await p.getByText("Read chapter 2").waitFor();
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
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await context.close();
  }
} finally {
  await browser.close();
}
