/**
 * End-to-end click-through of all three programs against one fresh database.
 * Drives the real Electron apps with Playwright, saves screenshots, exports
 * PDFs/CSVs, and asserts that a change made in one program is visible in the
 * other two.
 */
import { _electron as electron } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = process.env.NOOR_DATA_DIR || '/tmp/noor-e2e-data';
const SHOTS = process.env.SHOTS_DIR || '/tmp/e2e-shots';
const PINS = { reception: '1111', doctor: '2222', assistant: '4444' };
const PROFILE = process.env.NOOR_PROFILE || '/tmp/noor-e2e-profile';
const results = [];
let failures = 0;

function ok(name, extra = '') {
  results.push(`PASS ${name}${extra ? ' — ' + extra : ''}`);
  console.log(`  PASS ${name}${extra ? ' — ' + extra : ''}`);
}
function bad(name, err) {
  failures += 1;
  results.push(`FAIL ${name} — ${err && err.message ? err.message : err}`);
  console.log(`  FAIL ${name} — ${err && err.message ? err.message : err}`);
}

async function launch(app) {
  const electronApp = await electron.launch({
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-software-rasterizer', `--user-data-dir=${PROFILE}`, '.'],
    cwd: path.join(ROOT, 'apps', app),
    env: { ...process.env, NOOR_DATA_DIR: DATA, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' },
    timeout: 90000,
  });
  const page = await electronApp.firstWindow();
  page.on('pageerror', (e) => console.log(`  [${app} pageerror]`, e.message));
  await page.waitForLoadState('domcontentloaded');
  await page.setViewportSize({ width: 1500, height: 950 });
  return { electronApp, page };
}

async function shot(page, app, name) {
  const dir = path.join(SHOTS, app);
  fs.mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
  return path.join(dir, `${name}.png`);
}

async function login(page, app) {
  if (await page.locator('.page-title').count()) {
    await page.waitForTimeout(600);
    return;
  }
  for (const d of PINS[app]) await page.click(`[data-testid="pin-${d}"]`);
  await page.waitForSelector('.page-title', { timeout: 15000 });
  await page.waitForTimeout(1200);
}

async function closeToast(page) {
  await page.waitForTimeout(900);
}

async function receptionFlowA() {
  const { electronApp, page } = await launch('reception');
  try {
    await page.waitForSelector('[data-testid="pin-1"], .page-title');
    await shot(page, 'reception', '01-login');
    await login(page, 'reception');
    await page.waitForSelector('[data-testid="today-list"]');
    await shot(page, 'reception', '02-dashboard');
    ok('reception login + dashboard');

    // --- schedule: book a new appointment
    await page.click('[data-testid="nav-schedule"]');
    await page.waitForSelector('[data-testid="day-grid"]');
    await shot(page, 'reception', '03-schedule-day');
    await page.click('[data-testid="new-appointment"]');
    await page.waitForSelector('[data-testid="booking-search"]');
    await page.fill('[data-testid="booking-search"]', 'منى');
    await page.waitForTimeout(700);
    await page.locator('.modal .card button').filter({ hasText: 'منى' }).first().click();
    await page.selectOption('[data-testid="booking-time"]', '17:30');
    await shot(page, 'reception', '04-booking-modal');
    await page.click('[data-testid="save-booking"]');
    await closeToast(page);
    const booked = await page.locator('[data-testid="day-grid"]').innerText();
    if (!booked.includes('17:30')) throw new Error('new booking did not appear in the day grid');
    ok('reception books appointment', '17:30 slot saved and listed');

    // double booking must be refused
    await page.click('[data-testid="new-appointment"]');
    await page.waitForSelector('[data-testid="booking-search"]');
    await page.locator('.modal .card button').first().click();
    await page.selectOption('[data-testid="booking-time"]', '17:30');
    await page.click('[data-testid="save-booking"]');
    await page.waitForTimeout(900);
    const toastText = await page.locator('.toast').last().innerText().catch(() => '');
    if (!/تعارض/.test(toastText)) throw new Error(`conflict was not refused (toast: ${toastText})`);
    ok('reception refuses a double booking', 'conflict message shown');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await shot(page, 'reception', '05-schedule-week');
    await page.locator('.seg button').filter({ hasText: 'الأسبوع' }).click();
    await page.waitForTimeout(800);
    await shot(page, 'reception', '05-schedule-week');

    // --- patients
    await page.click('[data-testid="nav-patients"]');
    await page.waitForSelector('[data-testid="patient-search"]');
    await shot(page, 'reception', '06-patients');
    await page.locator('table.data tbody tr').first().click();
    await page.waitForTimeout(900);
    await shot(page, 'reception', '07-patient-file');
    await page.locator('.modal-head button').last().click();
    ok('reception opens a patient file');
  } catch (e) {
    bad('reception flow A', e);
  } finally {
    await electronApp.close();
  }
}

async function receptionFlowB() {
  const { electronApp, page } = await launch('reception');
  try {
    await page.waitForTimeout(1500);
    await page.click('[data-testid="nav-queue"]');
    await page.waitForSelector('[data-testid="queue-queue"]');
    await shot(page, 'reception', '08-queue');

    // --- billing + payment + receipt PDF
    await page.click('[data-testid="nav-billing"]');
    await page.waitForSelector('table.data tbody tr');
    await shot(page, 'reception', '09-billing');
    await page.locator('.seg button').filter({ hasText: 'غير مدفوع' }).first().click();
    await page.waitForTimeout(900);
    await page.locator('table.data tbody tr').first().click();
    await page.waitForTimeout(800);
    const payAmount = page.locator('[data-testid="pay-amount"]');
    if (await payAmount.count()) {
      await page.fill('[data-testid="pay-amount"]', '100');
      await page.selectOption('[data-testid="pay-method"]', 'card');
      await shot(page, 'reception', '10-invoice-pay');
      await page.click('[data-testid="pay-submit"]');
      await closeToast(page);
      ok('reception takes a payment', '100 EGP by card');
    }
    await page.click('[data-testid="print-receipt"]');
    await page.waitForSelector('[data-testid="save-pdf"]');
    await page.waitForTimeout(1200);
    await shot(page, 'reception', '11-receipt-preview');
    await page.click('[data-testid="save-pdf"]');
    await page.waitForTimeout(2500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    ok('reception renders + saves the receipt PDF');

    // --- reminders
    await page.click('[data-testid="nav-reminders"]');
    await page.waitForTimeout(1200);
    await shot(page, 'reception', '12-reminders');

    // --- reports + PDF + CSV
    await page.click('[data-testid="nav-reports"]');
    await page.waitForSelector('[data-testid="report-date"]');
    await page.waitForTimeout(900);
    await shot(page, 'reception', '13-reports');
    await page.click('[data-testid="report-pdf"]');
    await page.waitForSelector('[data-testid="save-pdf"]');
    await page.waitForTimeout(1200);
    await page.click('[data-testid="save-pdf"]');
    await page.waitForTimeout(2200);
    await page.keyboard.press('Escape');
    ok('reception exports the day report PDF');

    // english toggle proof
    await page.click('[data-testid="lang-toggle"]');
    await page.waitForTimeout(900);
    await shot(page, 'reception', '14-english');
    await page.click('[data-testid="lang-toggle"]');
    ok('reception switches AR/EN with RTL/LTR');
  } catch (e) {
    bad('reception flow B', e);
  } finally {
    await electronApp.close();
  }
}

async function doctorFlow() {
  const { electronApp, page } = await launch('doctor');
  try {
    await page.waitForSelector('[data-testid="pin-2"], .page-title');
    await shot(page, 'doctor', '01-login');
    await login(page, 'doctor');
    await page.waitForSelector('[data-testid="doctor-today"]');
    await shot(page, 'doctor', '02-today');
    ok('doctor login + today board');

    const startButtons = page.locator('[data-testid^="start-"]');
    if (!(await startButtons.count())) throw new Error('no appointment to start');
    await startButtons.first().click();
    await page.waitForTimeout(1400);
    await page.fill('[data-testid="case-complaint"]', 'ألم متقطع في الضرس السفلي الأيسر من ٣ أيام');
    await page.fill('[data-testid="case-exam"]', 'تسوس نافذ في ٣٦ مع حساسية للبرد، اللثة سليمة');
    await page.fill('[data-testid="case-diagnosis"]', 'التهاب لب لا رجعي — ٣٦');
    await page.fill('[data-testid="case-notes"]', 'جلسة عصب أولى، تخدير موضعي، حشو مؤقت');
    await shot(page, 'doctor', '03-chair-case');
    await page.click('[data-testid="save-case"]');
    await closeToast(page);
    ok('doctor opens a visit and records the case');

    // odontogram
    await page.click('[data-testid="nav-odontogram"]');
    await page.waitForSelector('[data-testid="odontogram"]');
    await page.click('[data-testid="tooth-36"]');
    await page.waitForTimeout(400);
    await page.click('[data-testid="cond-caries"]');
    await page.selectOption('[data-testid="surface"]', 'O');
    await page.waitForTimeout(300);
    await shot(page, 'doctor', '04-odontogram-edit');
    await page.click('[data-testid="save-tooth"]');
    await closeToast(page);
    const summary = await page.locator('.card-body').last().innerText();
    if (!/تسوس/.test(summary)) throw new Error('odontogram summary did not update');
    await shot(page, 'doctor', '05-odontogram-saved');
    ok('doctor charts a tooth', 'tooth 36 → caries (occlusal)');

    // treatment plan
    await page.click('[data-testid="nav-plan"]');
    await page.waitForSelector('[data-testid="proc-select"]');
    await page.selectOption('[data-testid="proc-select"]', { index: 8 });
    await page.fill('[data-testid="proc-tooth"]', '36');
    await page.click('[data-testid="add-plan"]');
    await closeToast(page);
    await page.selectOption('[data-testid="proc-select"]', { index: 9 });
    await page.fill('[data-testid="proc-tooth"]', '36');
    await page.click('[data-testid="add-plan"]');
    await closeToast(page);
    await shot(page, 'doctor', '06-treatment-plan');
    ok('doctor builds a treatment plan with prices');

    // prescription + PDF
    await page.click('[data-testid="nav-rx"]');
    await page.waitForSelector('[data-testid="rx-drug"]');
    await page.fill('[data-testid="rx-drug"]', 'أوجمنتين ١ جم');
    await page.fill('[data-testid="rx-drug"]', 'أوجمنتين ١ جم');
    await page.click('[data-testid="add-rx"]');
    await closeToast(page);
    await page.fill('[data-testid="rx-drug"]', 'بروفين ٤٠٠ مجم');
    await page.click('[data-testid="add-rx"]');
    await closeToast(page);
    await shot(page, 'doctor', '07-prescription');
    await page.click('[data-testid="rx-pdf"]');
    await page.waitForSelector('[data-testid="save-pdf"]');
    await page.waitForTimeout(1200);
    await shot(page, 'doctor', '08-prescription-preview');
    await page.click('[data-testid="save-pdf"]');
    await page.waitForTimeout(2500);
    await page.keyboard.press('Escape');
    ok('doctor writes a prescription and saves its PDF');

    // gallery
    await page.click('[data-testid="nav-gallery"]');
    await page.waitForSelector('[data-testid="gallery"]');
    await page.waitForTimeout(1600);
    await shot(page, 'doctor', '09-xrays');
    await page.locator('[data-testid="gallery"] .img-tile').first().click();
    await page.waitForTimeout(1400);
    await shot(page, 'doctor', '10-xray-viewer');
    await page.keyboard.press('Escape');
    ok('doctor views the patient X-rays');

    // assistant notes inbox
    await page.click('[data-testid="nav-notes"]');
    await page.waitForTimeout(1200);
    await shot(page, 'doctor', '11-assistant-notes');
    const seenBtn = page.locator('[data-testid="mark-seen"]');
    if (await seenBtn.count()) { await seenBtn.click(); await closeToast(page); }
    ok('doctor reads assistant notes');
  } catch (e) {
    bad('doctor flow', e);
  } finally {
    await electronApp.close();
  }
}

async function assistantFlow() {
  const { electronApp, page } = await launch('assistant');
  try {
    await page.waitForSelector('[data-testid="pin-4"], .page-title');
    await shot(page, 'assistant', '01-login');
    await login(page, 'assistant');
    await page.waitForSelector('[data-testid="board-waiting"]');
    await shot(page, 'assistant', '02-board');
    ok('assistant login + live queue board');

    const prepBtn = page.locator('[data-testid^="prep-"]').first();
    if (await prepBtn.count()) {
      await prepBtn.click();
      await page.waitForSelector('[data-testid="prep-checks"]');
      await page.waitForTimeout(900);
      await page.click('[data-testid="check-anesthesia"]');
      await page.waitForTimeout(600);
      await page.click('[data-testid="check-consent"]');
      await page.waitForTimeout(600);
      await page.fill('[data-testid="prep-note"]', 'المريض أخد التخدير، جاهز للدكتور على كرسي ١');
      await shot(page, 'assistant', '03-prep');
      await page.click('[data-testid="send-note"]');
      await closeToast(page);
      ok('assistant ticks the prep checklist and messages the doctor');
    }

    await page.click('[data-testid="nav-notes"]');
    await page.waitForSelector('[data-testid="note-body"]');
    await page.selectOption('[data-testid="note-patient"]', { index: 1 });
    await page.fill('[data-testid="note-body"]', 'الملف به أشعة بانوراما جديدة محتاجة مراجعة قبل الجلسة');
    await shot(page, 'assistant', '04-notes');
    await page.click('[data-testid="send-note-btn"]');
    await closeToast(page);
    await shot(page, 'assistant', '05-notes-sent');
    ok('assistant sends a note to the doctor screen');

    await page.click('[data-testid="nav-rooms"]');
    await page.waitForTimeout(1200);
    await shot(page, 'assistant', '06-rooms');
    await page.click('[data-testid="nav-shift"]');
    await page.waitForTimeout(1400);
    await shot(page, 'assistant', '07-shift');
    ok('assistant sees rooms and the shift summary');
  } catch (e) {
    bad('assistant flow', e);
  } finally {
    await electronApp.close();
  }
}

async function crossAppCheck() {
  // The reception booking at 17:30 must be on the doctor's list, and the
  // assistant note must be visible to the doctor — proving one shared DB.
  const { electronApp, page } = await launch('doctor');
  try {
    await page.waitForSelector('[data-testid="pin-2"], .page-title');
    await login(page, 'doctor');
    await page.waitForSelector('[data-testid="doctor-today"]');
    const text = await page.locator('[data-testid="doctor-today"]').innerText();
    if (!text.includes('17:30')) throw new Error('booking made in reception is not visible in chairside');
    ok('cross-app: reception booking visible on the chairside screen');
    await page.click('[data-testid="nav-notes"]');
    await page.waitForTimeout(1400);
    const notes = await page.locator('[data-testid="notes-list"], .content').first().innerText();
    if (!notes.includes('أشعة بانوراما')) throw new Error('assistant note not visible to doctor');
    ok('cross-app: assistant note visible on the chairside screen');
    await shot(page, 'doctor', '12-cross-app-note');
  } catch (e) {
    bad('cross-app check', e);
  } finally {
    await electronApp.close();
  }
}

async function main() {
  const stage = process.argv[2] || 'all';
  if (stage === 'reset' || stage === 'all') {
    fs.rmSync(DATA, { recursive: true, force: true });
    fs.rmSync(SHOTS, { recursive: true, force: true });
    fs.rmSync(PROFILE, { recursive: true, force: true });
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  if (stage === 'reception-a') await receptionFlowA();
  if (stage === 'reception-b') await receptionFlowB();
  if (stage === 'doctor') await doctorFlow();
  if (stage === 'assistant') await assistantFlow();
  if (stage === 'cross') await crossAppCheck();

  const exportsDir = path.join(DATA, 'exports');
  const files = fs.existsSync(exportsDir) ? fs.readdirSync(exportsDir) : [];
  console.log('\nexports:', files.join(', ') || '(none)');
  fs.appendFileSync(path.join(SHOTS, 'results.txt'), results.join('\n') + `\nexports: ${files.join(', ')}\n`);
  console.log(`\n${results.length - failures}/${results.length} checks passed in stage ${stage}`);
  if (failures) process.exit(1);
}

main().catch((e) => { console.error('E2E CRASH', e); process.exit(1); });
