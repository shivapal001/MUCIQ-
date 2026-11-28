import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const baseUrl = process.env.MUSIQ_SITE_URL || 'http://127.0.0.1:4173/';
const outputDir = fileURLToPath(new URL('../.artifacts/', import.meta.url));
const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'mobile', width: 390, height: 844 }
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true
});

const results = [];
let failed = false;

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1
    });

    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`${baseUrl}?intro=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2400);

    const skip = page.locator('[data-intro-skip]');
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    }
    await page.waitForTimeout(2200);
    await page
      .locator('.hero.scene-ready, .hero.no-webgl')
      .waitFor({ timeout: 6000 })
      .catch(() => {});
    await page.waitForTimeout(800);

    await page.evaluate(async () => {
      const step = window.innerHeight * 0.65;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 90));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1400);

    const metrics = await page.evaluate(() => {
      document.body.style.overflowX = 'visible';
      document.documentElement.style.overflowX = 'visible';
      const scrollWidth = document.documentElement.scrollWidth;
      const clientWidth = document.documentElement.clientWidth;
      document.body.style.overflowX = '';
      document.documentElement.style.overflowX = '';

      const hero = document.querySelector('#experience');
      const canvas = document.querySelector('#scene');
      return {
        scrollWidth,
        clientWidth,
        overflow: scrollWidth - clientWidth,
        sceneReady: hero?.classList.contains('scene-ready') || false,
        noWebgl: hero?.classList.contains('no-webgl') || false,
        sceneSize: canvas ? `${canvas.width}x${canvas.height}` : 'missing'
      };
    });

    const downloadHref = await page.getAttribute('[data-download]', 'href');
    const downloadUrl = new URL(downloadHref, page.url()).href;
    const downloadResponse = await page.request.get(downloadUrl);
    const downloadBody = await downloadResponse.body();

    const linkedPages = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href$=".html"]'))
        .map((link) => link.href)
        .filter((href, index, all) => all.indexOf(href) === index)
    );

    const linkChecks = [];
    for (const href of linkedPages) {
      const response = await page.request.get(href);
      linkChecks.push({ href, status: response.status() });
    }

    await page.screenshot({
      path: `${outputDir}${viewport.name}-hero.png`,
      fullPage: false
    });

    await page.locator('#download').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({
      path: `${outputDir}${viewport.name}-download.png`,
      fullPage: false
    });

    const viewportFailed =
      metrics.overflow > 2 ||
      errors.length > 0 ||
      downloadResponse.status() !== 200 ||
      downloadBody.length < 1_000_000 ||
      linkChecks.some((check) => check.status !== 200);

    if (viewportFailed) failed = true;

    results.push({
      viewport: `${viewport.width}x${viewport.height}`,
      ...metrics,
      download: {
        status: downloadResponse.status(),
        bytes: downloadBody.length,
        contentType: downloadResponse.headers()['content-type']
      },
      linkedPages: linkChecks,
      consoleErrors: errors,
      passed: !viewportFailed
    });

    await page.close();
  }
} finally {
  await browser.close();
}

await writeFile(`${outputDir}report.json`, JSON.stringify(results, null, 2), 'utf8');
console.log(JSON.stringify(results, null, 2));

if (failed) process.exitCode = 1;
