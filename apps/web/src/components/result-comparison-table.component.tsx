import type { CompareResultItemDto } from 'common/compare';
import { useTranslation } from 'react-i18next';
import { formatImpactValue, formatPercent } from '../common/format.ts';
import { hasTargetSet, translateEfCategory } from '../common/utils.ts';
import type { CompareResult } from '../hooks/compare.hook.tsx';

type Row = CompareResultItemDto;

// Más impacto que la referencia es desfavorable
const diffClass = (diff: Row['diff']) => (diff == null ? '' : diff >= 0 ? 'text-danger' : 'text-favorable');
const formatDiff = (diff: Row['diff']) => (diff != null ? formatPercent(diff, 2) : 'n/a');
// Una cifra que falta (la etapa o la categoría no está en ese conjunto) es «—», no 0
const formatAmount = (amount: number | undefined) => (amount != null ? formatImpactValue(amount, '0') : '—');

/**
 * Tabla de la comparativa. Depende del ancho de su contenedor, no de la pantalla
 * (en escritorio va en la columna central del comparador): si no caben las cinco
 * columnas, cada categoría pasa a ser un bloque con sus cifras debajo del nombre
 */
export const ResultComparisonTable = ({
  result,
  rows,
}: {
  result: CompareResult;
  /** Filas del total o de una etapa */
  rows: Row[];
}) => {
  const { t } = useTranslation();
  const hasTarget = hasTargetSet(result);

  return (
    <div className="@container">
      <div className="hidden overflow-x-auto @xl:block">
        <table className="table table-md">
          <thead>
            <tr>
              <th>{t('common.fields.category')}</th>
              <th>{t('common.fields.referenceAmount')}</th>
              {hasTarget && <th>{t('common.fields.targetAmount')}</th>}
              <th>{t('common.fields.unit')}</th>
              {hasTarget && <th>{t('common.fields.difference')}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.category}>
                <th scope="row">{translateEfCategory(i.category)}</th>
                <td className="font-semibold tabular-nums">{formatAmount(i.refAmount)}</td>
                {hasTarget && <td className="font-semibold tabular-nums">{formatAmount(i.tarAmount)}</td>}
                <td className="font-semibold">{i.unit}</td>
                {hasTarget && <td className={`font-semibold tabular-nums ${diffClass(i.diff)}`}>{formatDiff(i.diff)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-base-200 @xl:hidden">
        {rows.map((i) => (
          <li key={i.category} className="py-3">
            <p className="font-semibold">
              {translateEfCategory(i.category)}
              <span className="ml-1.5 text-xs font-normal text-muted">{i.unit}</span>
            </p>
            <dl className={`mt-1 grid gap-2 text-sm ${hasTarget ? 'grid-cols-3' : 'grid-cols-1'}`}>
              <div>
                <dt className="text-xs text-muted">{t('compare.filters.reference')}</dt>
                <dd className="font-semibold tabular-nums">{formatAmount(i.refAmount)}</dd>
              </div>
              {hasTarget && (
                <>
                  <div>
                    <dt className="text-xs text-muted">{t('compare.filters.target')}</dt>
                    <dd className="font-semibold tabular-nums">{formatAmount(i.tarAmount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t('common.fields.difference')}</dt>
                    <dd className={`font-semibold tabular-nums ${diffClass(i.diff)}`}>{formatDiff(i.diff)}</dd>
                  </div>
                </>
              )}
            </dl>
          </li>
        ))}
      </ul>

      <p className="text-sm text-muted mt-2">{t('compare.result.meanNote')}</p>
      {hasTarget && (
        <p className="text-sm text-muted mt-1">{t('compare.result.differenceNote')}</p>
      )}
    </div>
  );
};
