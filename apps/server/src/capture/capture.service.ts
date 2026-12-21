import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { CaptureInputDto } from './dto/capture-input.dto';
import { ParcelaService } from '../parcela/parcela.service';
import { Parcela, Cultivo } from '../generated/prisma/client';
import { UsuarioPublico, UsuarioService } from '../usuario/usuario.service';
import { MailerService } from '../mailer/mailer.service';
import generator from 'generate-password';
import { DateTime } from 'luxon';
import { CultivoService } from '../cultivo/cultivo.service';
import { ResultadoImpactoService } from '../resultadoimpacto/resultado-impacto.service';
import type {
  CaptureStrategy,
  ParcelaMetadata,
} from './strategies/capture-strategy.interface';
import { SigpacCaptureStrategy } from './strategies/sigpac-capture.strategy';
import { CatastroCaptureStrategy } from './strategies/catastro-capture.strategy';
import { PredialCaptureStrategy } from './strategies/predial-capture.strategy';
import { errorMessage } from '../common/helpers/error.helper';
import { hashPassword } from '../auth/auth.helpers';
import { toSigpacKey } from '../sigpac/sigpac.helpers';

@Injectable()
export class CaptureService {
  private readonly logger = new Logger(CaptureService.name);
  private readonly strategies: CaptureStrategy[];

  constructor(
    private readonly parcelaService: ParcelaService,
    private readonly usuarioService: UsuarioService,
    private readonly mailerService: MailerService,
    private readonly cultivoService: CultivoService,
    private readonly resultadoImpactoService: ResultadoImpactoService,
    sigpacStrategy: SigpacCaptureStrategy,
    catastroStrategy: CatastroCaptureStrategy,
    predialStrategy: PredialCaptureStrategy,
  ) {
    this.strategies = [sigpacStrategy, catastroStrategy, predialStrategy];
  }

  private selectStrategy(mParcela: ParcelaMetadata): CaptureStrategy {
    const strategy = this.strategies.find((s) => s.matches(mParcela));
    if (!strategy) {
      throw new BadRequestException(
        'Especifica un identificador de parcela (SIGPAC, Referencia catastral, Predial)',
      );
    }
    return strategy;
  }

  private async createParcela(
    idPropietario: string,
    mParcela: ParcelaMetadata,
  ): Promise<Parcela> {
    const strategy = this.selectStrategy(mParcela);
    const { polygon, poblacion, sigpacKey } =
      await strategy.resolveParcela(mParcela);

    const parcela = await this.parcelaService.create({
      sigpac: sigpacKey,
      refCat: mParcela.es_referencia_catastral,
      ptIdParcela: mParcela.pt_id_parcela_predial,
      nombre: mParcela.nombre,
      propietario: { connect: { id: idPropietario } },
      poblacion: poblacion ? { connect: { id: poblacion.id } } : undefined,
    });

    // La parcela se guarda aunque PostGIS rechace la geometría
    if (polygon) {
      try {
        await this.parcelaService.setGeom(parcela.id, polygon.geometry);
      } catch (error) {
        this.logger.warn(
          `Geometry could not be stored for parcela ${parcela.id}: ${errorMessage(error)}`,
        );
      }
    }

    return parcela;
  }

  async checkParcela(
    idPropietario: string,
    mParcela: CaptureInputDto['metadatos']['parcela'],
  ) {
    const sigpac = mParcela.es_sigpac?.provincia
      ? mParcela.es_sigpac
      : undefined;
    const refCat = mParcela.es_referencia_catastral || undefined;
    const ptIdParcela = mParcela.pt_id_parcela_predial || undefined;

    const conditions = [
      sigpac ? { sigpac: toSigpacKey(sigpac) } : null,
      refCat ? { refCat } : null,
      ptIdParcela ? { ptIdParcela } : null,
    ].filter((i) => i !== null);

    const parcelas = await this.parcelaService.findMany({
      where: {
        idPropietario,
        OR: conditions,
      },
    });

    if (parcelas.length === 0) {
      return await this.createParcela(idPropietario, mParcela);
    }
    return parcelas[0];
  }

  async checkUsuario(
    mUsuario: CaptureInputDto['metadatos']['usuario'],
  ): Promise<UsuarioPublico> {
    let usuario = await this.usuarioService.findOnePublic({
      email: mUsuario.email,
    });

    if (!usuario) {
      const password = generator.generate({ length: 10, uppercase: false });
      const passwordHash = await hashPassword(password);
      usuario = await this.usuarioService.create({
        nombre: mUsuario.nombre,
        apellidos: mUsuario.apellidos ?? '',
        email: mUsuario.email,
        passwordHash,
        rol: 'usuario',
      });

      // El correo de alta no debe impedir la ingesta: si falla, se registra
      try {
        await this.mailerService.sendNewUserMail(mUsuario.email, password);
      } catch (error) {
        this.logger.error(
          `New-user mail failed for user ${usuario.id}: ${errorMessage(error)}`,
        );
      }
    }

    return usuario;
  }

  async checkCultivo(
    idParcela: string,
    idResultadoImpacto: string,
    mCultivo: CaptureInputDto['metadatos']['cultivo'],
  ): Promise<Cultivo> {
    const fechaCultivo = DateTime.fromFormat(
      mCultivo.fecha_inicio_campania.toString(),
      'yyyyMMdd',
      { zone: 'utc' },
    );
    if (!fechaCultivo.isValid) {
      throw new BadRequestException(
        'La fecha de inicio de campaña del cultivo es inválida',
      );
    }

    let cultivo = await this.cultivoService.findOne({
      fechaInicioCampania_idParcela: {
        fechaInicioCampania: fechaCultivo.toJSDate(),
        idParcela: idParcela,
      },
    });

    // La API v1 de LCA-Bridge envía la producción en t/ha y el agua en m³/ha;
    // `Cultivo` guarda los totales de la campaña, en kg y m³, igual que la
    // ingesta de LCA-Capture (ingesta.conversion.ts)
    const superficie = mCultivo.superficie_cultivada;
    const datosCultivo = {
      produccion: mCultivo.produccion * 1000 * superficie,
      tipo: mCultivo.tipo,
      ciclo: mCultivo.ciclo,
      superficieCultivada: superficie,
      consumoAgua:
        mCultivo.consumo_agua === null
          ? null
          : mCultivo.consumo_agua * superficie,
      resultadoImpacto: { connect: { id: idResultadoImpacto } },
    };

    if (cultivo) {
      // Un reenvío corrige la campaña: se actualizan también sus datos, que
      // usan las estadísticas (rendimiento, agua, superficie)
      const idResultadoAnterior = cultivo.idResultadoImpacto;
      cultivo = await this.cultivoService.update({
        where: { id: cultivo.id },
        data: datosCultivo,
      });
      if (idResultadoAnterior) {
        await this.resultadoImpactoService.delete({ id: idResultadoAnterior });
      }
    } else {
      cultivo = await this.cultivoService.create({
        ...datosCultivo,
        fechaInicioCampania: fechaCultivo.toJSDate(),
        parcela: { connect: { id: idParcela } },
      });
    }

    return cultivo;
  }
}
