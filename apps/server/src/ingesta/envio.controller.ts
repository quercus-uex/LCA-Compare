import {
  Controller,
  Get,
  NotFoundException,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { EnvioCaptureDto } from 'common/api';
import { AuthGuard } from '../auth/auth.guard';
import { AuthUser, type UserJwt } from '../auth/auth-user.decorator';
import { ApiErrorDto } from '../common/dto/api-error.dto';
import { ApiResponseDto } from '../common/dto/api-response.dto';
import { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertPuedeVerCultivo } from '../resultadoimpacto/acceso-resultado';

class EnvioCaptureDtoClass implements EnvioCaptureDto {
  exportacionId: string;
  /** Resultado vigente de la campaña del envío (el que se abre) */
  idResultado: string | null;
  /** `false` si otro envío posterior de la misma campaña lo ha sustituido */
  vigente: boolean;
  fechaRecepcion: string;
}

@ApiTags('Resultado de ACV')
@ApiBearerAuth()
@Controller('/envios')
export class EnvioController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accesoService: OrganizacionAccesoService,
  ) {}

  @UseGuards(AuthGuard)
  @Get(':exportacionId')
  @ApiOperation({
    summary: 'Enlace estable a un envío de LCA-Capture',
    description:
      'Devuelve el resultado vigente de la parcela y campaña del envío y si es el de ese envío. Lo ve quien puede ver el resultado (el propietario o el administrador de una organización con la campaña consentida).',
  })
  @ApiOkResponse({ type: ApiResponseDto(EnvioCaptureDtoClass) })
  @ApiNotFoundResponse({ description: 'Envío desconocido' })
  @ApiUnauthorizedResponse({
    description:
      'Usuario no autenticado, o no es el propietario de la parcela ni tiene acceso a esa campaña',
    type: ApiErrorDto,
  })
  async get(
    @AuthUser() user: UserJwt,
    @Param('exportacionId') exportacionId: string,
  ): Promise<{ data: EnvioCaptureDto }> {
    const envio = await this.prisma.envioCapture.findUnique({
      where: { exportacionId },
      include: {
        cultivo: {
          select: {
            fechaInicioCampania: true,
            idResultadoImpacto: true,
            parcela: { select: { idPropietario: true } },
          },
        },
      },
    });
    if (!envio) throw new NotFoundException();
    await assertPuedeVerCultivo(this.accesoService, user.sub, envio.cultivo);

    const idResultado = envio.cultivo.idResultadoImpacto;
    return {
      data: {
        exportacionId: envio.exportacionId,
        idResultado,
        vigente:
          envio.idResultadoImpacto !== null &&
          envio.idResultadoImpacto === idResultado,
        fechaRecepcion: envio.fechaRecepcion.toISOString(),
      },
    };
  }
}
