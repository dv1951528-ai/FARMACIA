import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const require = createRequire(process.env.PLAYWRIGHT_PACKAGE || import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const origin = process.env.WEB_URL || 'http://127.0.0.1:4173';
const output = new URL('../.artifacts/patient-qa/', import.meta.url);
await mkdir(output, { recursive: true });
const patients = [{ id: 'a', name: 'Paciente de prueba A', contact: 'a@example.com' }, { id: 'b', name: 'Paciente de prueba B', contact: 'b@example.com' }];
const medications = [{ id: 'm-a', name: 'Medicamento de prueba A', stock: 20 }, { id: 'm-b', name: 'Medicamento de prueba B', stock: 30 }];
const start = new Date(Date.now() - 3600000).toISOString();
const prescriptions = patients.map((person) => ({ id: `rx-${person.id}`, patientId: person.id, medicationId: `m-${person.id}`, dose: 'Dosis de prueba', frequencyHours: 8, startDate: start }));
const records = [];
let failPost = true;
let failLoad = false;
let emptyPatients = false;
let posts = 0;
const requests = [];
await page.route(/http:\/\/localhost:400[12]\//, async (route) => {
  const request = route.request();
  const url = new URL(request.url());
  requests.push(url.pathname + url.search);
  const id = url.searchParams.get('patientId');
  const scoped = id === null ? prescriptions : prescriptions.filter((rx) => rx.patientId === id);
  let body;
  let status = 200;
  if (url.pathname === '/patients') body = emptyPatients ? [] : patients;
  else if (url.pathname === '/prescriptions') body = scoped;
  else if (url.pathname === '/medications') body = medications;
  else if (url.pathname.startsWith('/medications/')) body = medications.find((item) => item.id === url.pathname.split('/')[2]);
  else if (url.pathname === '/alerts/due') body = scoped.filter((rx) => !records.some((record) => record.prescriptionId === rx.id)).map((rx) => ({ patientId: rx.patientId, prescriptionId: rx.id, scheduledAt: start, medicationName: medications.find((item) => item.id === rx.medicationId).name, dose: rx.dose }));
  else if (url.pathname === '/adherence' && request.method() === 'POST') {
    posts++;
    if (failPost) { status = 503; body = { message: 'Fallo simulado de guardado' }; }
    else { body = { ...request.postDataJSON(), id: `record-${posts}`, registeredAt: new Date().toISOString() }; records.push(body); status = 201; }
  } else if (url.pathname === '/adherence') body = records.filter((record) => scoped.some((rx) => rx.id === record.prescriptionId));
  else throw new Error(`Unexpected API route ${url}`);
  if (failLoad && request.method() === 'GET' && url.pathname !== '/patients') { status = 503; body = { message: 'Fallo simulado de carga' }; }
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
});

async function visible(locator) { await locator.waitFor({ state: 'visible', timeout: 10000 }); }
async function noOverflow() {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'horizontal overflow');
}
async function shot(name) { await noOverflow(); await page.screenshot({ path: new URL(name, output).pathname.replace(/^\/(?=[A-Za-z]:)/, ''), fullPage: true }); }

