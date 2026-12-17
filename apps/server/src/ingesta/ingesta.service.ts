import { Injectable, Logger } from '@nestjs/common';
import generator from 'generate-password';
import { Prisma } from '../generated/prisma/client';
import type { EnvioCapture } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '../mailer/mailer.service';
import { hashPassword } from '../auth/auth.helpers';
import { errorMessage } from '../common/helpers/error.helper';
import type { CaptureStrategy } from '../capture/strategies/capture-strategy.interface';
import { SigpacCaptureStrategy } from '../capture/strategies/sigpac-capture.strategy';
import { CatastroCaptureStrategy } from '../capture/strategies/catastro-capture.strategy';
import { PredialCaptureStrategy } from '../capture/strategies/predial-capture.strategy';
import type {
  IngestaCaptureDto,
  IngestaCaptureRespuestaDto,
} from './dto/ingesta-capture.dto';
import {
  condicionIdentificador,
  datosCultivo,
  datosResultadoV2,
  metadatosParcela,
  parseFecha,
} from './ingesta.conversion';
import { IngestaException } from './ingesta.errores';

/** Cuenta nueva del propietario, con la contraseña que se le envía por correo */
type CuentaNueva = { password: string; passwordHash: string };

@Injectable()
export class IngestaService {
  private readonly logger = new Logger(IngestaService.name);
  private readonly strategies: Record<
    IngestaCaptureDto['parcela']['identificador']['tipo'],
    CaptureStrategy
  >;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailerService: MailerService,
    sigpacStrategy: SigpacCaptureStrategy,
    catastroStrategy: CatastroCaptureStrategy,
    predialStrategy: PredialCaptureStrategy,
  ) {
    this.strategies = {
      sigpac: sigpacStrategy,
      catastro: catastroStrategy,
      predial: predialStrategy,
    };
  }

  /**
   * Guarda un envío de LCA-Capture. Idempotente por `exportacionId`: si ya se
   * recibió con la misma huella devuelve lo mismo sin crear nada (ni enviar
   * otro correo); con otra huella, 409 `EXPORTACION_DISTINTA`.
   *
   * Como en el v1: propietario por correo (se crea y se le avisa si no
   * existe), parcela por su identificador y cultivo por parcela + inicio de
   * campaña, cuyo resultado se sustituye (un resultado por parcela y campaña).
   * Novedades: la parcela de otro propietario es 409, y una parcela nueva que
   * no se puede localizar es 422 (no se guarda nada).
   */
  async ingerir(
    dto: IngestaCaptureDto,
    huella: string,
  ): Promise<IngestaCaptureRespuestaDto> {
    try {
      return await this.ingerirUnaVez(dto, huella);
    } catch (error) {
      // Dos envíos simultáneos (el mismo o dos de la misma parcela) chocan
      // con un índice único: el segundo se repite y encuentra lo del primero
      if (esConflictoUnico(error)) return this.ingerirUnaVez(dto, huella);
      throw error;
    }
  }

  private async ingerirUnaVez(
    dto: IngestaCaptureDto,
    huella: string,
  ): Promise<IngestaCaptureRespuestaDto> {
    const previo = await this.prisma.envioCapture.findUnique({
      where: { exportacionId: dto.exportacionId },
    });
    if (previo) return this.repetido(previo, huella);

    this.comprobarCoherencia(dto);
    const fechaInicio = parseFecha(dto.campania.fechaInicio);
    const fechaFin = parseFecha(dto.campania.fechaFin);
    if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) {
      throw new IngestaException(
        'CUERPO_INVALIDO',
        'Las fechas de la campaña no son válidas',
      );
    }

    const email = dto.propietario.email.trim();
    const [usuario, parcela] = await Promise.all([
      this.prisma.usuario.findUnique({
        where: { email },
        select: { id: true },
      }),
      this.prisma.parcela.findFirst({
        where: condicionIdentificador(dto.parcela.identificador),
        select: { id: true, idPropietario: true },
      }),
    ]);

    if (parcela && parcela.idPropietario !== usuario?.id) {
      throw new IngestaException(
        'PARCELA_DE_OTRO_PROPIETARIO',
        'La parcela ya está en LCA-Compare a nombre de otra cuenta',
      );
    }

    // Lo externo (catastros y argon2) va antes de la transacción
    const localizacion = parcela
      ? null
      : await this.strategies[dto.parcela.identificador.tipo].resolveParcela(
          metadatosParcela(dto.parcela),
        );
    if (localizacion && !localizacion.polygon) {
      throw new IngestaException(
        'PARCELA_NO_LOCALIZADA',
        'No se ha podido obtener la geometría de la parcela de su catastro',
      );
    }
    const cuentaNueva = usuario ? null : await this.prepararCuenta();

    const envio = await this.prisma.$transaction(async (tx) => {
      const idPropietario =
        usuario?.id ??
        (
          await tx.usuario.create({
            data: {
              nombre: dto.propietario.nombre,
              apellidos: dto.propietario.apellidos ?? '',
              email,
              passwordHash: cuentaNueva!.passwordHash,
              rol: 'usuario',
            },
            select: { id: true },
          })
        ).id;

      let idParcela = parcela?.id;
      if (!idParcela) {
        const creada = await tx.parcela.create({
          data: {
            ...condicionIdentificador(dto.parcela.identificador),
            nombre: dto.parcela.nombre,
            idPropietario,
            idPoblacion: localizacion?.poblacion?.id ?? null,
          },
          select: { id: true },
        });
        idParcela = creada.id;
        await tx.$executeRaw`
          UPDATE "Parcela"
          SET "geom" = ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(localizacion!.polygon!.geometry)}), 4326)
          WHERE "id" = ${idParcela}
        `;
      }

      const idImpacto = await this.metodoImpacto(tx, dto);
      const resultado = await tx.resultadoImpacto.create({
        data: {
          datos: datosResultadoV2(dto.resultado),
          versionDatos: 2,
          idImpacto,
        },
        select: { id: true },
      });

      const datos = datosCultivo(
        dto.cultivo,
        dto.campania,
        fechaInicio,
        fechaFin,
      );
      const existente = await tx.cultivo.findUnique({
        where: {
          fechaInicioCampania_idParcela: {
            fechaInicioCampania: fechaInicio,
            idParcela,
          },
        },
        select: { id: true, idResultadoImpacto: true },
      });
      let idCultivo: string;
      if (existente) {
        // Un resultado por parcela y campaña: el nuevo sustituye al anterior
        await tx.cultivo.update({
          where: { id: existente.id },
          data: { ...datos, idResultadoImpacto: resultado.id },
        });
        if (existente.idResultadoImpacto) {
          // El envío que lo trajo deja de ser el vigente (la clave ajena lo
          // haría también, con ON DELETE SET NULL)
          await tx.envioCapture.updateMany({
            where: { idResultadoImpacto: existente.idResultadoImpacto },
            data: { idResultadoImpacto: null },
          });
          await tx.resultadoImpacto.delete({
            where: { id: existente.idResultadoImpacto },
          });
        }
        idCultivo = existente.id;
      } else {
        const creado = await tx.cultivo.create({
          data: {
            ...datos,
            fechaInicioCampania: fechaInicio,
            idParcela,
            idResultadoImpacto: resultado.id,
          },
          select: { id: true },
        });
        idCultivo = creado.id;
      }

      return tx.envioCapture.create({
        data: {
          exportacionId: dto.exportacionId,
          encuestaId: dto.encuesta.id,
          encuestaRevision: dto.encuesta.revision,
          plantillaCultivo: dto.resultado.plantilla.cultivo,
          plantillaRevision: dto.resultado.plantilla.revision,
          plantillaHuella: dto.resultado.plantilla.huella,
          huellaCuerpo: huella,
          cuentaCreada: cuentaNueva !== null,
          idCultivo,
          idResultadoImpacto: resultado.id,
        },
      });
    });

    // Tras confirmar: el correo de alta no debe impedir la ingesta
    if (cuentaNueva) {
      try {
        await this.mailerService.sendNewUserMail(email, cuentaNueva.password);
      } catch (error) {
        this.logger.error(
          `New-user mail failed for envío ${envio.exportacionId}: ${errorMessage(error)}`,
        );
      }
    }

    return {
      exportacionId: envio.exportacionId,
      cultivoId: envio.idCultivo,
      resultadoId: envio.idResultadoImpacto,
      vigente: true,
      cuentaCreada: envio.cuentaCreada,
    };
  }

  /** Respuesta a un envío ya recibido, con el estado actual de su campaña */
  private async repetido(
    envio: EnvioCapture,
    huella: string,
  ): Promise<IngestaCaptureRespuestaDto> {
    if (envio.huellaCuerpo !== huella) {
      throw new IngestaException(
        'EXPORTACION_DISTINTA',
        'Ya se recibió un envío con este exportacionId y otro contenido',
      );
    }
    const cultivo = await this.prisma.cultivo.findUnique({
      where: { id: envio.idCultivo },
      select: { idResultadoImpacto: true },
    });
    const vigente =
      envio.idResultadoImpacto !== null &&
      envio.idResultadoImpacto === cultivo?.idResultadoImpacto;
    return {
      exportacionId: envio.exportacionId,
      cultivoId: envio.idCultivo,
      resultadoId: vigente
        ? envio.idResultadoImpacto
        : (cultivo?.idResultadoImpacto ?? null),
      vigente,
      cuentaCreada: envio.cuentaCreada,
    };
  }

  /** Lo que el esquema no puede comprobar: identificadores que deben coincidir */
  private comprobarCoherencia(dto: IngestaCaptureDto) {
    const { resultado } = dto;
    const fallos = [
      resultado.exportacionId !== dto.exportacionId &&
        'resultado.exportacionId no coincide con exportacionId',
      (resultado.encuesta.id !== dto.encuesta.id ||
        resultado.encuesta.revision !== dto.encuesta.revision) &&
        'resultado.encuesta no coincide con encuesta',
      new Set(resultado.categorias.map((c) => c.clave)).size !==
        resultado.categorias.length &&
        'resultado.categorias tiene claves repetidas',
    ].filter((f): f is string => typeof f === 'string');
    if (fallos.length) {
      throw new IngestaException('CUERPO_INVALIDO', fallos.join('; '));
    }
  }

  private async prepararCuenta(): Promise<CuentaNueva> {
    const password = generator.generate({ length: 10, uppercase: false });
    return { password, passwordHash: await hashPassword(password) };
  }

  /**
   * Método del resultado: el que llega (se da de alta si Compare no lo tiene;
   * un nombre distinto no cambia el guardado) o, si no llega, el método por
   * defecto, como en el v1
   */
  private async metodoImpacto(
    tx: Prisma.TransactionClient,
    dto: IngestaCaptureDto,
  ): Promise<string> {
    const metodo = dto.resultado.metodo;
    if (!metodo) {
      const porDefecto = process.env.DEFAULT_IMPACT_METHOD_UUID;
      if (!porDefecto) throw new Error('DEFAULT_IMPACT_METHOD_UUID is not set');
      return porDefecto;
    }
    await tx.metodoImpacto.upsert({
      where: { id: metodo.id },
      create: { id: metodo.id, nombre: metodo.nombre },
      update: {},
    });
    return metodo.id;
  }
}

function esConflictoUnico(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
