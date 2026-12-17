import { esEtapaV1, type EtapaImpactoDto, type EtapaV1 } from 'common/etapas';
import { IMPACT_LABEL_KEYS } from './constants.ts';

type Translator = (key: string) => string;

/** Colores de las cuatro etapas v1 (los de siempre) */
const COLORES_V1: Record<EtapaV1, string> = {
  impacto_pesticidas: '#8b5cf6',
  impacto_fertilizantes: '#10b981',
  impacto_sistema_riego: '#06b6d4',
  impacto_manejo_cultivo: '#f59e0b',
};

/** Paleta para las etapas libres (v2), por posición */
const PALETA_ETAPAS = [
  '#8b5cf6',
  '#10b981',
  '#06b6d4',
  '#f59e0b',
  '#ef4444',
  '#3b82f6',
  '#ec4899',
  '#84cc16',
  '#6366f1',
  '#14b8a6',
] as const;

/**
 * Nombre visible de una etapa: las cuatro del v1 con su traducción; las
 * libres (v2) con el nombre que traen, que es dato y no se traduce
 */
export const etiquetaEtapa = (t: Translator, etapa: Pick<EtapaImpactoDto, 'clave' | 'nombre'>): string =>
  esEtapaV1(etapa.clave) ? t(IMPACT_LABEL_KEYS[etapa.clave]) : (etapa.nombre ?? etapa.clave);

/** Color de una etapa: el suyo en las v1; en las libres, el de su posición */
export const colorEtapa = (clave: string, indice: number): string =>
  esEtapaV1(clave) ? COLORES_V1[clave] : PALETA_ETAPAS[indice % PALETA_ETAPAS.length]!;
