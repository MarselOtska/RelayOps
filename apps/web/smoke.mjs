import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const base = "http://localhost:5189";
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  await page.goto(base);
  await page.getByText("Quarantined").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "/tmp/relay-desktop.png",
    animations: "disabled",
  });
  const second = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await second.goto(base);
  await second.getByText("Quarantined").waitFor();
  await second.screenshot({ path: "/tmp/relay-mobile.png" });
  for (const p of [page, second])
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  const click = (name) =>
    page
      .locator("button:visible, a:visible")
      .filter({ hasText: name })
      .first()
      .click();
  await click("Try the demo");
  await click("Restore ERP");
  await click("Preview replay");
  await page.keyboard.press("Escape");
  await click("Preview replay");
  await page.getByLabel("Reason").fill("Mock ERP is healthy");
  await click("Confirm replay");
  await click("Deliver again");
  await page.getByText("Duplicate prevented").waitFor();
  const read = (p) =>
    p.request.get(base + "/api/v1/failures/ORD-1842").then((r) => r.json());
  expect(await read(page)).toMatchObject({
    orders: 1,
    deliveries: 2,
    state: "recovered",
  });
  expect(await read(second)).toMatchObject({
    orders: 0,
    deliveries: 0,
    state: "held",
  });
  await click("Reset demo");
  await page.getByText("Restore ERP").waitFor();
  console.log(
    "PASS recovery, duplicate, session isolation, reset, viewport widths",
  );
} finally {
  await browser.close();
}
