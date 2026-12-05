import { expect, test } from "@playwright/test";
import { rename, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { dictionaries } from "../../src/app/i18n";

const longMessage = Array.from(
  { length: 32 },
  (_, index) => `Long selected-post detail ${index + 1}.`,
).join("\n");

async function writeStore(store: string, content: string) {
  const temporary = `${store}.${randomUUID()}.tmp`;
  await writeFile(temporary, content);
  await rename(temporary, store);
}

const posts = [
  {
    id: "110700467422954_12345678901234001",
    message: longMessage,
    createdTime: "2026-06-04T08:30:00+0000",
    permalinkUrl: "https://www.facebook.com/ccs.cybersec.club/posts/12345678901234001",
  },
  {
    id: "110700467422954_12345678901234002",
    message: "Information update. #ccsinfo",
    createdTime: "2026-06-03T08:30:00+0000",
    permalinkUrl: "https://www.facebook.com/ccs.cybersec.club/posts/12345678901234002",
  },
  {
    id: "110700467422954_12345678901234003",
    message: "A regular selected update.",
    createdTime: "2026-06-02T08:30:00+0000",
    permalinkUrl: "https://www.facebook.com/ccs.cybersec.club/posts/12345678901234003",
  },
  {
    id: "110700467422954_12345678901234004",
    message: "Another information update. #CCSINFO",
    createdTime: "2026-06-01T08:30:00+0000",
    permalinkUrl: "https://www.facebook.com/ccs.cybersec.club/posts/12345678901234004",
  },
  ...[5, 6].map((index) => ({
    id: `110700467422954_1234567890123400${index}`,
    message: `Regular selected update ${index}.`,
    createdTime: `2026-05-2${index}T08:30:00+0000`,
    permalinkUrl: `https://www.facebook.com/ccs.cybersec.club/posts/1234567890123400${index}`,
  })),
];

for (const locale of ["en", "mn"] as const) {
  test(`Facebook posts show as grids of equal-height cards in ${locale}`, async ({ page, isMobile }) => {
    const directory = process.env.CCS_TEST_DIRECTORY;
    if (!directory) throw new Error("Playwright test-store directory is missing.");
    const store = path.join(directory, "facebook-posts.json");
    const original = await readFile(store, "utf8");
    const dictionary = dictionaries[locale].posts;

    try {
      await writeStore(store, `${JSON.stringify(posts)}\n`);
      await page.goto(`/posts?lang=${locale}`);

      const selected = page.locator(".posts-selected-grid");
      const information = page.locator(".posts-info-grid");

      // Tagged posts appear once, under Information, not in both grids.
      await expect(selected.locator(".facebook-post-card")).toHaveCount(4);
      // The page streams in: wait until the grid is on screen, not only in
      // React's hidden holding element, before measuring it.
      await expect(selected.locator(".facebook-post-message").first()).toBeVisible();
      await expect(selected).toHaveAttribute("aria-label", dictionary.selected);
      await expect(selected).not.toContainText("#ccsinfo");
      await expect(information.locator(".facebook-post-card")).toHaveCount(2);
      await expect(information).toContainText("#ccsinfo");
      await expect(information).toContainText("#CCSINFO");
      await expect(information).not.toContainText("A regular selected update.");
      const infoBand = await page.locator(".posts-info-section").evaluate((section) => (
        getComputedStyle(section, "::before").display
      ));
      expect(infoBand).toBe("none");

      // Every card in a row is the same height, and a long message is clamped
      // on the card rather than stretching it.
      const boxes = await selected.locator(".facebook-post-card").evaluateAll((cards) => (
        cards.map((card) => {
          const box = card.getBoundingClientRect();
          return { top: Math.round(box.top + window.scrollY), height: box.height };
        })
      ));
      const rows = new Map<number, number[]>();
      for (const box of boxes) rows.set(box.top, [...(rows.get(box.top) ?? []), box.height]);
      for (const heights of rows.values()) {
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
      }
      const messageSize = await selected.locator(".facebook-post-message").first().evaluate((message) => ({
        clientHeight: message.clientHeight,
        scrollHeight: message.scrollHeight,
      }));
      expect(messageSize.scrollHeight).toBeGreaterThan(messageSize.clientHeight);

      const read = selected.locator(".facebook-post-read").first();
      const readBox = await read.boundingBox();
      expect(readBox!.height).toBeGreaterThanOrEqual(isMobile ? 44 : 24);
      await read.click();
      const postDialog = page.locator(".post-details-dialog");
      await expect(postDialog).toBeVisible();
      await expect(postDialog.locator(".post-dialog-message")).toContainText("Long selected-post detail 32.");
      await page.keyboard.press("Escape");
      await expect(postDialog).not.toBeVisible();
      await expect(read).toBeFocused();

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    } finally {
      await writeStore(store, original);
    }
  });
}
