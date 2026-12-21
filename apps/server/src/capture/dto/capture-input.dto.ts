import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SigpacDto {
  @IsOptional()
  @IsInt()
  provincia?: number;

  @IsOptional()
  @IsInt()
  municipio?: number;

  @IsOptional()
  @IsInt()
  poligono?: number;

  @IsOptional()
  @IsInt()
  parcela?: number;
}

class MetadatosParcelaDto {
  @IsInt()
  id: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => SigpacDto)
  es_sigpac?: SigpacDto;

  @IsOptional()
  @IsString()
  es_referencia_catastral?: string;

  @IsOptional()
  @IsString()
  pt_id_parcela_predial?: string;

  @IsString()
  @IsNotEmpty()
  nombre: string;
}

// Rendimiento y dotación dividen por la superficie y la producción
class MetadatosCultivoDto {
  @IsInt()
  id: number;

  @IsInt()
  fecha_inicio_campania: number;

  @IsInt()
  fecha_fin_campania: number;

  @IsNumber()
  @IsPositive()
  superficie_cultivada: number;

  /** Producción en t/ha, como la envía la API v1 de LCA-Bridge. */
  @IsNumber()
  @IsPositive()
  produccion: number;

  /** Consumo de agua en m³/ha; `null` si no se conoce. */
  @ValidateIf((o: MetadatosCultivoDto) => o.consumo_agua !== null)
  @IsNumber()
  @Min(0)
  consumo_agua: number | null;

  @IsInt()
  @IsNotEmpty()
  ciclo: number;

  @IsString()
  @IsNotEmpty()
  tipo: string;
}

class MetadatosUsuarioDto {
  @IsInt()
  id: number;

  @IsString()
  @IsNotEmpty()
  nombre: string;

  @IsOptional()
  @IsString()
  apellidos?: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;
}

class MetadatosDto {
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => MetadatosParcelaDto)
  parcela: MetadatosParcelaDto;

  @IsNotEmpty()
  @ValidateNested()
  @Type(() => MetadatosCultivoDto)
  cultivo: MetadatosCultivoDto;

  @IsNotEmpty()
  @ValidateNested()
  @Type(() => MetadatosUsuarioDto)
  usuario: MetadatosUsuarioDto;
}

class ImpactoDto {
  @IsNotEmpty()
  @IsString()
  category: string;

  @IsNotEmpty()
  @IsNumber()
  amount: number;

  @IsNotEmpty()
  @IsString()
  unit: string;
}

class ResultadosDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoDto)
  impacto_fertilizantes: ImpactoDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoDto)
  impacto_manejo_cultivo: ImpactoDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoDto)
  impacto_pesticidas: ImpactoDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoDto)
  impacto_sistema_riego: ImpactoDto[];

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ImpactoDto)
  impacto_total: ImpactoDto[];
}

export class CaptureInputDto {
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => MetadatosDto)
  metadatos: MetadatosDto;

  @IsNotEmpty()
  @ValidateNested()
  @Type(() => ResultadosDto)
  resultado: ResultadosDto;
}
