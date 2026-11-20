import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PW_PACKAGE_JSON || import.meta.url);
const { chromium } = require('playwright');
const native = Boolean(process.env.CDP_URL);
const browser = native ? await chromium.connectOverCDP(process.env.CDP_URL) : await chromium.launch({ channel: 'chrome', headless: true });
const context = native ? browser.contexts()[0] : await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = native ? context.pages()[0] : await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const output = new URL('../.artifacts/mobile-parity/', import.meta.url);
await mkdir(output, { recursive: true });
const origin = process.env.WEB_URL || 'http://127.0.0.1:4173';
const visible = locator => locator.waitFor({ state: 'visible', timeout: 15000 });
const sections = { 'Resumen': 'dashboard', 'Pacientes': 'patients', 'Medicamentos': 'medications', 'Recetas': 'prescriptions', 'Dosis pendientes': 'alerts', 'Historial de tomas': 'history', 'Espacio del paciente': 'paciente/hoy' };
const navLink = name => page.locator(`#main-navigation a:not(.brand)[href="#${sections[name]}"]`);
async function noOverflow() {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'page overflow');
}
async function shot(name) { await noOverflow(); await page.screenshot({ path: fileURLToPath(new URL(`${native ? 'android' : 'browser'}-${name}.png`, output)), fullPage: !native }); }
async function nav(name) {
  await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  await navLink(name).click();
  await visible(page.locator('h1'));
  await noOverflow();
}
async function save(label) {
  await page.getByRole('button', { name: `Guardar ${label}`, exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
}
async function remove(row, label) {
  await row.getByRole('button', { name: `Eliminar ${label}`, exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
}
try {
  if (native) {
    await page.evaluate(() => { location.hash = '#dashboard'; });
    await page.reload();
  }
  if (!native) {
    // Read-only empty fixtures; every mutation below is confined to demo memory.
    await page.route(/http:\/\/(localhost|10\.0\.2\.2):400[12]\//, route => {
      assert.equal(route.request().method(), 'GET', 'demo must never write to the API');
      return route.fulfill({ contentType: 'application/json', body: '[]' });
    });
    await page.goto(origin);
  }
  await visible(page.getByRole('button', { name: 'Ver ejemplo', exact: true }));
  await page.getByRole('button', { name: 'Ver ejemplo', exact: true }).click();
  await visible(page.getByText('Vista de ejemplo. Los pacientes y registros son ficticios.'));
  await shot('resumen');
  await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  for (const name of ['Resumen', 'Pacientes', 'Medicamentos', 'Recetas', 'Dosis pendientes', 'Historial de tomas', 'Espacio del paciente']) {
    await visible(navLink(name));
  }
  await shot('menu');
  await page.getByRole('button', { name: 'Cerrar menú', exact: true }).click();
  await nav('Pacientes');
  await page.getByRole('button', { name: 'Nuevo paciente', exact: true }).click();
  await page.getByLabel('Nombre completo').fill('Prueba móvil');
  await page.getByLabel('Teléfono o correo de contacto').fill('movil@example.test');
  await save('paciente');
  let row = page.getByRole('row').filter({ hasText: 'Prueba móvil' });
  await row.getByRole('button', { name: 'Editar paciente' }).click();
  await page.getByLabel('Nombre completo').fill('Prueba móvil editada');
  await save('paciente');
  await row.locator('.person-cell').click();
  await visible(page.getByRole('heading', { name: 'Ficha del paciente' }));
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('textbox', { name: 'Buscar en Pacientes' }).fill('Prueba móvil editada');
  assert.equal(await page.locator('tbody tr').count(), 1);
  await shot('pacientes');
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  await nav('Medicamentos');
  await page.getByRole('button', { name: 'Nuevo medicamento', exact: true }).click();
  await page.getByLabel('Nombre del medicamento').fill('Medicamento ficticio móvil');
  await page.getByLabel('Concentración', { exact: true }).fill('100');
  await page.getByLabel('Existencias (unidades)', { exact: true }).fill('20');
  await save('medicamento');
  row = page.getByRole('row').filter({ hasText: 'Medicamento ficticio móvil' });
  await row.getByRole('button', { name: 'Editar medicamento' }).click();
  await page.getByLabel('Existencias (unidades)', { exact: true }).fill('9');
  await save('medicamento');
  await page.getByLabel('Filtrar registros').selectOption('low');
  await visible(row);
  await nav('Recetas');
  await page.getByRole('button', { name: 'Nueva receta', exact: true }).click();
  await page.getByRole('combobox', { name: /^Paciente/ }).selectOption({ label: 'Prueba móvil editada' });
  const medicine = await page.getByRole('combobox', { name: /^Medicamento/ }).locator('option').filter({ hasText: 'Medicamento ficticio móvil' }).getAttribute('value');
  await page.getByRole('combobox', { name: /^Medicamento/ }).selectOption(medicine);
  await page.getByLabel('Dosis prescrita').fill('Dosis ficticia de prueba');
  await page.getByLabel('Fecha y hora de inicio').fill('2030-01-01T09:00');
  await shot('formulario-receta');
  await save('receta');
  row = page.getByRole('row').filter({ hasText: 'Prueba móvil editada' });
  await row.getByRole('button', { name: 'Editar receta' }).click();
  await page.getByLabel('Intervalo (horas)').fill('12');
  await save('receta');
  assert((await row.innerText()).includes('Cada 12 h'));
  await remove(row, 'receta');
  await nav('Pacientes');
  await remove(page.getByRole('row').filter({ hasText: 'Prueba móvil editada' }), 'paciente');
  await nav('Medicamentos');
  await remove(page.getByRole('row').filter({ hasText: 'Medicamento ficticio móvil' }), 'medicamento');
  await nav('Dosis pendientes');
  await page.getByRole('button', { name: 'Recordar', exact: true }).first().click();
  await visible(page.getByText(/Último recordatorio/).first());
  for (const status of ['Tomada', 'Omitida']) {
    await page.getByRole('button', { name: status, exact: true }).first().click();
    await page.getByRole('button', { name: 'Confirmar registro' }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  }
  await nav('Historial de tomas');
  await page.getByLabel('Filtrar registros').selectOption('taken');
  assert((await page.locator('tbody').innerText()).includes('Tomada'));
  assert(!(await page.locator('tbody').innerText()).includes('Omitida'));
  if (!native) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'historial-ejemplo.csv');
    await download.saveAs(fileURLToPath(new URL('historial-ejemplo.csv', output)));
  }
  await shot('historial');
  await nav('Espacio del paciente');
  await page.getByRole('button', { name: 'Ver ejemplo', exact: true }).click();
  for (const name of ['Mis dosis', 'Mis tratamientos', 'Mi historial', 'Mi perfil']) {
    await page.getByRole('navigation', { name: 'Espacio del paciente' }).getByRole('link', { name, exact: true }).click();
    await noOverflow();
  }
  await shot('perfil-paciente');
  await page.getByRole('link', { name: 'Administración', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Resumen de seguimiento' }));
  if (!native) {
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await page.getByRole('button', { name: 'Ver ejemplo', exact: true }).click();
      await shot(`resumen-${width}`);
      await page.getByRole('button', { name: 'Mis datos', exact: true }).click();
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS: all seven sections, patient/medicine/prescription CRUD, search, filters, reminder, taken/omitted doses, patient views, responsive layout' + (native ? ' in Android WebView.' : ', browser CSV.'));
} finally { await browser.close(); }

