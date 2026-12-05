import { expect, test, type Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { dictionaries } from "../../src/app/i18n";

function contrast(foreground: number[], background: number[]) {
  function luminance(rgb: number[]) {
    return rgb.map((channel) => {
      const value = channel / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  }
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
}

for (const route of ["events", "admin"] as const) {
  for (const locale of ["en", "mn"] as const) {
    test(`${route} error retries server data in ${locale}`, async ({ page }) => {
      const directory = process.env.CCS_TEST_DIRECTORY;
      if (!directory) throw new Error("Playwright test-store directory is missing.");
      const store = path.join(directory, "events.json");
      const saved = await readFile(store, "utf8");
      const t = dictionaries[locale][route];
      if (route === "admin") {
        await page.goto(`/admin?lang=${locale}`);
        await page.locator("#admin-password").fill("test-only-admin-password");
        await page.locator(".admin-login-form button").click();
        await expect(page.locator("#event-title")).toBeVisible();
      }
      try {
        await writeFile(store, "{invalid");
        await page.goto(`/${route}?lang=${locale}`);
        await expect(page.locator(".events-state h1")).toHaveText(t.errorTitle);
        await writeFile(store, saved);
        const request = page.waitForRequest((request) =>
          new URL(request.url()).pathname === `/${route}` && request.resourceType() === "fetch",
        );
        await page.getByRole("button", { name: t.tryAgain, exact: true }).click();
        await request;
        await expect(page.locator(".events-state")).toHaveCount(0);
        if (route === "admin") await expect(page.locator("#event-title")).toBeVisible();
        else await expect(page.locator(".event-card")).toHaveCount(JSON.parse(saved).length);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
      } finally {
        await writeFile(store, saved);
      }
    });
  }
}

test("public hero headings keep their longest word inside the reading column", async ({ page }) => {
  const heroes = [
    ["/", ".hero h1"],
    ["/about", ".page-hero h1"],
    ["/events", ".events-hero h1"],
    ["/posts", ".posts-hero h1"],
  ] as const;
  for (const width of [240, 260, 280, 300, 320, 360, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["en", "mn"]) {
      for (const [route, selector] of heroes) {
        await page.goto(`${route}?lang=${locale}`);
        await page.evaluate(() => document.fonts.ready);
        const escaped = await page.locator(selector).evaluate((heading) => {
          const box = heading.getBoundingClientRect();
          const worst = { overflow: 0, word: "" };
          const measure = (text: string) => {
            for (const node of heading.childNodes) {
              if (node.nodeType !== 3) continue;
              const index = (node.textContent || "").indexOf(text);
              if (index === -1) continue;
              const range = document.createRange();
              range.setStart(node, index);
              range.setEnd(node, index + text.length);
              for (const rect of range.getClientRects()) {
                const overflow = Math.max(rect.right - box.right, box.left - rect.left, rect.right - window.innerWidth);
                if (overflow > worst.overflow) Object.assign(worst, { overflow, word: text });
              }
            }
          };
          for (const node of heading.childNodes) {
            if (node.nodeType === 3 && node.textContent?.trim()) measure(node.textContent.trim());
          }
          for (const span of heading.querySelectorAll("span")) measure(span.textContent || "");
          return worst;
        });
        expect(escaped.overflow, `${route} ${locale} ${width}px: "${escaped.word}"`).toBeLessThanOrEqual(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      }
    }
  }
});

test("the header wordmark never overlaps the language control", async ({ page }) => {
  for (const width of [240, 250, 260, 270, 280, 320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["en", "mn"]) {
      await page.goto(`/?lang=${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.evaluate(() => {
        const paint = (element: Element | null) => {
          if (!element) return null;
          let right = -Infinity;
          for (const node of element.childNodes) {
            if (node.nodeType !== 3 || !node.textContent?.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) right = Math.max(right, rect.right);
          }
          return Number.isFinite(right) ? right : null;
        };
        const wordmark = document.querySelector(".brand-copy strong");
        const language = document.querySelector(".locale-toggle button");
        const wordmarkRight = paint(wordmark);
        // The toggle's text starts here: the wordmark has to end before it.
        let languageLeft: number | null = null;
        if (language) {
          const range = document.createRange();
          range.selectNodeContents(language);
          const box = range.getBoundingClientRect();
          languageLeft = box.width > 0 ? box.left : null;
        }
        const menu = document.querySelector("details.mobile-nav summary")!.getBoundingClientRect();
        return {
          overlap: wordmarkRight === null || languageLeft === null ? null : wordmarkRight - languageLeft,
          wordmarkHidden: !wordmark || getComputedStyle(wordmark.parentElement!).display === "none",
          menuRight: menu.right,
          menuHeight: menu.height,
          viewport: window.innerWidth,
        };
      });
      if (geometry.wordmarkHidden) expect(geometry.overlap).toBeNull();
      else expect(geometry.overlap, `${locale} ${width}px`).toBeLessThanOrEqual(0);
      expect(geometry.menuRight, `${locale} ${width}px`).toBeLessThanOrEqual(geometry.viewport);
      expect(geometry.menuHeight).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    }
  }
});

test("admin metadata never renders below 12px", async ({ page }) => {
  await page.goto("/admin");
  await page.locator("#admin-password").fill("test-only-admin-password");
  await page.locator(".admin-login-form button").click();
  await expect(page.locator("#event-title")).toBeVisible();
  for (const locale of ["en", "mn"]) {
    await page.goto(`/admin?lang=${locale}`);
    await page.locator(".admin-event-select").first().click();
    await page.locator(".admin-optional-fields summary").click();
    const undersized = await page.evaluate(() => {
      const found: { size: number; className: string; text: string }[] = [];
      for (const element of document.querySelectorAll("main *")) {
        if (element.classList.contains("sr-only")) continue;
        const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());
        if (!hasText) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const size = parseFloat(getComputedStyle(element).fontSize);
        if (size < 12) found.push({ size, className: element.className, text: (element.textContent || "").trim().slice(0, 24) });
      }
      return found;
    });
    expect(undersized, `${locale}: ${JSON.stringify(undersized)}`).toEqual([]);
  }
});

test("the events hero states the exact archive count", async ({ page }) => {
  for (const locale of ["en", "mn"]) {
    await page.goto(`/events?lang=${locale}`);
    await expect(page.locator(".event-archive-grid")).toBeVisible();
    const counts = {
      hero: (await page.locator(".events-stats strong").first().textContent())?.trim(),
      filter: (await page.locator(".year-grid button .year-count").first().textContent())?.trim().replace(/[()]/g, ""),
      cards: await page.locator(".event-preview").count(),
    };
    expect(counts.hero, locale).toBe(String(counts.cards));
    expect(counts.hero, locale).toBe(counts.filter);
    expect(counts.hero, locale).not.toContain("+");
  }
});

test("mobile navigation keeps a visible label at narrow widths", async ({ page }) => {
  for (const [locale, label] of [["en", "Menu"], ["mn", "Цэс"]] as const) {
    for (const width of [280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/?lang=${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const menu = page.locator(".mobile-nav");
      const summary = menu.locator("summary");
      await expect(menu).toBeVisible();
      await expect(summary.locator(".mobile-menu-label")).toBeVisible();
      await expect(summary.locator(".mobile-menu-label")).toHaveText(label);
      const size = await summary.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      expect(size.width).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await summary.click();
      await expect(menu.locator(".mobile-nav-panel")).toBeVisible();
      await summary.click();
    }
  }
});

test("footer social links reflow before labels clip at 280px", async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 844 });
  for (const locale of ["en", "mn"]) {
    await page.goto(`/posts?lang=${locale}`);
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator(".site-footer:visible .footer-social-links a");
    await expect(links).toHaveCount(5);
    const dimensions = await links.evaluateAll((elements) => elements.map((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      height: element.getBoundingClientRect().height,
    })));
    for (const item of dimensions) {
      expect(item.scrollWidth).toBeLessThanOrEqual(item.clientWidth);
      expect(item.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  }
});

test("home hero fills the first screen and the page continues to the footer", async ({ page }) => {
  for (const [width, height] of [[1366, 900], [1366, 570], [390, 844], [320, 640]]) {
    for (const locale of ["en", "mn"] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`/?lang=${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const layout = await page.evaluate(() => {
        const hero = document.querySelector(".hero")!.getBoundingClientRect();
        return { hero: hero.height, page: document.documentElement.scrollHeight, viewport: innerHeight };
      });
      // The floating header pill takes 72px (60px plus its 12px float gap).
      expect(layout.hero).toBeGreaterThanOrEqual(layout.viewport - 72 - 1);
      expect(layout.page).toBeGreaterThan(layout.viewport * 3);
      await expect(page.locator(".home-number")).toHaveCount(4);
      await expect(page.locator(".home-programs .program-row")).toHaveCount(3);
      await expect(page.locator(".home-spotlight h2")).toBeVisible();
      await expect(page.locator(".site-footer")).toHaveCount(1);
      await expectNoOverflow(page);
    }
  }
});

test("home motion stops for reduced motion and leaves every number final", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".home-number strong")).toHaveText(["2019", "38", "120+", "40+"]);
  await expect(page.locator('[data-reveal="pending"]')).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/\blenis\b/);
  await expect(page.locator(".marquee-track").first()).toHaveCSS("animation-name", "none");
  await expect(page.locator('.marquee-group[aria-hidden="true"]').first()).toBeHidden();
});

test("home sections reveal and count up as they scroll into view", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\blenis\b/);
  const pending = page.locator('[data-reveal="pending"]');
  expect(await pending.count()).toBeGreaterThan(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 400) {
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(60);
  }
  await expect(pending).toHaveCount(0);
  await expect(page.locator(".home-number strong")).toHaveText(["2019", "38", "120+", "40+"]);
});