try {
  await page.goto(`${origin}/#paciente/hoy`);
  await visible(page.getByText('Selecciona un paciente para comenzar', { exact: true }));
  await page.getByLabel('Paciente de prueba', { exact: true }).selectOption('a');
  await visible(page.getByRole('button', { name: 'La tomé', exact: true }));
  assert(!await page.getByRole('main').innerText().then((text) => text.includes('Medicamento de prueba B')));
  await shot('desktop-doses.png');
  await page.getByRole('button', { name: 'La tomé', exact: true }).click();
  await page.getByLabel('Nota opcional').fill('Nota de aceptación');
  await page.getByRole('button', { name: 'Confirmar registro' }).click();
  await visible(page.getByRole('alert').getByText('Fallo simulado de guardado'));
  assert.equal(records.length, 0);
  assert(await page.getByRole('dialog').isVisible());
  failPost = false;
  await page.getByRole('button', { name: 'Confirmar registro' }).click();
  await visible(page.getByText('Dosis registrada como tomada.', { exact: true }));
  assert.equal(records.length, 1);
  await visible(page.getByRole('heading', { name: 'Sin dosis pendientes de confirmar' }));
  await page.getByRole('link', { name: 'Mi historial', exact: true }).click();
  await visible(page.getByText('Nota de aceptación'));
  await page.getByRole('combobox', { name: /^Estado/ }).selectOption('ignored');
  await visible(page.getByText('Sin registros para estos filtros'));
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await visible(page.getByText('Nota de aceptación'));
  await page.getByPlaceholder('Buscar medicamento').fill('inexistente');
  await visible(page.getByText('Sin registros para estos filtros'));
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel('Fecha de dosis').fill('2000-01-01');
  await visible(page.getByText('Sin registros para estos filtros'));
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel('Paciente de prueba', { exact: true }).selectOption('b');
  await visible(page.getByRole('heading', { name: 'Aún no has registrado dosis' }));
  assert.equal(await page.getByText('Nota de aceptación').count(), 0);
  await page.getByRole('link', { name: 'Mis dosis', exact: true }).click();
  await page.getByRole('button', { name: 'No la tomé', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar registro' }).click();
  await visible(page.getByText('Dosis registrada como omitida.', { exact: true }));
  assert.equal(records[1].status, 'ignored');
  assert(requests.includes('/prescriptions?patientId=b'));
  assert(requests.includes('/adherence?patientId=b'));
  failLoad = true;
  await page.getByRole('button', { name: 'Actualizar mis datos' }).click();
  await visible(page.getByText('Fallo simulado de carga'));
  failLoad = false;
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Sin dosis pendientes de confirmar' }));
  await page.getByLabel('Paciente de prueba', { exact: true }).selectOption('a');
  await visible(page.getByRole('heading', { name: 'Sin dosis pendientes de confirmar' }));
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, name] of [['hoy', 'Mis dosis'], ['tratamientos', 'Mis tratamientos'], ['historial', 'Mi historial'], ['perfil', 'Mi perfil']]) {
      await page.getByRole('navigation', { name: 'Espacio del paciente' }).getByRole('link', { name, exact: true }).click();
      await visible(page.getByRole('heading', { name, exact: true, level: 1 }));
      await shot(`${width}-${route}.png`);
    }
  }
  await page.getByRole('button', { name: 'Ver ejemplo', exact: true }).click();
  await page.getByRole('link', { name: 'Mis dosis', exact: true }).click();
  await visible(page.getByRole('button', { name: 'La tomé', exact: true }));
  await page.getByRole('button', { name: 'La tomé', exact: true }).click();
  await shot('320-confirmation.png');
  const before = posts;
  await page.getByRole('button', { name: 'Confirmar registro' }).click();
  await visible(page.getByText('Dosis registrada como tomada.', { exact: true }));
  assert.equal(posts, before, 'Demo must not post to the API');
  await page.getByRole('button', { name: 'Salir del ejemplo' }).click();
  await visible(page.getByText('Selecciona un paciente para comenzar', { exact: true }));
  await page.getByRole('link', { name: 'Administración', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Resumen de seguimiento', exact: true, level: 1 }));
  await noOverflow();
  emptyPatients = true;
  await page.goto(`${origin}/#paciente/hoy`);
  await visible(page.getByText('Todavía no hay pacientes registrados'));
  assert.deepEqual(errors, []);
  console.log('PASS: scoped views, successful/failed/ignored doses, history filters, profile changes, refresh recovery, demo isolation, empty state, admin route and 3 viewport sizes.');
  console.log(`Screenshots: ${output.pathname}`);
} finally {
  await browser.close();
}
