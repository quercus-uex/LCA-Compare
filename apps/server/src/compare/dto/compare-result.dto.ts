import type {
  CompareEtapaDto,
  CompareResultItemDto,
  CompareResultDto,
} from 'common/compare';
export type {
  CompareEtapaDto,
  CompareResultItemDto,
  CompareResultDto,
} from 'common/compare';

export class CompareResultItemDtoClass implements CompareResultItemDto {
  category: string;
  /** Ausente si la referencia no tiene la etapa */
  refAmount?: number;
  tarAmount?: number;
  unit: string;
  diff?: number | null;
}

export class CompareEtapaDtoClass implements CompareEtapaDto {
  /** Clave con la que se casan las etapas de los dos conjuntos */
  clave: string;
  /** Nombre de la etapa tal como llegó; `null` en las cuatro etapas v1 */
  nombre: string | null;
  impactos: CompareResultItemDtoClass[];
}

export class CompareResultDtoClass implements CompareResultDto {
  /** Etapas de los dos conjuntos casadas por clave; la que falta en uno queda sin importe, nunca 0 */
  etapas: CompareEtapaDtoClass[];
  total: CompareResultItemDtoClass[];
}