test("inactive archive counts meet AA contrast", async ({ page }) => {
  for (const locale of ["en", "mn"]) {
    await page.goto(`/events?lang=${locale}`);
    const pairs = await page.locator(".year-grid button:not(.is-active) .year-count").evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        const foreground = style.color.match(/[\d.]+/g)!.map(Number).slice(0, 3);
        const background = getComputedStyle(element.closest("button")!).backgroundColor.match(/[\d.]+/g)!.map(Number).slice(0, 3);
        const opacity = Number(style.opacity);
        return { foreground: foreground.map((value, index) => value * opacity + background[index] * (1 - opacity)), background };
      }),
    );
    expect(pairs.length).toBeGreaterThan(0);
    for (const pair of pairs) expect(contrast(pair.foreground, pair.background)).toBeGreaterThanOrEqual(4.5);
  }
});

test("narrow programme descriptions use the full reading column", async ({ page }) => {
  for (const width of [312, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const locale of ["en", "mn"]) {
      await page.goto(`/about?lang=${locale}`);
      await page.evaluate(() => document.fonts.ready);
      const rows = await page.locator(".program-row").evaluateAll((elements) => elements.map((row) => {
        const copy = row.querySelector(".program-row-copy")!.getBoundingClientRect();
        const media = row.querySelector(".program-row-media")?.getBoundingClientRect();
        const heading = row.querySelector("h3")!;
        return {
          width: copy.width,
          unusedWidth: row.getBoundingClientRect().width - copy.width,
          mediaBottom: media?.bottom,
          copyTop: copy.top,
          headingHeight: heading.getBoundingClientRect().height,
          headingLineHeight: parseFloat(getComputedStyle(heading).lineHeight),
        };
      }));
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        expect(row.width).toBeGreaterThanOrEqual(220);
        expect(row.unusedWidth).toBeLessThanOrEqual(1);
        expect(row.headingHeight).toBeLessThanOrEqual(row.headingLineHeight + 1);
        // On a phone the photo sits above the words, not beside them.
        if (row.mediaBottom !== undefined) expect(row.mediaBottom).toBeLessThanOrEqual(row.copyTop);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }
});

test("admin controls have 44px targets and light native form controls", async ({ page }) => {
  await page.goto("/admin");
  await page.locator("#admin-password").fill("test-only-admin-password");
  await page.locator(".admin-login-form button").click();
  await expect(page.locator("#event-title")).toBeVisible();
  await expect(page.locator(".admin-facebook-post")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Refresh published posts", exact: true })).toBeDisabled();
  for (const locale of ["en", "mn"]) {
    await page.goto(`/admin?lang=${locale}`);
    await page.locator(".admin-event-select").first().click();
    await page.locator(".admin-optional-fields summary").click();
    const targets = await page.locator("main button:visible, main input:visible:not([type=checkbox]), main select:visible, main textarea:visible, main summary:visible, .checkbox-field").evaluateAll((elements) =>
      elements.map((element) => ({
        name: element.id || element.className,
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })),
    );
    for (const target of targets) {
      expect(target.width, target.name).toBeGreaterThanOrEqual(44);
      expect(target.height, target.name).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator("#event-date")).toHaveCSS("color-scheme", "light");
    await expect(page.locator("#event-end-date")).toHaveCSS("color-scheme", "light");
    await page.locator("#event-date").focus();
    await expect(page.locator("#event-date")).toHaveCSS("outline-style", "solid");
  }
});

test("About keeps its photo and one-column content within the page budget", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const locale of ["en", "mn"] as const) {
    await page.goto(`/about?lang=${locale}`);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".about-opening-photo img")).toHaveAttribute("alt", dictionaries[locale].gallery.items["mnsec-2026"].alt);
    await expect(page.locator(".about-opening-photo .gallery-tile-caption")).toHaveCount(0);
    await expect(page.locator(".about-opening-photo .about-gallery-status")).toHaveText(dictionaries[locale].gallery.morePhotos);
    await expect(page.locator('.about-opening-photo a[href^="/gallery"]')).toHaveCount(0);
    await expect(page.locator(".program-row")).toHaveCount(3);
    // The budget is for About's own content; the shared footer is excluded.
    // It allows the full-width photo and program rows of the redesign, and
    // still catches a section that sprawls.
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.querySelector("main")!.getBoundingClientRect().bottom + window.scrollY,
    }));
    expect(dimensions.width).toBe(1366);
    expect(dimensions.height).toBeLessThanOrEqual(4900);
  }
});

