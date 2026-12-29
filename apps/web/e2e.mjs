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
    if (width > 1030) {
      await button("Collapse sidebar").click();
      await button("Expand sidebar").click();
    }
    const input = p.getByLabel("Message", { exact: true });
    await input.fill("Ka haal ba? Kal meeting hai.");
    const dialect = p.getByRole("button", { name: /^Dialect Intelligence/ });
    await dialect.click();
    await button("How are you").click();
    await button("tomorrow").click();
    await button("Undo last edit").click();
    await fits();
    await p.getByText("My phrases (0/50)", { exact: true }).click();
    await p.getByLabel("Local expression").fill("meeting hai");
    await p.getByLabel("Your meaning").fill("we meet");
    await button("Save phrase").click();
    await button("we meet").click();
    await button("Done").click();
    assert.equal(await input.inputValue(), "How are you? Kal we meet.");
    await p.reload({ waitUntil: "networkidle" });
    if (await button("Start Free Trial").isVisible())
      await button("Start Free Trial").click();
    await input.fill("meeting hai");
    await dialect.click();
    await button("we meet").waitFor();
    await p.getByText("My phrases (1/50)", { exact: true }).click();
    await button("Remove meeting hai").click();
    await button("Done").click();
    await input.fill("kaise test@example.org");
    await p.getByText("Language & privacy check").click();
    await button("Use Hindi").click();
    assert.equal(await p.getByLabel("Input language").inputValue(), "hi");
    await button("Mask 1 possible identifiers").click();
    assert.equal(await input.inputValue(), "kaise [email]");
    await p.getByText("Language & privacy check").click();
    await input.fill("Hello");
    await fits();
    await button("Translate").click();
    await button("Swap speakers").click();
    await p.evaluate(() => {
      window.SpeechRecognition = class {
        start() {
          window.captionTest = this;
        }
        abort() {
          window.captionTest = null;
        }
      };
      Object.defineProperty(window, "Translator", {
        configurable: true,
        value: undefined,
      });
    });
    await button("Live translated captions").click();
    await button("Start captions").click();
    await p.waitForFunction(() => !!window.captionTest);
    for (const final of [false, true]) {
      await p.evaluate(
        (final) =>
          window.captionTest.onresult({
            resultIndex: 0,
            results: [
              Object.assign([{ transcript: "Turn left." }], { isFinal: final }),
            ],
          }),
        final,
      );
      const panel = p.getByRole("dialog", { name: "Live translated captions" });
      await panel
        .getByText(final ? "Final" : "Partial", { exact: true })
        .waitFor();
      await panel.getByText("बाएँ मुड़िए।").waitFor();
    }
    await button("Stop captions").click();
    await button("Close captions").click();
    await p.getByText("Offline travel phrasebook").click();
    await p.getByLabel("Phrasebook language").selectOption("ta");
    await p
      .getByText(/ரயில் நிலையம்/)
      .first()
      .waitFor();
    const visit = async (name) => {
      if (width === 390) await button("Menu").click();
      await button(name).click();
    };
    const message = p.getByLabel("Message", { exact: true });
    await button("Station directions").click();
    await button("Send").click();
    await p.getByText(/Offline phrasebook ·/).waitFor();
    await button("Correct translation").click();
    await p.getByLabel("Corrected translation").fill("रेलवे स्टेशन कहाँ है?");
    await button("Apply correction").click();
    await button("Swap speakers").click();
    await p
      .locator(".split article")
      .filter({ hasText: "Hindi" })
      .getByText("रेलवे स्टेशन कहाँ है?")
      .waitFor();
    assert(await button("Replay conversation").isEnabled());
    const transcript = p.waitForEvent("download");
    await button("Download TXT").click();
    const contents = await (
      await import("node:fs/promises")
    ).readFile(await (await transcript).path(), "utf8");
    assert(contents.includes("रेलवे स्टेशन कहाँ है?"));
    await fits();
    await visit("Lecture");
    await message.fill(
      "A queue follows first in first out order. A stack uses last in first out order.",
    );
    await button("Create revision notes offline").click();
    await button("Reveal answer").click();
    await button("Mark learned").click();
    await p.getByText(/Practice quiz ·/).click();
    await p.getByLabel("Missing term").fill("intentionally incorrect");
    await button("Check answer").click();
    await p.getByText(/Expected term/).waitFor();
    await button("Next question").click();
    await p.getByText(/Score · 0 of 1/).waitFor();
    await p.getByText(/Practice quiz ·/).click();
    await button("Next card").click();
    await p.getByText(/1 learned/).waitFor();
    await fits();
    await message.fill(
      "Graphs have nodes. Edges connect nodes. Graphs can contain cycles. Trees are acyclic. BFS uses a queue.",
    );
    await button("Create revision notes offline").click();
    await p.getByText(/Chapter summaries · 2/).click();
    await p.getByText(/Sentences 5–5/).waitFor();
    await visit("Meeting");
    await p.getByText(/Speaker notes · 0/).click();
    await p.getByText("Experimental speaker and dialect matching").click();
    await button("Enable session matching").click();
    await p.getByLabel("Enrol dialect").selectOption("Bhojpuri");
    assert(await button("Label last clip").isDisabled());
    await button("Clear voice examples").click();
    await p.getByText("Experimental speaker and dialect matching").click();
    for (const [name, line] of [
      ["Mira", "Plan Friday."],
      ["Sam", "Agreed."],
    ]) {
      await message.fill(line);
      await p.getByLabel("Speaker name").fill(name);
      await button("Add part").click();
    }
    await button("Use full transcript").click();
    assert.equal(
      await message.inputValue(),
      "Mira: Plan Friday.\nSam: Agreed.",
    );
    await fits();
    await p.getByText(/Speaker notes · 2/).click();
    await message.fill("We decided on Friday. Mira will send the slides.");
    await button("Find actions offline").click();
    await button("Add to tasks").click();
    await button("In tasks").waitFor();
    await fits();
    await button("Tasks").click();
    await p.getByText("Mira will send the slides.").waitFor();
    await p.getByLabel("Task", { exact: true }).fill("Read chapter 2");
    await button("Add").click();
    await p.getByText("Read chapter 2").waitFor();
    await p
      .locator(".task-board article")
      .filter({ hasText: "Read chapter 2" })
      .getByRole("button", { name: "Edit task" })
      .click();
    await p.getByLabel("Task", { exact: true }).fill("Review chapter 2");
    await p.getByLabel("Due", { exact: true }).fill("2024-01-01T12:00");
    await button("Save changes").click();
    await p.getByLabel("Task status").selectOption("Overdue");
    await p.getByLabel("Search tasks").fill("chapter");
    assert.equal(await p.locator(".task-board article").count(), 1);
    const exportTasks = p.waitForEvent("download");
    await button("Export visible tasks").click();
    const file = await exportTasks;
    const { readFile } = await import("node:fs/promises");
    assert.deepEqual(
      JSON.parse(await readFile(await file.path(), "utf8")).map((x) => x.text),
      ["Review chapter 2"],
    );
    await p.getByLabel("Review chapter 2").click();
    await p.getByLabel("Task status").selectOption("Completed");
    assert(await p.getByLabel("Review chapter 2").isChecked());
    await fits();
    await p.reload({ waitUntil: "networkidle" });
    await button("Start Free Trial").click();
    await button("Tasks").click();
    await p.getByText("Review chapter 2").waitFor();
    await p.getByLabel("Reminder", { exact: true }).fill("Test scheduled task");
    await p.getByLabel("Remind at").fill("2025-01-01T12:30");
    await button("Schedule").click();
    await p.getByText(/Due now/).waitFor();
    await button("Complete").click();
    await button("Reopen").waitFor();
    await fits();
    await button("Settings").click();
    await p.getByLabel(/Text-only composer/).check();
    await visit("Assistant");
    assert.equal(await button("Start microphone").count(), 0);
    await button("Settings").click();
    await p.getByLabel(/Text-only composer/).uncheck();
    await fits();
    for (const section of [
      "Research",
      "Government",
      "Memory",
      "Analytics",
      "Account",
      "Privacy",
      "About",
    ]) {
      await visit(section);
      await p
        .locator(".panel h2")
        .filter({ hasText: section })
        .first()
        .waitFor();
      await fits();
      if (section === "Memory") {
        await p
          .getByRole("textbox", { name: "Memory", exact: true })
          .fill("Use short explanations");
        await button("Remember").click();
        await p
          .getByText("Use short explanations", { exact: false })
          .first()
          .waitFor();
      }
      if (section === "Analytics") await button("Check connection").click();
      if (section === "Account")
        await p.getByLabel(/Display name on this device/).fill("Test");
      if (section === "Privacy") {
        const event = p.waitForEvent("download");
        await button("Export data").click();
        assert.equal((await event).suggestedFilename(), "vaani-export.json");
      }
      console.log(width, section, "checked");
    }
    await button("Documents").click();
    await message.fill("preserve this draft");
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles([
        {
          name: "notes.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(
            "Deadlock occurs when processes wait indefinitely for resources.",
          ),
        },
        {
          name: "extra.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("Queue and stack."),
        },
      ]);
    await p
      .getByRole("button", { name: /notes.txt/ })
      .waitFor({ timeout: 90000 });
    assert.equal(await message.inputValue(), "preserve this draft");
    await button("Search all documents (2)").waitFor();
    await p.getByText("Compare two documents").click();
    await p.getByLabel("Comparison topic").fill("deadlock queue");
    await button("Compare passages").click();
    await p.locator(".comparison").waitFor();
    assert.equal(await p.locator(".comparison blockquote").count(), 2);
    await fits();
    await p.getByText("Compare two documents").click();
    await p.getByText(/Concept links/).click();
    await p.getByLabel("Start concept").selectOption("deadlock");
    await p.getByLabel("End concept").selectOption("resources");
    await button("Use path in search").click();
    assert.match(await message.inputValue(), /deadlock.*resources/);
    await p.getByText(/Concept links/).click();
    await p.getByLabel("Message", { exact: true }).fill("deadlock");
    await button("Search with related terms").click();
    await p.getByText("Matching passages").waitFor();
    await button("Search passages without AI").click();
    await p.getByText("Matching passages").waitFor();
    await fits();
    await button("Save offline").click();
    const repeated = p.waitForRequest(
      (r) => r.method() === "POST" && r.url().includes("/api/v1/"),
    );
    await button("Retry").click();
    assert.equal(
      new URL((await repeated).url()).pathname,
      "/api/v1/documents/search",
    );
    await button("Save offline").waitFor();
    await p.getByRole("button", { name: /notes.txt/ }).click();
    assert.equal(await p.locator(".message").count(), 0);
    let release;
    const hold = new Promise((resolve) => {
      release = resolve;
    });
    await p.route("**/documents/search", async (route) => {
      await hold;
      await route
        .fulfill({
          json: [
            { id: 1, name: "notes.txt", page: 1, text: "Delayed passage" },
          ],
        })
        .catch(() => {});
    });
    const started = p.waitForRequest(
      (r) => r.method() === "POST" && r.url().endsWith("/documents/search"),
    );
    await button("Search passages without AI").click();
    await started;
    await button("Translate").click();
    release();
    await p.unrouteAll({ behavior: "wait" });
    await button("Station directions").click();
    await button("Send").click();
    await button("Correct translation").waitFor();
    assert.equal(await p.getByText("Matching passages").count(), 0);
    await button("Tasks").click();
    await button("Translate").click();
    await button("Station directions").click();
    await button("Send").click();
    await button("Save offline").click();
    await p.getByText("My saved translations").waitFor();
    await p.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await p.reload({ waitUntil: "domcontentloaded" });
    await button("Start Free Trial").click();
    await p.getByText("Recall saved answers offline").click();
    await p.getByLabel("Find related answers").fill("indefinitely");
    await button("Reuse question").click();
    assert.match(await message.inputValue(), /deadlock/);
    if (width === 390) await button("Menu").click();
    await button("History").click();
    await p.getByText(/Saved on this device · 2/).click();
    await p.getByText("Matching passages").waitFor();
    await p.getByLabel("Search history").fill("indefinitely");
    await p.getByText(/notes.txt · p. 1/).click();
    await p.getByText(/Deadlock occurs when processes/).waitFor();
    await p.getByLabel("Search history").fill("");
    await p.getByLabel("History language").selectOption({ label: "Marathi" });
    await p.getByText("No saved replies match these filters.").waitFor();
    await p.getByLabel("History language").selectOption("");
    await p.getByLabel("Search history").fill("nonexistent");
    await p.getByText("No saved replies match these filters.").waitFor();
    await p.getByLabel("Search history").fill("");
    await button("Translate").click();
    await p.getByText("My saved translations").click();
    await button("Reuse phrase").click();
    assert((await message.inputValue()).length > 5);
    await visit("Study");
    await message.fill("Operating systems manage memory and devices.");
    await button("Create revision notes offline").click();
    await button("Reveal answer").click();
    await context.setOffline(false);
    await p.addInitScript(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("No space", "QuotaExceededError");
      };
    });
    await p.reload({ waitUntil: "domcontentloaded" });
    await button("Start Free Trial").click();
    await p.getByText(/Browser storage is unavailable/).waitFor();
    await button("Translate").click();
    await button("Station directions").click();
    await button("Send").click();
    await button("Correct translation").waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await context.close();
  }
  // Simulate recognition events with a real MediaRecorder, without external speech calls.
  {
    const p = await browser.newPage();
    p.setDefaultTimeout(10000);
    p.on("dialog", (d) => d.accept());
    let uploads = 0,
      chats = 0;
    await p.route("**/api/v1/health", (r) =>
      r.fulfill({ json: { speech: true, voices: [], generation: true } }),
    );
    await p.route("**/api/v1/chat/**", (r) => {
      chats++;
      return r.abort();
    });
    await p.route("**/api/v1/voice/transcribe**", async (r) => {
      uploads++;
      if (uploads === 2)
        await new Promise((resolve) => setTimeout(resolve, 1000));

      await r.fulfill({ json: { text: "कल server transcript" } });
    });
    await p.addInitScript(() => {
      localStorage.setItem(
        "settings",
        JSON.stringify({ input: "hi", hands: true }),
      );
      navigator.mediaDevices.getUserMedia = async () => {
        const c = new AudioContext(),
          dest = c.createMediaStreamDestination(),
          tone = c.createOscillator();
        tone.connect(dest);
        tone.start();
        tone.stop(c.currentTime + 0.35);
        return dest.stream;
      };
      window.SpeechRecognition = class {
        start() {
          window.rec = this;
        }
        stop() {
          this.onend?.();
        }
      };
    });
    await p.goto("http://localhost:3000", { waitUntil: "networkidle" });
    const btn = (name) => p.getByRole("button", { name, exact: true }).first();
    await btn("Start Free Trial").click();
    const field = p.getByLabel("Message", { exact: true });
    await btn("Start microphone").click();
    await p.waitForFunction(() => window.rec?.lang === "hi-IN");
    await p.evaluate(() =>
      window.rec.onresult({
        results: [Object.assign([{ transcript: "कल" }], { isFinal: false })],
      }),
    );
    await btn("Stop recording").waitFor();
    assert.equal(await field.inputValue(), "कल");
    await p.evaluate(() =>
      window.rec.onresult({
        results: [
          Object.assign([{ transcript: "कल मिलेंगे" }], { isFinal: true }),
        ],
      }),
    );
    await btn("Start microphone").waitFor();
    assert.equal(await field.inputValue(), "कल मिलेंगे");
    assert.equal(uploads, 0);
    await field.fill("कल पढ़ेंगे");
    await btn("Speech Lab").click();
    assert.equal(await p.getByLabel("Heard as").inputValue(), "मिलेंगे");
    assert.equal(await p.getByLabel("Write instead").inputValue(), "पढ़ेंगे");
    await btn("Save correction").click();
    await btn("Close lab").click();
    await field.fill("कल मिलेंगे");
    await p.getByRole("button", { name: /Speech Lab.*suggestion/ }).click();
    await btn("Apply corrections").click();
    assert.equal(await field.inputValue(), "कल पढ़ेंगे");
    await btn("Undo speech edit").click();
    assert.equal(await field.inputValue(), "कल मिलेंगे");
    await p.getByRole("button", { name: /Speech Lab.*suggestion/ }).click();
    await btn("Remove correction मिलेंगे").click();
    await btn("Compare models").click();
    await p.getByLabel("Trim quiet edges", { exact: false }).check();
    await btn("Close lab").click();
    console.log("Speech Lab correction, review, undo and preferences passed");
    await p.evaluate(() => {
      window.rec = null;
    });
    await btn("Start microphone").click();
    await p.waitForFunction(() => window.rec);
    await p.evaluate(() => window.rec.onerror({ error: "network" }));
    await p.waitForFunction(
      () =>
        document.querySelector('[aria-label="Message"]')?.value ===
        "कल server transcript",
    );
    assert.equal(uploads, 1);
    await field.fill("unfinished draft");
    await btn("Start microphone").click();
    await btn("Stop recording").waitFor();
    await p.waitForTimeout(200);
    await btn("Stop recording").click();
    await btn("Cancel transcription").click();
    await btn("Start microphone").waitFor();
    await p.waitForTimeout(1100);
    assert.equal(await field.inputValue(), "unfinished draft");
    assert.equal(chats, 0);
    await p.evaluate(() => {
      window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
    });
    await p.route("**/api/v1/voice/transcribe**", (r) =>
      r.fulfill({ json: { text: "नमस्ते दोस्त" } }),
    );
    await p.route("**/api/v1/voice/translate", (r) => {
      assert.equal(r.request().postDataJSON().source, "hi");
      return r.fulfill({ json: { text: "Hello friend" } });
    });
    await p.route(
      "**/api/v1/voice/transcribe**",
      (r) => r.fulfill({ json: { text: "wrong script" } }),
      { times: 1 },
    );
    await p.locator('input[accept="audio/*"]').setInputFiles({
      name: "test.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from("simulated"),
    });
    await btn("Retry locally with IndicConformer").waitFor();
    await btn("Retry on server").click();
    await p.waitForFunction(
      () =>
        document.querySelector('[aria-label="Message"]')?.value === "नमस्ते दोस्त",
    );
    assert.equal(chats, 0);
    await btn("Translate").click();
    await btn("Live translated captions").click();
    await p
      .getByLabel("Use server captions without browser language packs")
      .check();
    await btn("Start captions").click();
    await p.getByText("Hello friend", { exact: true }).waitFor();
    await btn("Stop captions").click();
    await btn("Start captions").click();
    await p.waitForTimeout(300);
    await btn("Finish last phrase").click();
    await p.getByText("Hello friend", { exact: true }).waitFor();
    await btn("Start captions").waitFor();
    await btn("Close captions").click();
    await btn("Settings").click();
    await p.getByLabel("Transcribe recordings locally").check();
    await p.getByLabel("Local speech model").selectOption("indic");
    await btn("Remove language packs").waitFor();
    assert.equal(
      await p.getByLabel("Local speech model").inputValue(),
      "indic",
    );
    console.log("Segmented captions without native recognition passed");
    await p.close();
    console.log("Live interim, final and buffered fallback passed");
  }
} finally {
  await browser.close();
}
