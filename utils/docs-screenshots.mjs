// Capturas de LCA Compare para la documentación, que vive en el repositorio lca-stack:
// las escribe en <DOCS_DIR>/static/img/lca-compare/, con DOCS_DIR por defecto en
// ../lca-stack/docs (un clon de lca-stack junto a este repositorio).
//
// Rehace cada imagen desde la aplicación en marcha, con el mismo encuadre: la vista
// completa o una parte de ella, con los controles que cita el manual señalados con un
// recuadro rojo y un marcador numerado. También
// descarga un informe PDF real y convierte su primera página a PNG, y renderiza el
// esquema ER de utils/docs-er.html.
//
// Requisitos: backend y `pnpm web:dev` arrancados, una cuenta de administrador con
// parcelas y resultados (también como propietario: «Mis parcelas» muestra las suyas),
// y `pdftoppm` (poppler) para el informe. Las capturas de organizaciones necesitan,
// además, que la cuenta administre una organización con algún miembro y tenga alguna
// solicitud de acceso pendiente; si no, se omiten.
//
//   SHOTS_EMAIL=… SHOTS_PASSWORD=… pnpm docs:screenshots [--only=parcela,informe]
//
//   SHOTS_WEB_URL (http://localhost:5173) y SHOTS_API_URL (http://localhost:8000)
//   cambian dónde están la web y la API.
//
// Las capturas de los envíos de LCA-Capture son opcionales y se omiten si falta su
// variable. Las dos llevan el `exportacionId` de un envío que la cuenta pueda ver:
//
//   SHOTS_ENVIO_ETAPAS_LIBRES  envío vigente cuyo resultado tiene etapas libres
//                              (`parcela_etapas_libres`)
//   SHOTS_ENVIO_SUSTITUIDO     envío al que ha sustituido otro posterior de la misma
//                              parcela y campaña (`envio_sustituido`)
//
// Revisa las imágenes antes de publicarlas: muestran los datos de la cuenta usada.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Playwright ya es dependencia del backend (genera los informes en PDF)
const { chromium } = createRequire(join(ROOT, 'apps/server/package.json'))('playwright');

const WEB = process.env.SHOTS_WEB_URL ?? 'http://localhost:5173';
const API = process.env.SHOTS_API_URL ?? 'http://localhost:8000';
const DOCS_DIR = resolve(ROOT, process.env.DOCS_DIR ?? '../lca-stack/docs');
const OUT = join(DOCS_DIR, 'static/img/lca-compare');
if (!existsSync(OUT)) {
  throw new Error(`No existe ${OUT}: clona lca-stack junto a este repositorio o define DOCS_DIR`);
}

const DESKTOP = { width: 1280, height: 720 };
const WIDE = { width: 1440, height: 900 };

/**
 * Imágenes de la documentación. `path` recibe los ids de ejemplo; `prepare` deja la
 * página lista (y coloca los marcadores numerados que cita el manual); `shoot` hace la
 * captura (por defecto, la ventana, o la página entera con `fullPage`). Con
 * `auth: false` la captura se hace sin sesión iniciada.
 */
