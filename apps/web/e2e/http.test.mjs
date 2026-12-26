// Drives the built website the way a browser without JavaScript does: load a page, fill its form,
// post it. Needs the built API and website and a local database (see README).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import { authenticatorCode, mailedCode } from './codes.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const owner =
  process.env.TEST_MIGRATION_DATABASE_URL ??
  'postgres://doctorone_owner:local-only@127.0.0.1:5432/doctorone_test';
const appUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://app_user:local-only@127.0.0.1:5432/doctorone_test';
const WEB = 'http://127.0.0.1:3200';
const password = `test-only-${randomUUID()}`;
const reviewerEmail = `reviewer-${randomUUID()}@example.test`;
const children = [];
let apiLog = '';
const mailDir = mkdtempSync(path.join(tmpdir(), 'doctorone-mail-'));

const env = { ...process.env, MIGRATION_DATABASE_URL: owner, DATABASE_URL: appUrl };
// What a browser sends with a form posted from a page under `Referrer-Policy: no-referrer`.
const BROWSER_FORM = { origin: 'null', 'sec-fetch-site': 'same-origin' };

async function until(url) {
  for (let i = 0; i < 100; i += 1) {
    if (
      await fetch(url).then(
        (r) => r.ok,
        () => false,
      )
    )
      return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} did not start`);
}

before(async () => {
  execFileSync(process.execPath, [here('../../../scripts/db-reset-local.mjs')], { env });
  execFileSync(process.execPath, [here('../../../scripts/create-reviewer.mjs')], {
    env: { ...env, REVIEWER_EMAIL: reviewerEmail, REVIEWER_PASSWORD: password },
  });
  const api = spawn(process.execPath, [here('../../api/dist/main.js')], {
    env: {
      ...env,
      PORT: '3201',
      ALLOW_SYNTHETIC: 'true',
      RATE_LIMIT: 'off',
      MAIL_SINK_DIR: mailDir,
    },
  });
  api.stdout.on('data', (d) => (apiLog += d));
  const web = spawn(
    process.execPath,
    [here('../node_modules/next/dist/bin/next'), 'start', '-p', '3200', '-H', '127.0.0.1'],
    {
      cwd: here('..'),
      env: { ...env, API_URL: 'http://127.0.0.1:3201', INSECURE_COOKIES: 'true' },
      stdio: 'ignore',
    },
  );
  children.push(api, web);
  await until('http://127.0.0.1:3201/v1/health');
  await until(`${WEB}/en/about`);
});
after(() => {
  children.forEach((c) => c.kill());
  rmSync(mailDir, { recursive: true, force: true });
});

function person() {
  const jar = new Map();
  const request = async (url, init = {}) => {
    const response = await fetch(new URL(url, WEB), {
      redirect: 'manual',
      ...init,
      headers: {
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...init.headers,
      },
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const [name, ...value] = pair.split('=');
      if (value.join('=')) jar.set(name, value.join('='));
      else jar.delete(name);
    }
    return response;
  };
  const page = async (url) => {
    let response = await request(url);
    while (response.status >= 300 && response.status < 400) {
      url = response.headers.get('location');
      response = await request(url);
    }
    const html = await response.text();
    return { url, status: response.status, headers: response.headers, html, root: parse(html) };
  };
  /** Submits the form holding the button with this text, keeping its hidden fields. */
  const submit = async (from, buttonText, fields = {}, match = () => true) => {
    const form = from.root
      .querySelectorAll('form')
      .filter(match)
      .find((f) => f.querySelectorAll('button').some((b) => b.text.trim() === buttonText));
    assert.ok(form, `no form with button "${buttonText}" on ${from.url}`);
    const data = new FormData();
    for (const input of form.querySelectorAll('input')) {
      const name = input.getAttribute('name');
      const type = input.getAttribute('type');
      if (!name || name in fields || type === 'checkbox' || type === 'file') continue;
      data.append(name, input.getAttribute('value') ?? '');
    }
    for (const select of form.querySelectorAll('select')) {
      const name = select.getAttribute('name');
      if (name in fields) continue;
      const chosen = select.querySelector('option[selected]') ?? select.querySelector('option');
      data.append(name, chosen?.getAttribute('value') ?? '');
    }
    for (const [name, value] of Object.entries(fields)) {
      for (const v of Array.isArray(value) ? value : [value]) data.append(name, v);
    }
    const response = await request(from.url, {
      method: 'POST',
      body: data,
      headers: BROWSER_FORM,
    });
    if (response.status >= 300 && response.status < 400) {
      return page(response.headers.get('location'));
    }
    const html = await response.text();
    return { url: from.url, status: response.status, html, root: parse(html) };
  };
  /** Creates an account and enters the emailed code. */
  const signUp = async (email, role) => {
    const account = await submit(await page('/en/account'), 'Create account', {
      email,
      password,
      role,
      adult: 'on',
    });
    assert.match(account.html, /Verify your email/);
    return submit(account, 'Verify email', { code: mailedCode(mailDir, email) });
  };
  return { page, submit, request, signUp };
}
const headings = (p) => p.root.querySelectorAll('h3').map((h) => h.text);

test('every public page shows 112, its language and safe headers', async () => {
  const guest = person();
  for (const locale of ['en', 'hi']) {
    for (const route of ['', '/health', '/about', '/account']) {
      const p = await guest.page(`/${locale}${route}`);
      assert.equal(p.status, 200, p.url);
      assert.ok(p.root.querySelector('a[href="tel:112"]'), `112 missing on ${p.url}`);
      assert.equal(p.root.querySelector('html').getAttribute('lang'), `${locale}-IN`);
      assert.equal(p.headers.get('referrer-policy'), 'no-referrer');
      assert.match(p.headers.get('content-security-policy'), /default-src 'self'/);
    }
  }
});

test('an unknown address says so and still shows 112, without JavaScript', async () => {
  const guest = person();
  for (const [url, shown] of [
    ['/nowhere', 'This page is not available.'],
    ['/en/nowhere/at/all', 'This page is not available.'],
    ['/hi/health/nowhere', 'यह पेज उपलब्ध नहीं है।'],
  ]) {
    const p = await guest.page(url);
    assert.equal(p.root.querySelector('h1')?.text, shown, url);
    assert.ok(p.root.querySelector('a[href="tel:112"]'), `112 missing on ${url}`);
  }
});

test('guest search posts its terms and shows labelled sample results', async () => {
  const guest = person();
  const home = await guest.page('/en');
  const results = await guest.submit(home, 'Search', { query: 'Heart', city: 'lucknow' });
  assert.deepEqual(headings(results), ['Sample Heart Hospital']);
  assert.match(results.html, /Sample data only/);
  assert.match(results.html, /not confirmed/);
  assert.ok(!apiLog.includes('Heart'), 'search term reached the API log');

  const hindi = await guest.submit(await guest.page('/hi'), 'खोजें', { city: 'pune' });
  assert.deepEqual(headings(hindi).sort(), ['नमूना डॉक्टर गामा', 'नमूना शहर अस्पताल'].sort());
});

test('a guest can report a mistake', async () => {
  const guest = person();
  const profile = await guest.page('/en/providers/00000000-0000-4000-8000-000000001001');
  assert.match(profile.html, /Sample Doctor Alpha/);
  const done = await guest.submit(profile, 'Send report', { reason: 'wrong_phone' });
  assert.match(done.html, /A person will review this report/);
  const missing = await guest.page('/en/providers/00000000-0000-4000-8000-000000001011');
  assert.match(missing.html, /This listing is not available/);
});

test('a doctor signs up, a reviewer approves, and the listing is public', async () => {
  const doctor = person();
  const account = await doctor.signUp(`doctor-${randomUUID()}@example.test`, 'doctor');
  assert.match(account.html, /Saved history/);

  let listing = await doctor.page('/en/listing');
  listing = await doctor.submit(
    listing,
    'Send for review',
    {
      type: 'doctor',
      nameEn: 'Web Test Doctor',
      nameHi: 'वेब परीक्षण डॉक्टर',
      addressEn: '5 Test Street',
      addressHi: '5 परीक्षण मार्ग',
      cityCode: 'varanasi',
      cityEn: 'Varanasi',
      cityHi: 'वाराणसी',
      lat: '25.31',
      lng: '82.97',
      languages: ['hi'],
      specialties: ['neurology'],
    },
    (f) => f.querySelector('input[name="nameEn"]'),
  );
  assert.match(listing.html, /Sent for review/);
  listing = await doctor.submit(listing, 'Upload document', {
    document: new File(['%PDF-1.4 sample'], 'proof.pdf', { type: 'application/pdf' }),
  });
  assert.match(listing.html, /up to 1 MB\)(<!-- -->)? ?(<!-- -->)?\((<!-- -->)?1/);

  const reviewer = person();
  let signIn = await reviewer.page('/en/account');
  signIn = await reviewer.submit(signIn, 'Sign in', { email: reviewerEmail, password });
  assert.match(signIn.html, /Second sign-in step/);
  assert.doesNotMatch(signIn.html, /href="\/en\/review"/);
  assert.doesNotMatch((await reviewer.page('/en/review')).html, /Listing requests/);
  let step = await reviewer.submit(signIn, 'Email me a code');
  step = await reviewer.submit(step, 'Set up authenticator', {
    code: mailedCode(mailDir, reviewerEmail),
  });
  const secret = step.root.querySelector('code').text;
  step = await reviewer.submit(step, 'Turn on', { code: authenticatorCode(secret) });
  assert.match(step.html, /Save your recovery codes/);
  assert.match((await reviewer.page('/en/account')).html, /href="\/en\/review"/);
  let review = await reviewer.page('/en/review');
  const documentForm = review.root.querySelector('form[action="/en/review/document"]');
  const body = new FormData();
  for (const input of documentForm.querySelectorAll('input')) {
    body.append(input.getAttribute('name'), input.getAttribute('value'));
  }
  const file = await reviewer.request('/en/review/document', {
    method: 'POST',
    body,
    headers: BROWSER_FORM,
  });
  assert.equal(file.status, 200);
  assert.equal(await file.text(), '%PDF-1.4 sample');
  const foreign = await reviewer.request('/en/review/document', {
    method: 'POST',
    body,
    headers: { origin: 'https://elsewhere.example' },
  });
  assert.equal(foreign.status, 403);

  review = await reviewer.submit(review, 'Approve');
  assert.match(review.html, /Nothing is waiting/);
  const found = await person().submit(await person().page('/en'), 'Search', {
    specialty: 'neurology',
  });
  assert.deepEqual(headings(found), ['Web Test Doctor']);
});

test('a form sent from another site is refused', async () => {
  const guest = person();
  const home = await guest.page('/en');
  const form = home.root.querySelectorAll('form').find((f) => f.querySelector('select'));
  for (const headers of [
    { origin: 'null', 'sec-fetch-site': 'cross-site' },
    { origin: 'https://elsewhere.example', 'sec-fetch-site': 'cross-site' },
    { origin: 'null' },
  ]) {
    const data = new FormData();
    for (const input of form.querySelectorAll('input')) {
      data.append(input.getAttribute('name') ?? '', input.getAttribute('value') ?? '');
    }
    const response = await guest.request('/en', { method: 'POST', body: data, headers });
    assert.ok(response.status >= 400, JSON.stringify(headers));
  }
});

test('a person can turn history on, give access, export and delete', async () => {
  const carer = person();
  const carerEmail = `carer-${randomUUID()}@example.test`;
  await carer.signUp(carerEmail, 'caregiver');
  const patient = person();
  let account = await patient.signUp(`patient-${randomUUID()}@example.test`, 'patient');
  account = await patient.submit(account, 'Turn on');
  assert.match(account.html, /Saving history is on/);
  account = await patient.submit(account, 'Give access', {
    delegateEmail: carerEmail,
    purpose: 'family_support',
    legalBasis: 'consent',
    days: '7',
  });
  assert.match(account.html, new RegExp(carerEmail));
  account = await patient.submit(account, 'Stop access');
  assert.match(account.html, /Stopped/);
  const exported = await patient.request('/en/account/export');
  assert.match(exported.headers.get('content-disposition'), /doctorone-data\.json/);
  account = await patient.submit(account, 'Delete my account', { confirm: 'on' });
  assert.match(account.html, /Create account/);
  assert.equal((await patient.request('/en/account/export')).status, 401);
});
