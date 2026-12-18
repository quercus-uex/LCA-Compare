import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UNIDAD_FUNCIONAL } from '../ingesta.conversion';

/**
 * Cuerpo de `PUT /ingesta/capture/:exportacionId` (versión 1 del envío de
 * LCA-Capture, implementacion-envio-compare.md §4). Lo que no se declara aquí
 * se descarta (`whitelist`), así que un campo nuevo de Capture no rompe la
 * ingesta.
 */

/** UUID de cualquier versión (Capture usa `z.guid()`) */
export const PATRON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const TIPOS_IDENTIFICADOR = ['sigpac', 'catastro', 'predial'] as const;
export type TipoIdentificador = (typeof TIPOS_IDENTIFICADOR)[number];

const esSigpac = (o: IdentificadorParcelaDto) => o.tipo === 'sigpac';
const conReferencia = (o: IdentificadorParcelaDto) =>
  o.tipo === 'catastro' || o.tipo === 'predial';

class EncuestaRefDto {
  @Matches(PATRON_UUID)
  id: string;

  @IsInt()
  @Min(1)
  revision: number;
}

class PropietarioDto {
  @IsEmail()
  @MaxLength(320)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  /** `null` si no se conocen */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  apellidos: string | null;
}

/**
 * Identificador oficial de la parcela. `sigpac` lleva los seis campos de la
 * parcela SIGPAC (sin recinto); `catastro` y `predial`, la referencia.
 */
export class IdentificadorParcelaDto {
  @IsIn(TIPOS_IDENTIFICADOR)
  tipo: TipoIdentificador;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(1)
  provincia?: number;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(1)
  municipio?: number;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(0)
  agregado?: number;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(0)
  zona?: number;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(1)
  poligono?: number;

  @ValidateIf(esSigpac)
  @IsInt()
  @Min(1)
  parcela?: number;

  @ValidateIf(conReferencia)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  referencia?: string;
}

class ParcelaIngestaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  @IsObject()
  @ValidateNested()
  @Type(() => IdentificadorParcelaDto)
  identificador: IdentificadorParcelaDto;
}

export class CampaniaIngestaDto {
  @IsInt()
  anioCosecha: number;

  @Matches(PATRON_FECHA)
  fechaInicio: string;

  @Matches(PATRON_FECHA)
  fechaFin: string;

  /** `null`: se calcula con las fechas de la campaña */
  @IsOptional()
  @IsInt()
  @Min(0)
  duracionCicloDias: number | null;
}

export class CultivoIngestaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  codigo: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  // Rendimiento y dotación dividen por la superficie y la producción
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsPositive()
  superficieHa: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsPositive()
  produccionTHa: number;

  /** `null` si no se conoce */
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  consumoAguaM3Ha: number | null;
}

class ImpactoIngestaDto {
  @IsString()
  @IsNotEmpty()
  category: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  amount: number;

  @IsString()
  unit: string;
}

class CategoriaIngestaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  clave: string;

  @IsString()
  @IsNotEmpty()
  nombre: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImpactoIngestaDto)
  impactos: ImpactoIngestaDto[];
}

class PlantillaRefDto {
  @IsString()
  @IsNotEmpty()
  cultivo: string;

  @IsInt()
  @Min(1)
  revision: number;

  @Matches(/^[0-9a-f]{64}$/)
  huella: string;
}

class UnidadFuncionalDto {
  /** kg de producto del cálculo; los impactos se llevan a 1 kg al guardar */
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsPositive()
  cantidad: number;

  @IsIn([UNIDAD_FUNCIONAL])
  unidad: typeof UNIDAD_FUNCIONAL;
}

class MetodoIngestaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  nombre: string;
}

class ResultadoIngestaDto {
  @IsIn([2])
  versionResultado: 2;

  @IsObject()
  @ValidateNested()
  @Type(() => PlantillaRefDto)
  plantilla: PlantillaRefDto;

  @IsObject()
  @ValidateNested()
  @Type(() => EncuestaRefDto)
  encuesta: EncuestaRefDto;

  @Matches(PATRON_UUID)
  exportacionId: string;

  @IsObject()
  @ValidateNested()
  @Type(() => UnidadFuncionalDto)
  unidadFuncional: UnidadFuncionalDto;

  /** Sin él, el resultado se asigna al método por defecto (`DEFAULT_IMPACT_METHOD_UUID`) */
  @IsOptional()
  @ValidateNested()
  @Type(() => MetodoIngestaDto)
  metodo?: MetodoIngestaDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoriaIngestaDto)
  categorias: CategoriaIngestaDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoIngestaDto)
  total: ImpactoIngestaDto[];

  // Compare no los guarda; solo se comprueba que sean listas
  @IsOptional()
  @IsArray()
  avisos?: unknown[];

  @IsOptional()
  @IsArray()
  inventario?: unknown[];
}

export class IngestaCaptureDto {
  @IsIn([1])
  version: 1;

  @Matches(PATRON_UUID)
  exportacionId: string;

  @IsObject()
  @ValidateNested()
  @Type(() => EncuestaRefDto)
  encuesta: EncuestaRefDto;

  @IsObject()
  @ValidateNested()
  @Type(() => PropietarioDto)
  propietario: PropietarioDto;

  @IsObject()
  @ValidateNested()
  @Type(() => ParcelaIngestaDto)
  parcela: ParcelaIngestaDto;

  @IsObject()
  @ValidateNested()
  @Type(() => CampaniaIngestaDto)
  campania: CampaniaIngestaDto;

  @IsObject()
  @ValidateNested()
  @Type(() => CultivoIngestaDto)
  cultivo: CultivoIngestaDto;

  @IsObject()
  @ValidateNested()
  @Type(() => ResultadoIngestaDto)
  resultado: ResultadoIngestaDto;
}

/** Respuesta 200 de la ingesta */
export class IngestaCaptureRespuestaDto {
  exportacionId: string;
  cultivoId: string;
  /** Resultado del envío o, si otro lo ha sustituido, el vigente del cultivo */
  resultadoId: string | null;
  /** `false` si un envío posterior de la misma campaña lo ha sustituido */
  vigente: boolean;
  /** Si el envío creó la cuenta del propietario (se le avisó por correo) */
  cuentaCreada: boolean;
}

/** Cuerpo de los errores de la ingesta */
export class IngestaErrorDto {
  code: string;
  message: string;
}