const SHOTS = [
  // --- Primeros pasos ---
  {
    id: 'inicio',
    auth: false,
    path: () => '/',
    viewport: { width: 1280, height: 700 },
    prepare: async (page) => {
      const nav = page.getByRole('navigation').first();
      await mark(nav.getByRole('link', { name: 'Iniciar sesión' }), 1, { at: 'bottom-left' });
      await mark(nav.getByRole('button', { name: 'Idioma' }), 2, { at: 'bottom-left' });
      await mark([navLink(page, 'Comparador'), navLink(page, 'Estadísticas')], 3, { at: 'bottom-left' });
    },
  },
  {
    id: 'iniciar_sesion',
    auth: false,
    path: () => '/auth/login',
    viewport: { width: 1280, height: 460 },
  },
  {
    id: 'barra_navegacion',
    path: () => '/parcelas',
    viewport: DESKTOP,
    shoot: async (page, file) => {
      const nav = page.getByRole('navigation').first();
      const items = [
        navLink(page, 'Comparador'),
        navLink(page, 'Estadísticas'),
        navLink(page, 'Mis parcelas'),
        navLink(page, 'Organizaciones'),
        nav.getByRole('button', { name: 'Idioma' }),
        nav.getByRole('link', { name: 'Documentación' }),
        nav.getByRole('button', { name: /^Notificaciones/ }),
        nav.getByRole('button', { name: 'Mi cuenta' }),
      ];
      for (const [i, item] of items.entries()) await mark(item, i + 1, { at: 'bottom-left', pad: 2 });
      const box = await nav.boundingBox();
      if (!box) throw new Error('la barra de navegación no está visible');
      await page.screenshot({ path: file, clip: { x: 0, y: 0, width: page.viewportSize().width, height: box.y + box.height + 21 } });
    },
  },
  // --- Mis parcelas ---
  {
    id: 'mis_parcelas',
    path: () => '/parcelas',
    viewport: { width: 1280, height: 670 },
    prepare: async (page) => {
      await mark(page.getByRole('searchbox', { name: 'Buscar parcelas' }), 1);
      await mark(
        [
          page.getByRole('combobox', { name: 'Cultivo actual' }),
          page.getByRole('combobox', { name: 'Municipio' }),
          page.getByText('Solo de referencia', { exact: true }).last(),
        ],
        2,
        { at: 'bottom-left' },
      );
      await mark(page.getByRole('group', { name: 'Vista' }), 3);
      await mark(page.getByRole('combobox', { name: 'Ordenar por' }), 4, { at: 'bottom-left' });
      await mark(page.getByRole('link', { name: /^Abrir la parcela/ }).first(), 5);
    },
  },
  {
    id: 'parcelas_vista_tabla',
    path: () => '/parcelas?vista=tabla',
    viewport: { width: 1280, height: 560 },
    prepare: async (page) => {
      await mark(page.getByRole('group', { name: 'Vista' }), 1);
      await mark(page.getByRole('table').getByRole('row').nth(1), 2);
    },
  },
  {
    id: 'parcelas_vista_mapa',
    path: () => '/parcelas?vista=mapa',
    viewport: { width: 1280, height: 800 },
    fullPage: true,
    prepare: async (page) => {
      await mark(page.getByRole('group', { name: 'Vista' }), 1);
    },
  },
  {
    id: 'parcela_ejemplo',
    path: (d) => d.parcela && `/parcelas/${d.parcela}`,
    viewport: DESKTOP,
    fullPage: true,
    prepare: async (page) => {
      await mark(page.getByRole('button', { name: 'Comparar esta parcela' }), 1);
      await mark(page.getByRole('link', { name: 'Ver impactos' }).first(), 2);
      await mark(cardOf(page, 'Evolución por campaña').getByRole('combobox'), 3);
      await mark(page.getByRole('table').getByRole('link', { name: 'Ver impactos' }), 4);
    },
  },
  {
    id: 'acv_parcela',
    path: (d) => d.resultado && `/resultados/${d.resultado}`,
    viewport: DESKTOP,
    fullPage: true,
    prepare: async (page) => {
      await mark(page.getByRole('button', { name: 'Exportar' }), 1);
      await mark(page.getByRole('columnheader', { name: 'Total' }), 2);
      await mark(page.getByRole('columnheader', { name: 'Reparto por etapa' }), 3);
    },
  },
  // Resultado enviado desde LCA-Capture: las etapas son las del modelo de su cultivo
  {
    id: 'parcela_etapas_libres',
    path: (d) => d.envioEtapasLibres && `/envios/${d.envioEtapasLibres}`,
    viewport: WIDE,
    fullPage: true,
    prepare: async (page) => {
      const fixed = /^(Categoría|Total|Unidad|Reparto por etapa)$/;
      await mark(page.getByRole('list', { name: 'Reparto por etapa' }), 1, { pad: 6 });
      await mark(page.getByRole('columnheader').filter({ hasNotText: fixed }), 2, { at: 'bottom-left' });
    },
  },
  // El enlace de un envío sustituido abre el resultado vigente de su campaña, con un aviso
  {
    id: 'envio_sustituido',
    path: (d) => d.envioSustituido && `/envios/${d.envioSustituido}`,
    viewport: { width: 1280, height: 700 },
    prepare: async (page) => {
      const notice = page.getByText(/^El resultado de este envío se ha sustituido/);
      if (!(await notice.count())) throw new Error('el envío indicado no está sustituido (o la cuenta no puede verlo)');
      // El aviso entero (icono y texto), no solo su texto
      await mark(notice.locator('xpath=../..'));
    },
  },
  // --- Comparador ---
  {
    id: 'comparador_filtros',
    path: () => '/compare',
    viewport: { width: 1280, height: 900 },
    fullPage: true,
    prepare: async (page) => {
      const [reference, target] = await filterCards(page);
      await setCrop(reference, 'Tomate');
      await mark([reference.getByRole('switch', { name: 'Tipo de cultivo' }), reference.getByRole('combobox', { name: 'Tipo de cultivo' })], 1, { pad: 8 });
      await mark(reference.getByRole('button', { name: 'Aplicar filtros' }), 2);
      await mark(target.getByRole('switch', { name: 'Objetivo' }), 3);
    },
  },
  {
    id: 'comparador_resultado',
    path: () => '/compare',
    viewport: { width: 1440, height: 1000 },
    fullPage: true,
    prepare: async (page) => {
      await runComparison(page);
      await mark(page.getByRole('columnheader', { name: 'Diferencia' }), 1);
      await mark(page.getByRole('button', { name: 'Generar informe' }), 2);
      await mark(page.getByRole('button', { name: 'Exportar', exact: true }), 3);
    },
  },
  {
    id: 'informe_acv',
    path: () => '/compare',
    viewport: WIDE,
    prepare: runComparison,
    shoot: shootReport,
  },
  // --- Estadísticas ---
  {
    id: 'estadisticas_resumen',
    path: () => '/estadisticas',
    viewport: DESKTOP,
    shoot: async (page, file) => {
      await mark(
        [
          page.getByRole('combobox', { name: 'Categoría de impacto' }),
          page.getByRole('combobox', { name: 'Cultivo' }),
          page.getByRole('combobox', { name: 'Campaña' }),
        ],
        1,
        { at: 'bottom-left' },
      );
      await mark(['Cambio climático', 'Uso del agua', 'Toxicidad humana (no'].map((name) => page.getByRole('button', { name }).first()), 2, { pad: 2 });
      const ranking = await page.getByRole('heading', { name: 'Ranking de provincias' }).boundingBox();
      if (!ranking) throw new Error('las estadísticas no tienen datos');
      await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: ranking.y - 28 } });
    },
  },
  {
    id: 'estadisticas_rankings',
    path: () => '/estadisticas',
    viewport: DESKTOP,
    shoot: (page, file) =>
      shootUnion(page, file, [cardOf(page, 'Ranking de provincias'), cardOf(page, 'Ranking de poblaciones'), page.getByText(/^Se ocultan/)]),
  },
  {
    id: 'estadisticas_perfil',
    path: () => '/estadisticas',
    viewport: DESKTOP,
    shoot: (page, file) => shootUnion(page, file, [cardOf(page, 'Perfil de impacto'), cardOf(page, 'Mapa de calor por provincia')]),
  },
  // --- Organizaciones ---
  {
    id: 'notificaciones',
    path: () => '/parcelas',
    viewport: { width: 1280, height: 700 },
    prepare: async (page) => {
      const bell = page.getByRole('navigation').first().getByRole('button', { name: /^Notificaciones/ });
      await bell.click();
      const accept = page.getByRole('button', { name: /^Aceptar la campaña/ });
      if (!(await accept.count())) throw new Error('la cuenta no tiene solicitudes de acceso pendientes');
      await mark(bell, 1, { at: 'bottom-left' });
      await mark([accept.first(), page.getByRole('button', { name: /^Rechazar la campaña/ }).first()], 2);
      await mark([page.getByRole('button', { name: /^Rechazar todas/ }).first(), page.getByRole('button', { name: /^Aceptar todas/ }).first()], 3, { at: 'bottom-left' });
    },
  },
  {
    id: 'organizaciones',
    path: () => '/organizaciones',
    viewport: { width: 1280, height: 620 },
    fullPage: true,
    prepare: async (page) => {
      await mark(page.getByRole('button', { name: 'Crear organización' }), 1);
      await mark(page.getByRole('link', { name: /^Abrir el panel de/ }).first(), 2);
      await mark(page.getByRole('region', { name: 'Soy miembro' }).getByRole('article').first(), 3);
    },
  },
  {
    id: 'organizacion_miembros',
    path: (d) => d.organizacion && `/organizaciones/${d.organizacion}`,
    viewport: DESKTOP,
    fullPage: true,
    prepare: async (page) => {
      const member = page.getByRole('tabpanel').getByRole('article').first();
      await mark(page.getByRole('tablist'), 1);
      await mark(page.getByRole('group', { name: 'Mis campañas' }), 2, { pad: 6 });
      await mark(member.getByRole('list', { name: 'Campañas' }), 3, { pad: 6, at: 'bottom-left' });
      await mark(member.getByRole('link', { name: 'Ver parcelas' }), 4);
      await mark(member.getByRole('button', { name: /^Expulsar/ }), 5);
    },
  },
  {
    id: 'organizacion_solicitar',
    path: (d) => d.organizacion && `/organizaciones/${d.organizacion}`,
    viewport: { width: 1280, height: 680 },
    prepare: async (page) => {
      await page.getByRole('tab', { name: 'Solicitar acceso' }).click();
      const panel = page.getByRole('tabpanel');
      const email = panel.getByRole('textbox', { name: 'Email del usuario' });
      await email.fill('nombre@ejemplo.com');
      for (const year of ['2025', '2024']) await panel.getByRole('button', { name: year, exact: true }).click();
      await mark(email, 1, { at: 'top-right' });
      await mark(panel.getByRole('button', { name: /^20\d\d$/ }), 2, { pad: 6, at: 'top-right' });
      await mark(panel.getByRole('button', { name: 'Enviar solicitud' }), 3);
    },
  },
  {
    id: 'comparador_organizacion',
    path: (d) => d.organizacion && '/compare',
    viewport: { width: 1440, height: 1000 },
    fullPage: true,
    prepare: async (page) => {
      const [reference] = await filterCards(page);
      await reference.getByRole('switch', { name: 'Organización' }).check();
      await reference.getByRole('button', { name: 'Aplicar filtros' }).click();
      await page.waitForLoadState('networkidle');
      await mark([reference.getByRole('switch', { name: 'Organización' }), reference.getByRole('combobox', { name: 'Organización' })], 1, { pad: 8 });
      await mark(page.getByRole('button', { name: 'Exportar trazabilidad' }), 2);
    },
  },
  // --- Administración ---
  {
    id: 'panel_admin',
    path: () => '/admin?tab=parcelas',
    viewport: { width: 1280, height: 680 },
    prepare: async (page) => {
      const firstRow = page.getByRole('table').getByRole('row').nth(1);
      await mark(page.getByRole('navigation', { name: 'Panel de administración' }), 1, { pad: 6 });
      await mark(page.getByRole('searchbox'), 2);
      await mark(page.getByRole('button', { name: 'Nueva parcela' }), 3);
      await mark([firstRow.getByRole('button', { name: 'Editar' }), firstRow.getByRole('button', { name: 'Eliminar' })], 4);
    },
  },
  // A 1,5x para que el texto de las tablas se lea nítido al escalar la imagen
  { id: 'esquema-er', scale: 1.5, shoot: shootErDiagram },
];

