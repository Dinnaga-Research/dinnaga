// ABOUTME: E2E for the route table: every page deep-links on a hard load (SPA fallback), unknown
// ABOUTME: paths and unpublished or unknown slugs show the 404 and keep their URL, old URLs redirect.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fullFixture: unknown = JSON.parse(readFileSync('tests/fixtures/living/full.json', 'utf8'));

const PAGES: { path: string; heading: string | RegExp }[] = [
  { path: '/', heading: 'Living documents for research and education' },
  { path: '/atisha', heading: 'Atisha' },
  { path: '/building', heading: "What we're building" },
  { path: '/method', heading: 'How we test' },
  { path: '/colophon', heading: 'Colophon' },
  { path: '/backstage', heading: 'Behind the scenes' },
  { path: '/backstage/weekly', heading: 'Weekly reports' },
  { path: '/atisha/slamwich-tasting-report', heading: /84 rebuilds/ },
  { path: '/backstage/weekly/2026-08-08', heading: /week/i },
];

for (const p of PAGES) {
  test(`deep link ${p.path} resolves on a hard load`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page).toHaveURL(p.path);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(p.heading);
    await expect(page.locator('main')).toHaveCount(1);
  });
}

for (const path of ['/loadout', '/no-such-page', '/atisha/no-such-doc', '/atisha/2026-08-08', '/backstage/weekly/2026-01-01']) {
  test(`${path} shows the 404 page and keeps its URL`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page).toHaveURL(path);
  });
}

test('/atisha lists the published docs and opens one in the reader', async ({ page }) => {
  await page.goto('/atisha');
  await page.getByRole('main').getByRole('link', { name: 'SLAMWICH tasting report' }).click();
  await expect(page).toHaveURL('/atisha/slamwich-tasting-report');
  const bar = page.getByRole('navigation', { name: 'Doc' });
  await expect(bar.getByRole('link', { name: '← Atisha' })).toHaveAttribute('href', '/atisha');
  await expect(bar).toContainText('Report');
  await expect(page.locator('.doc-colophon .tested-line')).toContainText('84 rebuilds of the 28 sites');
});

test('a published /backstage/:slug and the old URLs replace themselves with their new home', async ({ page }) => {
  await page.goto('/backstage/slamwich-tasting-report');
  await expect(page).toHaveURL('/atisha/slamwich-tasting-report');
  await page.goto('/artifacts/llm-best-practices-copilot-studio#c07');
  await expect(page).toHaveURL('/atisha/llm-best-practices-copilot-studio#c07');
  await page.goto('/weekly/2026-08-08?x=1');
  await expect(page).toHaveURL('/backstage/weekly/2026-08-08?x=1');
  await page.goto('/artifacts');
  await expect(page).toHaveURL('/backstage');
});

test('the dev API answers /api/living with contract JSON, not the SPA shell', async ({ request }) => {
  const res = await request.get('/api/living');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/json');
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(['generatedAt', 'gists', 'posts', 'repos']);
});

test('the e2e server answers /api/living from the fixture, never the live APIs', async ({ request }) => {
  // playwright.config.ts starts Vite with API_FIXTURES, so no spec reaches GitHub or the Substack.
  // A reused dev server started without it fails here instead of rate-limiting the suite.
  const res = await request.get('/api/living');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual(fullFixture);
});

// A new page starts at its top. Without this, a doc opened from far down the homepage inherited
// that scroll offset: clamped to the bottom while the doc loaded, then dropped deep inside it.
for (const vp of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]) {
  test(`@ ${vp.name}: a doc opened from far down the homepage starts at its top, and Back returns to the link`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/');
    const link = page.getByRole('main').locator('a[href="/atisha/llm-best-practices-github-copilot"]').first();
    await link.scrollIntoViewIfNeeded();
    const from = await page.evaluate(() => window.scrollY);
    expect(from).toBeGreaterThan(1000);
    await link.click();
    await expect(page).toHaveURL('/atisha/llm-best-practices-github-copilot');
    await expect(page.locator('.doc-host[aria-busy="false"]')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.waitForTimeout(300); // nothing moves it afterwards
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(from - 50);
  });

  test(`@ ${vp.name}: leaving a scrolled doc by the site nav starts the next page at its top`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto('/atisha/llm-best-practices-github-copilot');
    await expect(page.locator('.doc-host[aria-busy="false"]')).toHaveCount(1);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await page.locator('.doc-colophon').scrollIntoViewIfNeeded();
    await page.getByRole('navigation', { name: 'Doc' }).getByRole('link', { name: '← Atisha' }).click();
    await expect(page).toHaveURL('/atisha');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test('while a doc loads, the reader holds a screen of space and the footer stays below the fold', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/artifact-docs/llm-best-practices-github-copilot.html', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/atisha/llm-best-practices-github-copilot');
  await expect(page.locator('.doc-host[aria-busy="true"]')).toHaveCount(1);
  await expect(page.locator('.site-footer')).not.toBeInViewport();
  release();
  await expect(page.locator('.doc-host[aria-busy="false"]')).toHaveCount(1);
});
