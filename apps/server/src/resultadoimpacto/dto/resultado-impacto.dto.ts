import type {
  ResultadoImpactoDto as ResultadoImpacto,
  ResultadoImpactoItemDto,
} from 'common/api';
import type {
  EtapaImpactoDto,
  ImpactoEtapasDto,
  VersionDatosImpacto,
} from 'common/etapas';
export type { ResultadoImpactoItemDto } from 'common/api';

export class ResultadoImpactoItemDtoClass implements ResultadoImpactoItemDto {
  category: string;
  amount: number;
  unit: string;
}

/** Forma de `datos` en los resultados v1 (LCA-Bridge v1, `POST /capture`) */
export class ResultadoImpactoDtoClass implements ResultadoImpacto {
  impacto_fertilizantes: ResultadoImpactoItemDto[];
  impacto_manejo_cultivo: ResultadoImpactoItemDto[];
  impacto_pesticidas: ResultadoImpactoItemDto[];
  impacto_sistema_riego: ResultadoImpactoItemDto[];
  impacto_total: ResultadoImpactoItemDto[];
}

export class EtapaImpactoDtoClass implements EtapaImpactoDto {
  /** Clave de la etapa: con ella se casa con las de otros resultados */
  clave: string;
  /** Nombre que llegó con la etapa (un dato); `null` en las cuatro etapas v1, que se traducen */
  nombre: string | null;
  impactos: ResultadoImpactoItemDtoClass[];
}

export class ImpactoEtapasDtoClass implements ImpactoEtapasDto {
  etapas: EtapaImpactoDtoClass[];
  total: ResultadoImpactoItemDtoClass[];
}

class MetodoImpactoRefDto {
  id: string;
  nombre: string;
}

/** Respuesta de `GET /resultado/:id` */
export class ResultadoImpactoDetalleDto {
  id: string;
  idImpacto: string;
  impacto: MetodoImpactoRefDto;
  /** 1: LCA-Bridge v1; 2: enviado por LCA-Capture (etapas libres) */
  versionDatos: VersionDatosImpacto;
  /** Lo guardado, tal como llegó (v1: cinco listas fijas; v2: resultado de LCA-Bridge sin el inventario) */
  datos: object;
  /** Etapas y total en la forma común, sea cual sea la versión */
  impactoEtapas: ImpactoEtapasDtoClass;
}

export { ResultadoImpactoDtoClass as ResultadoImpactoDto };