/** Tarjetas de filtros del comparador: [referencia, objetivo] */
async function filterCards(page) {
  const cards = page.locator('div:has(> input[name="compare-filters"])');
  return [cards.first(), cards.last()];
}

async function setCrop(card, crop) {
  await card.getByRole('switch', { name: 'Tipo de cultivo' }).check();
  await card.getByRole('combobox', { name: 'Tipo de cultivo' }).selectOption({ label: crop });
}

/**
 * Referencia: tomate en las parcelas de referencia; objetivo: todo el tomate. Con ambos
 * conjuntos se ve la comparativa completa
 */
async function runComparison(page) {
  const [reference, target] = await filterCards(page);
  const apply = async (card) => {
    await card.getByRole('button', { name: 'Aplicar filtros' }).click();
    await page.waitForLoadState('networkidle');
  };
  await setCrop(reference, 'Tomate');
  await reference.getByRole('switch', { name: 'Solo parcelas de referencia' }).check();
  await apply(reference);
  await target.getByRole('switch', { name: 'Objetivo' }).check();
  await setCrop(target, 'Tomate');
  await apply(target);
}

const navLink = (page, name) => page.getByRole('navigation').first().getByRole('link', { name, exact: true }).first();

/** Tarjeta que contiene el encabezado indicado */
const cardOf = (page, heading) =>
  page.getByRole('heading', { name: heading }).locator('xpath=ancestor::*[contains(@class, "card")][1]');