test("about, events, and posts open on their own content", async ({ page }) => {
  const viewportWidth = page.viewportSize()!.width;

  for (const locale of ["en", "mn"] as const) {
    await page.goto(`/about?lang=${locale}`);
    await page.evaluate(() => document.fonts.ready);
    const about = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const stats = document.querySelector(".about-opening .stats-grid");
      if (!stats) throw new Error("Missing About statistics");
      return {
        heading: rect(".about-opening-heading"),
        photo: rect(".about-opening-photo"),
        story: rect(".about-opening-story"),
        stats: rect(".about-opening .stats-grid"),
        statsColumns: getComputedStyle(stats).gridTemplateColumns.trim().split(/\s+/).length,
      };
    });
    expect(Math.abs(about.photo.x - about.heading.x)).toBeLessThan(1);
    expect(Math.abs(about.story.x - about.heading.x)).toBeLessThan(1);
    expect(Math.abs(about.stats.x - about.heading.x)).toBeLessThan(1);
    expect(about.photo.y).toBeGreaterThanOrEqual(about.heading.y + about.heading.height);
    expect(about.story.y).toBeGreaterThanOrEqual(about.photo.y + about.photo.height);
    expect(about.stats.y).toBeGreaterThanOrEqual(about.story.y + about.story.height);
    expect(about.statsColumns).toBe(1);
    await expect(page.locator(".about-opening-photo img")).toBeVisible();
    await expect(page.locator(".about-opening-photo .gallery-tile-caption")).toHaveCount(0);
    await expectNoOverflow(page);

    await page.goto(`/events?lang=${locale}`);
    await expect(page.locator(".events-hero h1")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const events = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        title: rect(".events-hero h1"),
        intro: rect(".events-hero > p"),
        index: rect(".events-stats"),
      };
    });
    if (viewportWidth > 940) {
      expect(events.index.x).toBeGreaterThan(events.title.x);
    } else {
      expect(events.index.y).toBeGreaterThanOrEqual(events.intro.y + events.intro.height);
    }
    await expectNoOverflow(page);

    await page.goto(`/posts?lang=${locale}`);
    await expect(page.locator(".posts-hero h1")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const posts = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        intro: rect(".posts-hero"),
        feed: rect(".posts-section"),
      };
    });
    expect(posts.feed.y).toBeGreaterThanOrEqual(posts.intro.y + posts.intro.height + 36);
    await expect(page.locator(".posts-section .facebook-post-card")).toHaveCount(1);
    await expectNoOverflow(page);
  }
});

