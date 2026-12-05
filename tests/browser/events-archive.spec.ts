import { expect, test } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Event } from "../../src/lib/event-types";
import { dictionaries } from "../../src/app/i18n";

for (const locale of ["en", "mn"] as const) {
  test(`past events show as a full grid and open details in ${locale}`, async ({ page }) => {
    const directory = process.env.CCS_TEST_DIRECTORY;
    if (!directory) throw new Error("Playwright test-store directory is missing.");
    const store = path.join(directory, "events.json");
    const original = await readFile(store, "utf8");
    const base = JSON.parse(original)[0] as Event;
    const fixtures = Array.from({ length: 7 }, (_, index): Event => ({
      ...base,
      id: `archive-fixture-${index + 1}`,
      revision: 1,
      title: `Archive event ${index + 1}`,
      titleMn: `Туршилтын арга хэмжээ ${index + 1}`,
      summary: `Full event summary ${index + 1}.`,
      summaryMn: `${index + 1}-р арга хэмжээний бүрэн мэдээлэл.`,
      date: `2025-${String(12 - index).padStart(2, "0")}-10`,
      status: "ended",
      tags: index === 0 ? ["Community"] : [],
      coverImage: index === 0 ? "/events/halloween-special-ctf-2024.webp" : undefined,
    }));
    const dictionary = dictionaries[locale].events;

    try {
      await writeFile(store, JSON.stringify(fixtures));
      await page.goto(`/events?lang=${locale}`);
      const grid = page.locator(".event-archive-grid");
      const cards = page.locator(".event-preview");
      // The whole archive is on the page at once: no carousel, no paging.
      await expect(cards).toHaveCount(7);
      await expect(page.locator(".event-archive-controls, .event-archive-position")).toHaveCount(0);
      const halloweenCover = cards.first().locator(".event-cover img");
      await expect(halloweenCover).toHaveAttribute("src", /halloween-special-ctf-2024/);
      await expect.poll(() => halloweenCover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      const width = page.viewportSize()!.width;
      const columns = width > 940 ? 3 : width > 640 ? 2 : 1;
      expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length)).toBe(columns);

      await page.locator(".event-preview-open").first().click();
      const dialog = page.locator(".event-details-dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText(fixtures[0][locale === "en" ? "summary" : "summaryMn"])).toBeVisible();
      await expect(dialog.getByRole("list", { name: dictionary.tagsLabel })).toContainText(
        locale === "en" ? "Community" : "Клубын хамт олон",
      );
      await expect(dialog.getByRole("button", { name: dictionary.closeDetails })).toBeFocused();
      await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(page.locator(".event-preview-open").first()).toBeFocused();
      await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);

      // The last card opens its own record, not the first one's.
      await cards.last().scrollIntoViewIfNeeded();
      await page.locator(".event-preview-open").last().click();
      await expect(dialog.getByText(fixtures[6][locale === "en" ? "summary" : "summaryMn"])).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();

      await writeFile(store, JSON.stringify(fixtures.slice(0, 1)));
      await page.goto(`/events?lang=${locale}`);
      await expect(page.locator(".event-preview")).toHaveCount(1);
      await page.locator(".event-preview-open").click();
      await expect(page.locator(".event-details-dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".event-details-dialog")).not.toBeVisible();
    } finally {
      await writeFile(store, original);
    }
  });
}