/** Rectángulo, en coordenadas de la página, que abarca todos los elementos indicados */
async function unionBox(targets) {
  const rects = [];
  for (const target of [targets].flat()) {
    rects.push(...(await target.evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY };
    }))));
  }
  if (!rects.length) throw new Error('el elemento que se quiere señalar no está en la página');
  return {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

/**
 * Señala uno o varios controles con un recuadro rojo y, si se indica `n`, con un
 * marcador numerado en la esquina `at`. El manual cita esos números en el texto.
 * El recuadro se dibuja sobre la página, sin tocar el control
 */
async function mark(targets, n, { at = 'top-left', pad = 4 } = {}) {
  const first = [targets].flat()[0];
  const box = await unionBox(targets);
  await first.page().evaluate(({ box, n, at, pad }) => {
    const add = (style, text) => {
      const el = document.createElement('div');
      Object.assign(el.style, { position: 'absolute', boxSizing: 'border-box', pointerEvents: 'none', zIndex: '2147483646', ...style });
      if (text) el.textContent = text;
      document.body.append(el);
    };
    const left = box.left - pad;
    const top = box.top - pad;
    const right = box.right + pad;
    const bottom = box.bottom + pad;
    add({ left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px`, border: '3px solid #dc2626', borderRadius: '10px' });
    if (n == null) return;
    const size = 28;
    const x = Math.max(2, (at.endsWith('right') ? right : left) - size / 2);
    const y = Math.max(2, (at.startsWith('bottom') ? bottom : top) - size / 2);
    add(
      {
        left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, borderRadius: '50%',
        background: '#dc2626', color: '#fff', border: '2px solid #fff', boxShadow: '0 1px 4px rgb(0 0 0 / 0.45)',
        font: '700 15px/1 system-ui, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center',
      },
      String(n),
    );
  }, { box, n, at, pad });
}

/** Captura la zona de la página que abarca los elementos indicados, con un margen */
async function shootUnion(page, file, targets, margin = 12) {
  const box = await unionBox(targets);
  const x = Math.max(0, box.left - margin);
  const y = Math.max(0, box.top - margin);
  await page.screenshot({ path: file, fullPage: true, clip: { x, y, width: box.right + margin - x, height: box.bottom + margin - y } });
}

/** Descarga el informe de la comparativa y convierte su primera página a PNG */
async function shootReport(page, file) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 180_000 }),
    page.getByRole('button', { name: 'Generar informe' }).click(),
  ]);
  const dir = mkdtempSync(join(tmpdir(), 'lca-docs-report-'));
  try {
    const pdf = join(dir, 'informe.pdf');
    await download.saveAs(pdf);
    execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', '-singlefile', pdf, file.replace(/\.png$/, '')]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Espera a que los mapas (Leaflet) de la página terminen de cargar sus teselas */
async function waitForMapTiles(page) {
  if (!(await page.locator('.leaflet-container').count())) return;
  await page
    .waitForFunction(() => {
      const tiles = [...document.querySelectorAll('.leaflet-container img.leaflet-tile')];
      return tiles.length > 0 && tiles.every((tile) => tile.complete && tile.classList.contains('leaflet-tile-loaded'));
    }, undefined, { timeout: 20_000 })
    .catch(() => console.warn('  · un mapa no ha terminado de cargar sus teselas'));
  // Las teselas aparecen con un fundido
  await page.waitForTimeout(400);
}

async function shootErDiagram(page, file) {
  await page.setViewportSize({ width: 1800, height: 1400 });
  await page.goto(pathToFileURL(join(ROOT, 'utils/docs-er.html')).href);
  await page.locator('#canvas').screenshot({ path: file });
}

// ---------------------------------------------------------------------------

const only = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',');

async function api(path, token) {
  const res = await fetch(API + path, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) return undefined;
  const body = await res.json();
  return body.data ?? body;
}

async function login() {
  const { SHOTS_EMAIL: email, SHOTS_PASSWORD: password } = process.env;
  if (!email || !password) throw new Error('Faltan SHOTS_EMAIL y SHOTS_PASSWORD (una cuenta de administrador)');
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`No se pudo iniciar sesión en ${API} (${res.status})`);
  const body = await res.json();
  return (body.data ?? body).accessToken;
}

/** Primera parcela propia con un resultado de impacto */
async function sampleIds(token) {
  for (const parcela of (await api('/parcela', token)) ?? []) {
    const cultivo = (await api(`/parcela/${parcela.id}`, token))?.cultivos?.find((c) => c.idResultadoImpacto);
    if (cultivo) return { parcela: parcela.id, resultado: cultivo.idResultadoImpacto };
  }
  return {};
}

/** Primera organización que administra la cuenta y que ya tiene miembros */
async function sampleOrganizacion(token) {
  const administradas = (await api('/organizaciones', token))?.administradas ?? [];
  return administradas.find((o) => o.numMiembros > 0)?.id;
}

const token = await login();
const ids = {
  ...(await sampleIds(token)),
  organizacion: await sampleOrganizacion(token),
  envioEtapasLibres: process.env.SHOTS_ENVIO_ETAPAS_LIBRES,
  envioSustituido: process.env.SHOTS_ENVIO_SUSTITUIDO,
};
const browser = await chromium.launch();
let failed = 0;
try {
  for (const shot of SHOTS) {
    if (only && !only.includes(shot.id)) continue;
    const file = join(OUT, `${shot.id}.png`);
    const context = await browser.newContext({
      viewport: shot.viewport ?? DESKTOP,
      deviceScaleFactor: shot.scale ?? 1,
      locale: 'es-ES',
      acceptDownloads: true,
    });
    await context.addInitScript((t) => {
      localStorage.setItem('lca-compare-language', 'es');
      if (t) localStorage.setItem('token', t);
    }, shot.auth === false ? null : token);
    const page = await context.newPage();
    try {
      if (shot.path) {
        const path = shot.path(ids);
        if (!path) {
          console.warn(`  · ${shot.id}: la cuenta no tiene los datos de ejemplo necesarios, se omite`);
          continue;
        }
        await page.goto(WEB + path);
        await page.waitForLoadState('networkidle');
        // Gráficas, mapas y esqueletos terminan de pintarse después de la última petición
        await page.waitForTimeout(1500);
        await waitForMapTiles(page);
        if (shot.prepare) {
          await shot.prepare(page);
          await page.waitForTimeout(500);
        }
      }
      await (shot.shoot ? shot.shoot(page, file) : page.screenshot({ path: file, fullPage: shot.fullPage ?? false }));
      console.log(`  ${shot.id}.png`);
    } catch (error) {
      failed++;
      console.warn(`  ✗ ${shot.id}: ${error.message.split('\n')[0]}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
