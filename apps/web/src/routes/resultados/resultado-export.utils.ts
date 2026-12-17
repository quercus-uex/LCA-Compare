import { IMPACT_LABEL_KEYS } from '../../common/constants.ts';
import { etiquetaEtapa } from '../../common/etapas.ts';
import { exportCSV, translateEfCategory } from '../../common/utils.ts';
import type { ResultadoImpacto } from '../../hooks/resultado-impacto.hook.tsx';

type Translator = (key: string) => string;

export const buildResultadoCSV = (
  resultado: ResultadoImpacto,
  parcelaNombre: string,
  t: Translator,
): void => {
  const { etapas, total } = resultado.impactoEtapas;
  // Sin redondear, para no exportar como 0 los indicadores pequeños
  const rows = total.map(({ category, amount, unit }) => [
    translateEfCategory(category),
    ...etapas.map((e) => e.impactos.find((i) => i.category === category)?.amount ?? ''),
    amount,
    unit,
  ]);
  exportCSV(`impacto-${parcelaNombre}.csv`, [
    [
      t('common.fields.category'),
      ...etapas.map((e) => etiquetaEtapa(t, e)),
      t(IMPACT_LABEL_KEYS.impacto_total),
      t('common.fields.unit'),
    ],
    ...rows,
  ]);
};