test("public pages use light layers without dotted shield marks", async ({ page }) => {
  for (const route of ["about", "events", "posts"] as const) {
    for (const locale of ["en", "mn"] as const) {
      await page.goto(`/${route}?lang=${locale}`);
      const root = page.locator(".public-page");
      await expect(root).toHaveCSS("--surface", "#f8f9fc");
      if (route === "about") {
        await expect(page.locator(".about-details p").first()).toHaveCSS("font-size", "16px");
        await expect(page.locator(".join-inner h2")).toHaveAttribute(
          "aria-label",
          `${dictionaries[locale].join.titleLine1} ${dictionaries[locale].join.titleAccent}`,
        );
        await expect(page.locator(".join-inner > p")).toHaveText(dictionaries[locale].join.body);
      } else if (route === "events") {
        await expect(page.locator(".events-hero > p")).toHaveCSS("font-size", "18px");
        await expect(page.locator(".year-grid button").first()).toHaveCSS("font-size", "14px");
        await expect(page.locator(".event-preview-open").first()).toHaveCSS("font-size", "14px");
      } else {
        await expect(page.locator(".posts-hero > p")).toHaveCSS("font-size", "18px");
        await expect(page.locator(".facebook-post-message").first()).toHaveCSS("font-size", "14.5px");
      }
      await expect(root).toHaveCSS("--surface-2", "#f1f3f8");
      await expect(root).toHaveCSS("--fg-4", "#54575f");
      const header = page.locator(".page-hero, .events-hero, .posts-hero");
      const motifMask = await header.evaluate((element) => getComputedStyle(element, "::after").maskImage);
      expect(motifMask).toBe("none");
      const screenshot = await page.screenshot({ fullPage: true });
      expect((await sharp(screenshot).metadata()).width).toBe(page.viewportSize()!.width);
      for (const background of [[248, 249, 252], [241, 243, 248], [232, 235, 242]]) {
        expect(contrast([84, 87, 95], background)).toBeGreaterThanOrEqual(4.5);
        expect(contrast([125, 130, 140], background)).toBeGreaterThanOrEqual(3);
      }
      if (route === "events") {
        const filter = page.locator(".year-grid button").last();
        await filter.click();
        await expect(filter).toHaveAttribute("aria-pressed", "true");
        // The chosen year is a filled ink pill.
        await expect(filter).toHaveCSS("background-color", "rgb(18, 19, 23)");
        await expect(filter).toHaveCSS("color", "rgb(255, 255, 255)");
        await expect(page.locator(".event-card").first()).toHaveCSS("background-color", "rgb(248, 249, 252)");
      } else if (route === "posts") {
        await expect(page.locator(".facebook-post-card").first()).toHaveCSS("background-color", "rgb(248, 249, 252)");
        const bandState = await page.evaluate(() => {
          const section = document.querySelector(".posts-section");
          if (!section) throw new Error("Selected posts section is missing.");
          return getComputedStyle(section, "::before").display;
        });
        expect(bandState).toBe("none");
      }
    }
  }
  for (const route of ["/", "/admin"]) {
    await page.goto(route);
    await expect(page.locator(".public-page")).toHaveCount(0);
    await expect(page.locator("html")).toHaveCSS("--surface", "#f8f9fc");
  }
});

test("an unknown address gets the site's own 404 page", async ({ page }) => {
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.locator(".site-header")).toBeVisible();
    await expect(page.locator("h1")).toHaveText(dictionaries.en.notFound.title);
    await expect(page.locator(".not-found-page .button-primary")).toHaveAttribute("href", "/");
    await expect(page.locator(".site-footer")).toHaveCount(1);
    await expectNoOverflow(page);
  }
});

test("images are cached for a day and pages never are", async ({ request }) => {
  for (const image of ["/gallery/mnsec-2026.webp", "/events/banksec-7.webp", "/ccs-logo-96.webp"]) {
    const response = await request.get(image);
    expect(response.status(), image).toBe(200);
    expect(response.headers()["cache-control"], image).toContain("max-age=86400");
  }
  // A cache rule that matched `/events` itself would freeze the page.
  for (const page of ["/", "/events", "/posts", "/about"]) {
    const response = await request.get(page);
    expect(response.headers()["cache-control"] ?? "", page).not.toContain("max-age=86400");
  }
});
