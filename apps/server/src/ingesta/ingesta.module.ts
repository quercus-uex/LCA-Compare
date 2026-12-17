import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PrismaService } from '../prisma/prisma.service';
import { MailerModule } from '../mailer/mailer.module';
import { PoblacionModule } from '../poblacion/poblacion.module';
import { OrganizacionAccesoModule } from '../organizacion/organizacion-acceso.module';
import { SigpacService } from '../sigpac/sigpac.service';
import { CatastroService } from '../catastro/catastro.service';
import { PredialService } from '../predial/predial.service';
import { SigpacCaptureStrategy } from '../capture/strategies/sigpac-capture.strategy';
import { CatastroCaptureStrategy } from '../capture/strategies/catastro-capture.strategy';
import { PredialCaptureStrategy } from '../capture/strategies/predial-capture.strategy';
import { IngestaController } from './ingesta.controller';
import { IngestaService } from './ingesta.service';
import { EnvioController } from './envio.controller';

/**
 * Ingesta v2 desde LCA-Capture (`PUT /ingesta/capture/:exportacionId`) y su
 * enlace estable (`GET /envios/:exportacionId`). El `POST /capture` del v1
 * sigue en `CaptureModule`, sin cambios.
 */
@Module({
  imports: [
    HttpModule,
    MailerModule,
    PoblacionModule,
    OrganizacionAccesoModule,
  ],
  controllers: [IngestaController, EnvioController],
  providers: [
    PrismaService,
    IngestaService,
    SigpacService,
    CatastroService,
    PredialService,
    SigpacCaptureStrategy,
    CatastroCaptureStrategy,
    PredialCaptureStrategy,
  ],
})
export class IngestaModule {}
