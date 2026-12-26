import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { authenticatorCode, mailedCode } from './codes.mjs';

const password = `test-only-${randomUUID()}`;
const reviewer = `reviewer-${randomUUID()}@example.test`;
const mailDir = path.join(tmpdir(), 'doctorone-e2e-mail');

const verifyEmail = async (page: Page, email: string) => {
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await page.getByLabel('Six-digit code').fill(mailedCode(mailDir, email));
  await page.getByRole('button', { name: 'Verify email' }).click();
};

const emergency = async (page: Page) => {
  await expect(page.locator('a[href="tel:112"]')).toBeVisible();
};
const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};

test.beforeAll(() => {
  execFileSync(process.execPath, [path.resolve('../../scripts/create-reviewer.mjs')], {
    env: {
      ...process.env,
      MIGRATION_DATABASE_URL: process.env.TEST_MIGRATION_DATABASE_URL,
      REVIEWER_EMAIL: reviewer,
      REVIEWER_PASSWORD: password,
    },
  });
});

test('every public page shows 112 and passes automated accessibility checks', async ({ page }) => {
  for (const locale of ['en', 'hi']) {
    for (const route of ['', '/health', '/about', '/account']) {
      await page.goto(`/${locale}${route}`);
      await emergency(page);
      await expect(page.locator('html')).toHaveAttribute('lang', `${locale}-IN`);
      await accessible(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  }
});

test('guest search never puts terms in a URL, and keeps filters across languages', async ({
  page,
}) => {
  const urls: string[] = [];
  page.on('request', (request) => urls.push(request.url()));
  await page.goto('/en');
  await page.getByLabel('Name of doctor or hospital (optional)').fill('Heart');
  await page.getByLabel('City').selectOption('lucknow');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'Sample Heart Hospital' })).toBeVisible();
  await expect(page.getByText('Sample data only.')).toBeVisible();
  await accessible(page);
  expect(page.url()).toMatch(/\/en$/);
  expect(urls.join(' ')).not.toContain('Heart');

  await page.getByRole('link', { name: 'हिन्दी में देखें' }).click();
  await expect(page.getByLabel('शहर')).toHaveValue('lucknow');

  await page.goto('/en');
  await page.getByRole('button', { name: 'Search' }).click();
  await page
    .getByRole('link', { name: /View details: Sample Heart Hospital|View details/ })
    .first()
    .click();
  await emergency(page);
  await page.getByText('Report a mistake in this listing').click();
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('A person will review this report.')).toBeVisible();
});

test('search works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/en');
  await page.getByLabel('City').selectOption('pune');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'Sample City Hospital' })).toBeVisible();
  expect(page.url()).not.toContain('pune');
  await context.close();
});

test('a doctor signs up, a reviewer approves, and the listing is public', async ({ page }) => {
  const email = `doctor-${randomUUID()}@example.test`;
  const signUp = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create account' }) });
  await page.goto('/en/account');
  await signUp.getByLabel('Email').fill(email);
  await signUp.getByLabel('Password').fill(password);
  await signUp.getByLabel('I am a').selectOption('doctor');
  await signUp.getByLabel('I am 18 or older').check();
  await signUp.getByRole('button', { name: 'Create account' }).click();
  await accessible(page);
  await verifyEmail(page, email);
  await expect(page.getByRole('heading', { name: 'Saved history' })).toBeVisible();
  await accessible(page);

  await page.getByRole('link', { name: 'Your listing' }).click();
  await page.getByLabel('Name (English)').fill('Browser Test Doctor');
  await page.getByLabel('Name (Hindi)').fill('ब्राउज़र परीक्षण डॉक्टर');
  await page.getByLabel('Address (English)').fill('5 Test Street');
  await page.getByLabel('Address (Hindi)').fill('5 परीक्षण मार्ग');
  await page.getByLabel('City code').fill('varanasi');
  await page.getByLabel('City (English)').fill('Varanasi');
  await page.getByLabel('City (Hindi)').fill('वाराणसी');
  await page.getByLabel('Latitude').fill('25.31');
  await page.getByLabel('Longitude').fill('82.97');
  await page.getByRole('group', { name: 'Language spoken' }).getByLabel('Hindi').check();
  await page.getByRole('group', { name: 'Specialty' }).getByLabel('Neurology').check();
  await accessible(page);
  await page.getByRole('button', { name: 'Send for review' }).first().click();
  await expect(page.getByText('Sent for review.')).toBeVisible();
  await page.getByLabel('Proof document').setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 sample'),
  });
  await page.getByRole('button', { name: 'Upload document' }).click();
  await expect(page.getByText('Proof document (PDF, PNG or JPG, up to 1 MB) (1)')).toBeVisible();

  await page.goto('/en/account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  const signIn = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Sign in' }) });
  await signIn.getByLabel('Email').fill(reviewer);
  await signIn.getByLabel('Password').fill(password);
  await signIn.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Second sign-in step' })).toBeVisible();
  await accessible(page);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText('A code was sent to your email.')).toBeVisible();
  await page.getByLabel('Six-digit code').fill(mailedCode(mailDir, reviewer));
  await page.getByRole('button', { name: 'Set up authenticator' }).click();
  await expect(page.getByRole('link', { name: 'Open in authenticator app' })).toBeVisible();
  const secret = await page.locator('main code').innerText();
  await page.getByLabel('Six-digit code').fill(authenticatorCode(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible();
  await accessible(page);
  await page.getByRole('link', { name: 'I have saved them' }).click();
  await page.getByRole('link', { name: 'Review' }).click();
  await accessible(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Open document' }).click();
  expect((await download).suggestedFilename()).toBe('document.pdf');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Nothing is waiting.').first()).toBeVisible();

  await page.goto('/en');
  await page.getByLabel('Specialty').selectOption('neurology');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'Browser Test Doctor' })).toBeVisible();
});

test('a person can give access, export their data and delete the account', async ({ page }) => {
  const signUp = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Create account' }) });
  const email = `patient-${randomUUID()}@example.test`;
  await page.goto('/en/account');
  await signUp.getByLabel('Email').fill(email);
  await signUp.getByLabel('Password').fill(password);
  await signUp.getByLabel('I am 18 or older').check();
  await signUp.getByRole('button', { name: 'Create account' }).click();
  await verifyEmail(page, email);
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('Saving history is on.')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download my data' }).click();
  expect((await download).suggestedFilename()).toBe('doctorone-data.json');
  await page.getByLabel('I understand this cannot be undone').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
