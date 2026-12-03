import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const module = process.env.HIAGENT_PLAYWRIGHT;
if (!module) throw new Error('Set HIAGENT_PLAYWRIGHT to the installed Playwright module');
const { firefox } = await import(pathToFileURL(module).href);
const origin = process.env.PUBLIC_WEB_URL ?? 'http://localhost:4173';
const results = new URL('../test-results/', import.meta.url);
await mkdir(results, { recursive: true });

const preview = await readFile(new URL('../design/preview.html', import.meta.url));
const previewServer = createServer((_, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(preview);
});
await new Promise((resolve) => previewServer.listen(0, '127.0.0.1', resolve));
const previewOrigin = 'http://127.0.0.1:' + previewServer.address().port;
const browser = await firefox.launch({ headless: true });
const dimensions = { width: 1440, height: 900 };
const areas = ['landing', 'overview', 'agents', 'jobs', 'treasury', 'governance'];
const page = await browser.newPage({ viewport: dimensions });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const shot = async (label) => page.screenshot({ path: new URL(label + '.png', results).pathname, animations: 'disabled', fullPage: true });
const see = async (locator) => locator.waitFor({ state: 'visible', timeout: 15_000 });
const exactText = (value) => page.getByText(value, { exact: true });
const button = (name) => page.getByRole('button', { name, exact: true });
const heading = (name) => page.getByRole('heading', { name, exact: true });
async function layoutFits() {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Page overflows horizontally: ' + page.url());
}

try {
  const layouts = {};
  for (const style of ['fintech', 'control']) {
    for (const area of areas) {
      await page.goto(previewOrigin + '/?sample=complete#' + style + '/' + area);
      await page.locator('main h1').waitFor();
      await see(page.getByRole('navigation').locator('[aria-current="page"]').filter({ hasText: new RegExp('^' + area + '$', 'i') }));
      await layoutFits();
      await shot('design-' + style + '-' + area);
      if (area === 'overview') {
        layouts[style] = await page.locator('main').evaluate((main) => Math.round(main.getBoundingClientRect().left));
      }
    }
  }
  assert.ok(layouts.control > layouts.fintech + 75, 'Both design directions must have distinct navigation composition');
  await page.goto(previewOrigin + '/#fintech/agents');
  await button('Request report').click();
  await see(heading('Jobs'));
  await button('Simulate payment').click();
  await button('Show report').click();
  await see(heading('Report and receipt'));

  await page.goto(origin);
  await see(heading('Research you can verify.'));
  await see(exactText('Simulation'));
  await layoutFits();
  const browse = page.getByRole('link', { name: /Browse agents/ });
  const cta = await browse.evaluate((element) => {
    const style = getComputedStyle(element);
    return { foreground: style.color, background: style.backgroundColor };
  });
  assert.deepEqual(cta, { foreground: 'rgb(255, 254, 250)', background: 'rgb(32, 89, 68)' });
  await shot('app-landing');
  await browse.click();
  await see(heading('Agents'));
  await see(exactText('Simulated ENS identity'));
  await page.getByLabel('Find by ENS name').fill('other.eth');
  await button('Resolve ENS').click();
  await see(exactText('No matching agent'));
  await page.getByLabel('Find by ENS name').fill('research.hiagent.eth');
  await button('Resolve ENS').click();
  await see(exactText('Simulated ENS identity'));
  await shot('app-agents');
  await button('Request report').click();
  await see(heading('Jobs'));
  await see(button('Simulate payment'));
  await button('Simulate payment').click();
  await see(heading('Sources'));
  await see(exactText('Simulated receipt'));
  await page.reload();
  await see(heading('Sources'));
  await see(exactText('Simulated receipt'));
  await shot('app-jobs');

  await page.getByRole('link', { name: 'Governance', exact: true }).click();
  await see(heading('Governance'));
  await page.getByLabel('Proposed deposit in HBAR').fill('5');
  await button('Evaluate proposal').click();
  await see(button('Approve testnet execution'));
  await button('Approve testnet execution').click();
  await button('Simulate execution').click();
  await see(heading('Execution receipt'));
  await shot('app-governance-allowed');

  await page.getByLabel('Proposed deposit in HBAR').fill('25');
  await button('Evaluate proposal').click();
  await see(exactText('No transaction was created.'));
  assert.equal(await button('Simulate execution').count(), 0);
  await shot('app-governance-denied');
  await page.getByRole('link', { name: 'Treasury', exact: true }).click();
  await see(heading('Treasury'));
  await see(exactText('Report payment'));
  await see(exactText('DeFi deposit'));
  await shot('app-treasury');
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await see(heading('Overview'));
  await see(heading('Recent activity'));
  await shot('app-overview');

  await page.setViewportSize({ width: 393, height: 852 });
  for (const area of areas) {
    await page.goto(origin + (area === 'landing' ? '/' : '/' + area));
    await see(page.locator('main h1'));
    await see(exactText('Simulation').or(page.getByText(/Simulation · Sample/)).last());
    await layoutFits();
    await shot('mobile-' + area);
  }
  assert.deepEqual(errors, []);
  // Keep a small visual comparison in the private CI log alongside full screenshots.
  const comparisons = [
    ['design-fintech-landing', 'app-landing', 'design-control-landing'],
    ['design-fintech-jobs', 'app-jobs', 'design-control-jobs'],
  ];
  for (const [index, filenames] of comparisons.entries()) {
    await page.setViewportSize({ width: 1110, height: 330 });
    const panels = await Promise.all(filenames.map(async (name) => {
      const screenshot = await readFile(new URL(name + '.png', results));
      return '<figure><figcaption>' + name + '</figcaption><img src="data:image/png;base64,' + screenshot.toString('base64') + '"></figure>';
    }));
    await page.setContent('<style>body{display:flex;margin:0;background:#fff;gap:8px;font:13px system-ui}figure{margin:0;width:364px}figcaption{padding:5px}img{width:100%;display:block}</style>' + panels.join(''));
    const bytes = await page.screenshot({ type: 'jpeg', quality: 58 });
    for (const chunk of bytes.toString('base64').match(/.{1,120}/g)) console.info('HIAGENT_QA_' + index + ' ' + chunk);
  }
  console.info('Browser acceptance passed: 12 design views at 1440 px, 6 built application pages at desktop and mobile widths, and the complete simulated order and treasury workflow.');
} finally {
  await browser.close();
  previewServer.close();
}
