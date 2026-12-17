import type { ResultadoImpactoItemDto } from 'common/api';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getEfCategory, getEfCategoryId } from '../../common/constants.ts';
import { colorEtapa, etiquetaEtapa } from '../../common/etapas.ts';
import { formatImpactValue, formatPercent } from '../../common/format.ts';
import { translateEfCategory } from '../../common/utils.ts';
import { ColorDot, Section } from '../../components/ui/index.ts';
import type { ResultadoImpacto } from '../../hooks/resultado-impacto.hook.tsx';

const byCategory = (items: ResultadoImpactoItemDto[]) =>
  new Map(items.map((i) => [i.category, i]));

type Etapa = { key: string; label: string; color: string };

// Las etapas solo caben en pantallas anchas; la barra de reparto las resume en el resto.
// En móvil la unidad va bajo el total y la barra bajo la categoría
const XL = 'hidden xl:table-cell';
const SM = 'hidden sm:table-cell';

const RepartoBar = ({ partes, etapas }: { partes: number[]; etapas: Etapa[] }) => {
  const suma = partes.reduce((a, b) => a + b, 0);
  // El reparto solo tiene sentido si ninguna etapa resta impacto
  if (!(suma > 0 && partes.every((v) => v >= 0))) return <span className="text-muted">—</span>;
  const texto = (sep: string) =>
    etapas.map((e, k) => `${e.label}${sep}${formatPercent(((partes[k] ?? 0) / suma) * 100, 0)}`);

  return (
    <div
      className="flex h-2.5 w-full min-w-28 overflow-hidden rounded-full bg-base-200"
      role="img"
      aria-label={texto(' ').join(', ')}
      title={texto(': ').join('\n')}
    >
      {etapas.map((e, k) => (
        <div key={e.key} style={{ width: `${((partes[k] ?? 0) / suma) * 100}%`, backgroundColor: e.color }} />
      ))}
    </div>
  );
};

export const ResultadoTable = ({ resultado }: { resultado: ResultadoImpacto }) => {
  const { t } = useTranslation();

  const { impactoEtapas } = resultado;
  // Las cuatro etapas v1 con su nombre traducido y su color; las libres (v2)
  // con el nombre que traen
  const etapas: Etapa[] = impactoEtapas.etapas.map((e, k) => ({
    key: e.clave,
    label: etiquetaEtapa(t, e),
    color: colorEtapa(e.clave, k),
  }));

  const lookup = useMemo(
    () => ({
      etapas: impactoEtapas.etapas.map((e) => byCategory(e.impactos)),
      total: byCategory(impactoEtapas.total),
    }),
    [impactoEtapas],
  );

  const fmt = (amount: number | undefined) => (amount == null ? '—' : formatImpactValue(amount, '0'));

  return (
    <Section
      title={t('resultados.impactsTitle')}
      hint={t('resultados.impactsHint')}
      density="compact"
      actions={
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label={t('resultados.contribution')}>
          {etapas.map((e) => (
            <li key={e.key} className="flex items-center gap-1.5">
              {/* Cuadrado y no punto: las etapas no se confunden con las categorías */}
              <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: e.color }} />
              {e.label}
            </li>
          ))}
        </ul>
      }
    >
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{t('common.fields.category')}</th>
              {etapas.map((e) => <th key={e.key} className={`${XL} text-right`}>{e.label}</th>)}
              <th className="text-right">{t('common.fields.total')}</th>
              <th className={SM}>{t('common.fields.unit')}</th>
              <th className={`${SM} min-w-32`}>{t('resultados.contribution')}</th>
            </tr>
          </thead>
          <tbody>
            {impactoEtapas.total.map((i) => {
              const id = getEfCategoryId(i.category);
              const color = id ? getEfCategory(id)?.color : undefined;
              const partes = lookup.etapas.map((m) => m.get(i.category)?.amount ?? 0);
              const unidad = lookup.total.get(i.category)?.unit ?? '—';

              return (
                <tr key={i.category}>
                  <th scope="row" className="font-medium">
                    <span className="flex items-center gap-2">
                      <ColorDot color={color ?? 'currentColor'} />
                      {translateEfCategory(i.category)}
                    </span>
                    <div className="mt-2 sm:hidden"><RepartoBar partes={partes} etapas={etapas} /></div>
                  </th>
                  {lookup.etapas.map((m, k) => (
                    <td key={etapas[k]!.key} className={`${XL} text-right font-mono tabular-nums whitespace-nowrap`}>
                      {fmt(m.get(i.category)?.amount)}
                    </td>
                  ))}
                  <td className="text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {fmt(lookup.total.get(i.category)?.amount)}
                    <div className="font-sans text-xs font-normal text-muted sm:hidden">{unidad}</div>
                  </td>
                  <td className={`${SM} text-muted whitespace-nowrap`}>{unidad}</td>
                  <td className={SM}><RepartoBar partes={partes} etapas={etapas} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
};
