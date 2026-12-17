import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IMPACT_LABEL_KEYS } from '../../common/constants.ts';
import { etiquetaEtapa } from '../../common/etapas.ts';
import { ResultComparisonTable } from '../../components/result-comparison-table.component.tsx';
import { Card, TabPanel, Tabs } from '../../components/ui/index.ts';
import type { CompareResult } from '../../hooks/compare.hook.tsx';

/** Pestaña del total */
const TOTAL = 'total';

export const CompareResultCard = ({ result }: { result?: CompareResult }) => {
  const { t } = useTranslation();
  const [impact, setImpact] = useState<string>(TOTAL);
  const tabsId = useId();

  if (!result) return (
    <Card>
      <p>{t('compare.result.empty')}</p>
    </Card>
  );

  // Total y una pestaña por etapa: las cuatro del v1 traducidas, las libres
  // (v2) con su nombre. La elección se recuerda por la clave de la etapa (la
  // de la pestaña es su posición: las claves libres no valen como id HTML);
  // si la etapa elegida ya no está, se vuelve al total
  const indice = result.etapas.findIndex((e) => e.clave === impact);
  const selected = indice === -1 ? TOTAL : `etapa-${indice}`;
  const tabs = [
    { id: TOTAL, label: t(IMPACT_LABEL_KEYS.impacto_total) },
    ...result.etapas.map((e, k) => ({ id: `etapa-${k}`, label: etiquetaEtapa(t, e) })),
  ];
  const onChange = (id: string) =>
    setImpact(id === TOTAL ? TOTAL : (result.etapas[Number(id.slice('etapa-'.length))]?.clave ?? TOTAL));
  const rows = indice === -1 ? result.total : result.etapas[indice]!.impactos;

  return (
    <Card>
      <h2 className="text-xl font-semibold">{t('compare.result.title')}</h2>
      <Tabs id={tabsId} label={t('compare.result.title')} items={tabs} value={selected} onChange={onChange} />
      <TabPanel tabsId={tabsId} value={selected}>
        <ResultComparisonTable result={result} rows={rows} />
      </TabPanel>
    </Card>
  );
}
