import {
  Body,
  Controller,
  HttpCode,
  Param,
  Put,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  IngestaCaptureDto,
  IngestaCaptureRespuestaDto,
  IngestaErrorDto,
} from './dto/ingesta-capture.dto';
import { IngestaApiKeyGuard } from './ingesta-api-key.guard';
import { CABECERA_CLAVE_INGESTA } from './ingesta-clave';
import { IngestaExceptionFilter } from './ingesta-exception.filter';
import { huellaCuerpo } from './ingesta.conversion';
import { IngestaException } from './ingesta.errores';
import { IngestaService } from './ingesta.service';

@ApiTags('Ingesta desde LCA-Capture')
@Controller('/ingesta/capture')
@UseGuards(IngestaApiKeyGuard)
@UseFilters(IngestaExceptionFilter)
export class IngestaController {
  constructor(private readonly ingestaService: IngestaService) {}

  @Put(':exportacionId')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Recibir un resultado de ACV enviado por LCA-Capture',
    description:
      'Idempotente por exportacionId: repetir el mismo envío devuelve lo mismo sin crear nada; con otro contenido, 409 EXPORTACION_DISTINTA. Crea la cuenta del propietario si no existe (y le avisa por correo), la parcela si no existe y sustituye el resultado de la misma parcela y campaña. Errores con { code, message }.',
  })
  @ApiHeader({ name: CABECERA_CLAVE_INGESTA, required: true })
  @ApiOkResponse({ type: IngestaCaptureRespuestaDto })
  @ApiBadRequestResponse({
    type: IngestaErrorDto,
    description: 'CUERPO_INVALIDO',
  })
  @ApiUnauthorizedResponse({
    type: IngestaErrorDto,
    description: 'NO_AUTORIZADO',
  })
  @ApiConflictResponse({
    type: IngestaErrorDto,
    description: 'EXPORTACION_DISTINTA o PARCELA_DE_OTRO_PROPIETARIO',
  })
  @ApiUnprocessableEntityResponse({
    type: IngestaErrorDto,
    description: 'PARCELA_NO_LOCALIZADA',
  })
  @ApiServiceUnavailableResponse({
    type: IngestaErrorDto,
    description: 'INGESTA_NO_CONFIGURADA',
  })
  async put(
    @Param('exportacionId') exportacionId: string,
    @Body() body: IngestaCaptureDto,
    @Req() req: Request,
  ): Promise<IngestaCaptureRespuestaDto> {
    if (body.exportacionId !== exportacionId) {
      throw new IngestaException(
        'CUERPO_INVALIDO',
        'El exportacionId del cuerpo no coincide con el de la ruta',
      );
    }
    // Huella del cuerpo tal como llegó (antes de validarlo y transformarlo)
    return this.ingestaService.ingerir(body, huellaCuerpo(req.body));
  }
}
