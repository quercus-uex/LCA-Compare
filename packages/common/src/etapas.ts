import type { ResultadoImpactoItemDto } from './api.js';
import { IMPACT_KEYS, type ImpactKey } from './impact.js';

/**
 * Etapas libres de un resultado de impacto.
 *
 * `ResultadoImpacto.datos` se guarda en dos formas:
 *
 * - **v1** (`POST /capture`, LCA-Bridge v1): cinco listas fijas
 *   (`impacto_fertilizantes`, `impacto_manejo_cultivo`, `impacto_pesticidas`,
 *   `impacto_sistema_riego` e `impacto_total`).
 * - **v2** (`PUT /ingesta/capture/:exportacionId`, desde LCA-Capture): el
 *   resultado de Bridge, con `categorias` (una por etapa del modelo ACV, con
 *   clave y nombre libres) y `total`.
 *
 * Todo lo que lee `datos` pasa por `leerImpacto`, que devuelve la forma común:
 * lista de etapas + total. Los datos guardados no se migran: el v1 se
 * convierte al leer.
 */

/** Una etapa del resultado: clave para casarla con las de otros resultados */
export type EtapaImpactoDto = {
  clave: string;
  /**
   * Nombre de la etapa tal como llegó (dato: no se traduce). `null` en las
   * etapas v1, que la interfaz nombra con su traducción.
   */
  nombre: string | null;
  impactos: ResultadoImpactoItemDto[];
};

/** Forma común de un resultado de impacto, sea cual sea la versión guardada */
export type ImpactoEtapasDto = {
  etapas: EtapaImpactoDto[];
  total: ResultadoImpactoItemDto[];
};

export type VersionDatosImpacto = 1 | 2;

/** Etapas v1, en el orden en que se muestran (tablas, pestañas e informe) */
export const ETAPAS_V1 = [
  'impacto_pesticidas',
  'impacto_fertilizantes',
  'impacto_sistema_riego',
  'impacto_manejo_cultivo',
] as const satisfies readonly ImpactKey[];

export type EtapaV1 = (typeof ETAPAS_V1)[number];

const ETAPAS_V1_SET = new Set<string>(ETAPAS_V1);

/** `true` si la clave es una de las cuatro etapas fijas del v1 */
export const esEtapaV1 = (clave: string): clave is EtapaV1 =>
  ETAPAS_V1_SET.has(clave);

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Impactos válidos de una lista; lo que no tiene la forma esperada se descarta */
function leerImpactos(valor: unknown): ResultadoImpactoItemDto[] {
  if (!Array.isArray(valor)) return [];
  const impactos: ResultadoImpactoItemDto[] = [];
  for (const item of valor) {
    if (
      esObjeto(item) &&
      typeof item.category === 'string' &&
      typeof item.amount === 'number'
    ) {
      impactos.push({
        category: item.category,
        amount: item.amount,
        unit: typeof item.unit === 'string' ? item.unit : '',
      });
    }
  }
  return impactos;
}

/** Versión de unos `datos` guardados: 2 si traen `categorias`, 1 en otro caso */
export function versionDatos(datos: unknown): VersionDatosImpacto {
  return esObjeto(datos) &&
    (datos.versionResultado === 2 || Array.isArray(datos.categorias))
    ? 2
    : 1;
}

/**
 * Lee `ResultadoImpacto.datos` (v1 o v2) y devuelve sus etapas y su total.
 * Nunca lanza: lo que no se reconoce queda fuera y, si no es un objeto,
 * devuelve `null`.
 */
export function leerImpacto(datos: unknown): ImpactoEtapasDto | null {
  if (!esObjeto(datos)) return null;

  if (versionDatos(datos) === 2) {
    const vistas = new Set<string>();
    const etapas: EtapaImpactoDto[] = [];
    for (const categoria of Array.isArray(datos.categorias)
      ? datos.categorias
      : []) {
      if (!esObjeto(categoria) || typeof categoria.clave !== 'string') continue;
      // Con claves repetidas vale la primera: así una etapa se casa con una sola
      if (vistas.has(categoria.clave)) continue;
      vistas.add(categoria.clave);
      etapas.push({
        clave: categoria.clave,
        nombre:
          typeof categoria.nombre === 'string' && categoria.nombre
            ? categoria.nombre
            : categoria.clave,
        impactos: leerImpactos(categoria.impactos),
      });
    }
    return { etapas, total: leerImpactos(datos.total) };
  }

  return {
    etapas: ETAPAS_V1.map((clave) => ({
      clave,
      nombre: null,
      impactos: leerImpactos(datos[clave]),
    })),
    total: leerImpactos(datos.impacto_total),
  };
}

/**
 * Ordena claves de etapa para las exportaciones tabulares: las del v1 en el
 * orden de `IMPACT_KEYS` (el de las columnas de siempre) y detrás las demás,
 * en el orden en que llegan.
 */
export function ordenarClavesParaExportar(claves: readonly string[]): string[] {
  const indiceV1 = (clave: string) => {
    const i = (IMPACT_KEYS as readonly string[]).indexOf(clave);
    return i === -1 ? Number.POSITIVE_INFINITY : i;
  };
  return claves
    .map((clave, i) => ({ clave, i }))
    .sort((a, b) => indiceV1(a.clave) - indiceV1(b.clave) || a.i - b.i)
    .map(({ clave }) => clave);
}
