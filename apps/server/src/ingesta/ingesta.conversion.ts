import { createHash } from 'node:crypto';
import { DateTime } from 'luxon';
import type { ParcelaMetadata } from '../capture/strategies/capture-strategy.interface';
import { toSigpacKey } from '../sigpac/sigpac.helpers';
import type {
  CampaniaIngestaDto,
  CultivoIngestaDto,
  IdentificadorParcelaDto,
  IngestaCaptureDto,
} from './dto/ingesta-capture.dto';

/**
 * Compare compara siempre por kg de producto, así que solo admite resultados
 * con esa unidad funcional (la que usa LCA-Bridge).
 */
export const UNIDAD_FUNCIONAL = 'kg';

/**
 * Tipo de cultivo de Compare (`Cultivo.tipo`, el valor que la web reconoce con
 * su icono y su traducción) para cada código de cultivo de LCA-Capture. Un
 * código que no está aquí guarda el nombre que llega.
 */
export const TIPO_POR_CODIGO_CULTIVO: Readonly<Record<string, string>> = {
  arroz: 'Arroz',
  ciruelo: 'Ciruelo',
  melocotonero: 'Melocotonero',
  olivo: 'Olivo',
  tomate: 'Tomate',
  vinedo: 'Viñedo',
};

export function tipoCultivo(
  cultivo: Pick<CultivoIngestaDto, 'codigo' | 'nombre'>,
) {
  return TIPO_POR_CODIGO_CULTIVO[cultivo.codigo] ?? cultivo.nombre;
}

/** Fecha `AAAA-MM-DD` a medianoche UTC, o `null` si no es una fecha válida */
export function parseFecha(fecha: string): Date | null {
  const dt = DateTime.fromFormat(fecha, 'yyyy-MM-dd', { zone: 'utc' });
  return dt.isValid ? dt.toJSDate() : null;
}

/**
 * Datos del cultivo en las unidades del modelo de Compare, que son las de la
 * parcela entera (como muestran la web y las estadísticas):
 *
 * - `superficieCultivada` (ha) = `superficieHa`.
 * - `produccion` (kg) = `produccionTHa` × 1000 × `superficieHa`.
 * - `consumoAgua` (m³) = `consumoAguaM3Ha` × `superficieHa`; `null` si no se
 *   conoce (las estadísticas de agua lo tratan como el secano: no cuenta).
 * - `ciclo` (días) = `duracionCicloDias` o, si no llega, los días entre el
 *   inicio y el fin de la campaña.
 * - `tipo` = el tipo de Compare del código de cultivo (o su nombre).
 */
export function datosCultivo(
  cultivo: CultivoIngestaDto,
  campania: CampaniaIngestaDto,
  fechaInicio: Date,
  fechaFin: Date,
) {
  const superficie = cultivo.superficieHa;
  return {
    superficieCultivada: superficie,
    produccion: cultivo.produccionTHa * 1000 * superficie,
    consumoAgua:
      cultivo.consumoAguaM3Ha === null || cultivo.consumoAguaM3Ha === undefined
        ? null
        : cultivo.consumoAguaM3Ha * superficie,
    ciclo:
      campania.duracionCicloDias ??
      Math.round((fechaFin.getTime() - fechaInicio.getTime()) / 86_400_000),
    tipo: tipoCultivo(cultivo),
  };
}

/** Condición de búsqueda de la parcela por su identificador (único en toda la base) */
export function condicionIdentificador(
  identificador: IdentificadorParcelaDto,
): { sigpac: string } | { refCat: string } | { ptIdParcela: string } {
  switch (identificador.tipo) {
    case 'sigpac':
      return { sigpac: toSigpacKey(sigpacDe(identificador)) };
    case 'catastro':
      return { refCat: identificador.referencia! };
    case 'predial':
      return { ptIdParcela: identificador.referencia! };
  }
}

/**
 * La parcela SIGPAC de Compare usa provincia, municipio, polígono y parcela
 * (la clave guardada lleva agregado y zona a 0, como en el v1, y la consulta
 * del recinto tampoco los usa).
 */
function sigpacDe(identificador: IdentificadorParcelaDto) {
  return {
    provincia: identificador.provincia,
    municipio: identificador.municipio,
    poligono: identificador.poligono,
    parcela: identificador.parcela,
  };
}

/** Identificador en la forma del v1, la que entienden las estrategias de localización */
export function metadatosParcela(
  parcela: IngestaCaptureDto['parcela'],
): ParcelaMetadata {
  const { identificador } = parcela;
  return {
    id: 0,
    nombre: parcela.nombre,
    es_sigpac:
      identificador.tipo === 'sigpac' ? sigpacDe(identificador) : undefined,
    es_referencia_catastral:
      identificador.tipo === 'catastro' ? identificador.referencia : undefined,
    pt_id_parcela_predial:
      identificador.tipo === 'predial' ? identificador.referencia : undefined,
  };
}

/** JSON con las claves de los objetos ordenadas, para que la huella no dependa del orden */
export function jsonCanonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(jsonCanonico).join(',')}]`;
  if (valor !== null && typeof valor === 'object') {
    const entradas = Object.entries(valor as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entradas
      .map(([k, v]) => `${JSON.stringify(k)}:${jsonCanonico(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(valor) ?? 'null';
}

/** SHA-256 (hex) del cuerpo en JSON canónico: distingue un reenvío de otro contenido */
export function huellaCuerpo(cuerpo: unknown): string {
  return createHash('sha256').update(jsonCanonico(cuerpo)).digest('hex');
}

/**
 * Lo que se guarda en `ResultadoImpacto.datos` (v2): el resultado de LCA-Bridge
 * sin el inventario ni los avisos, que Compare no usa y que harían pesadas las
 * medias y estadísticas (que leen `datos` de muchos resultados a la vez).
 *
 * Los impactos se guardan siempre por 1 kg de producto, que es como Compare
 * los compara: si Bridge calculó para otra cantidad (`unidadFuncional.cantidad`),
 * se dividen entre ella.
 */
export function datosResultadoV2(resultado: IngestaCaptureDto['resultado']) {
  const { cantidad } = resultado.unidadFuncional;
  const impacto = (i: { category: string; amount: number; unit: string }) => ({
    category: i.category,
    amount: cantidad === 1 ? i.amount : i.amount / cantidad,
    unit: i.unit,
  });

  return {
    versionResultado: resultado.versionResultado,
    plantilla: {
      cultivo: resultado.plantilla.cultivo,
      revision: resultado.plantilla.revision,
      huella: resultado.plantilla.huella,
    },
    encuesta: {
      id: resultado.encuesta.id,
      revision: resultado.encuesta.revision,
    },
    exportacionId: resultado.exportacionId,
    unidadFuncional: { cantidad: 1, unidad: UNIDAD_FUNCIONAL },
    ...(resultado.metodo && {
      metodo: { id: resultado.metodo.id, nombre: resultado.metodo.nombre },
    }),
    categorias: resultado.categorias.map((c) => ({
      clave: c.clave,
      nombre: c.nombre,
      impactos: c.impactos.map(impacto),
    })),
    total: resultado.total.map(impacto),
  };
}
