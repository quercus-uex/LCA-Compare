import {
  DEFAULT_EF_CATEGORY,
  EF_CATEGORIES,
  getEfCategoryId,
  type EfCategoryId,
} from 'common/impact';
import type { ImpactoEtapasDto } from 'common/etapas';
import type { CategoryValues } from 'common/stats';

export type CategoryAmountRecord = CategoryValues;

/** Importes de un resultado; solo tiene las categorías que trae el resultado */
export type PartialCategoryAmounts = Partial<CategoryValues>;

/** Lo que leen las estadísticas de un resultado (de `leerImpacto`): su total */
export type ImpactoDatos =
  | {
      total: Pick<ImpactoEtapasDto['total'][number], 'category' | 'amount'>[];
    }
  | null
  | undefined;

type RankedByImpact = {
  impactosPorCategoria: CategoryAmountRecord;
};

// Los nombres de categoría distintos son pocos y se repiten en cada resultado,
// así que su normalización se calcula una vez por nombre
const efCategoryIds = new Map<string, EfCategoryId | undefined>();
function getCachedEfCategoryId(name: string): EfCategoryId | undefined {
  if (efCategoryIds.has(name)) return efCategoryIds.get(name);
  const id = getEfCategoryId(name);
  efCategoryIds.set(name, id);
  return id;
}

export const EMPTY_CATEGORY_RECORD = EF_CATEGORIES.reduce((acc, cat) => {
  acc[cat.id] = 0;
  return acc;
}, {} as CategoryAmountRecord);

/**
 * Importes del total (`impacto_total` en el v1) por categoría EF. Una categoría que no aparece
 * en el resultado se omite en lugar de valer 0, para que no rebaje las medias.
 */
export function getCategoryAmounts(
  datos: ImpactoDatos,
): PartialCategoryAmounts {
  const result: PartialCategoryAmounts = {};
  for (const item of datos?.total ?? []) {
    const categoryId = getCachedEfCategoryId(item.category ?? '');
    if (categoryId && Number.isFinite(item.amount)) {
      result[categoryId] = (result[categoryId] ?? 0) + item.amount;
    }
  }
  return result;
}

/**
 * Media de cada categoría entre los registros que la tienen. Una categoría sin
 * ningún valor vale 0.
 */
export function meanCategories(
  records: PartialCategoryAmounts[],
): CategoryAmountRecord {
  const means = { ...EMPTY_CATEGORY_RECORD };
  for (const cat of EF_CATEGORIES) {
    let sum = 0;
    let count = 0;
    for (const record of records) {
      const value = record[cat.id];
      if (value !== undefined) {
        sum += value;
        count += 1;
      }
    }
    means[cat.id] = count > 0 ? sum / count : 0;
  }
  return means;
}

export function round(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Ordena de menor a mayor impacto en la categoría por defecto (cambio
 * climático). No existe ordenación por impacto total: sumar categorías con
 * unidades distintas no tiene sentido.
 */
export function sortByImpact<T extends RankedByImpact>(items: T[]): T[] {
  return [...items].sort(
    (a, b) =>
      (a.impactosPorCategoria[DEFAULT_EF_CATEGORY] ?? 0) -
      (b.impactosPorCategoria[DEFAULT_EF_CATEGORY] ?? 0),
  );
}
