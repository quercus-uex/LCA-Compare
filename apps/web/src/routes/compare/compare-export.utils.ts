import type { CompareExportScope, CompareResultItemDto } from 'common/compare';
import { ordenarClavesParaExportar } from 'common/etapas';
import { IMPACT_LABEL_KEYS } from '../../common/constants.ts';
import { etiquetaEtapa } from '../../common/etapas.ts';
import { translateEfCategory } from '../../common/utils.ts';
import type { CompareResult } from '../../hooks/compare.hook.tsx';

type Translator = (key: string) => string;

// Sin redondear: con decimales fijos los indicadores pequeños (CTUh, ~1e-10)
// se exportarían como 0
const num = (n: number | null | undefined) => n ?? '';

type ExportItem = { unit: string; category: string; amount: number | undefined };

const TOTAL = 'impacto_total';

/**
 * Bloques de la exportación, con la clave de cada uno: las etapas en el orden
 * de siempre de las columnas (las cuatro del v1 primero, como antes) y el
 * total al final, con su clave del v1 (`impacto_total`)
 */
const bloques = (result: CompareResult) => {
  const porClave = new Map(result.etapas.map((e) => [e.clave, e]));
  return [
    ...ordenarClavesParaExportar(result.etapas.map((e) => e.clave)).map((clave) => {
      const etapa = porClave.get(clave)!;
      return { clave, etapa, items: etapa.impactos };
    }),
    { clave: TOTAL, etapa: undefined, items: result.total },
  ];
};

/**
 * JSON de la comparativa: un objeto con una lista por clave (las de las
 * etapas y `impacto_total`), la misma forma que tenía con las cuatro etapas
 * del v1
 */
export const buildCompareExportPayload = (
  result: CompareResult,
  mode: CompareExportScope,
): Record<string, CompareResultItemDto[] | ExportItem[]> => {
  const pickAmount = (i: CompareResultItemDto): number | undefined =>
    mode === 'target' ? i.tarAmount : i.refAmount;
  return Object.fromEntries(
    bloques(result).map(({ clave, items }) => [
      clave,
      mode === 'full'
        ? items
        : items.map((i) => ({ unit: i.unit, category: i.category, amount: pickAmount(i) })),
    ]),
  );
};

export const buildCompareCSV = (
  result: CompareResult,
  mode: CompareExportScope,
  t: Translator,
): (string | number)[][] => {
  const header: (string | number)[] =
    mode === 'full'
      ? [
          t('common.fields.impactArea'),
          t('common.fields.category'),
          t('common.fields.referenceAmount'),
          t('common.fields.targetAmount'),
          t('common.fields.unit'),
          t('common.fields.difference'),
        ]
      : [
          t('common.fields.impactArea'),
          t('common.fields.category'),
          t(mode === 'target' ? 'common.fields.targetAmount' : 'common.fields.referenceAmount'),
          t('common.fields.unit'),
        ];

  const rows: (string | number)[][] = [];
  for (const { etapa, items } of bloques(result)) {
    const label = etapa ? etiquetaEtapa(t, etapa) : t(IMPACT_LABEL_KEYS.impacto_total);
    for (const item of items) {
      if (mode === 'full') {
        rows.push([
          label,
          translateEfCategory(item.category),
          num(item.refAmount ?? null),
          num(item.tarAmount ?? null),
          item.unit,
          item.diff == null ? '' : item.diff.toFixed(2),
        ]);
      } else {
        const amount = mode === 'target' ? item.tarAmount : item.refAmount;
        rows.push([label, translateEfCategory(item.category), num(amount ?? null), item.unit]);
      }
    }
  }
  return [header, ...rows];
};
