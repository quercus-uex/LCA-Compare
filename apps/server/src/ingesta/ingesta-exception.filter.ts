import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { errorMessage } from '../common/helpers/error.helper';
import {
  CODIGOS_ERROR_INGESTA,
  type CuerpoErrorIngesta,
  IngestaException,
} from './ingesta.errores';

/**
 * Todos los errores de la ingesta salen con `{ code, message }`: los de
 * validación del `ValidationPipe` global pasan a 400 `CUERPO_INVALIDO` y los
 * inesperados a 500 `ERROR_INTERNO` (sin detalles en la respuesta).
 */
@Catch()
export class IngestaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(IngestaExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toBody(exception);
    response.status(status).json(body);
  }

  private toBody(exception: unknown): {
    status: number;
    body: CuerpoErrorIngesta;
  } {
    if (exception instanceof IngestaException) {
      return {
        status: exception.getStatus(),
        body: exception.getResponse() as CuerpoErrorIngesta,
      };
    }
    if (exception instanceof BadRequestException) {
      const response = exception.getResponse();
      const message =
        typeof response === 'object' &&
        response !== null &&
        'message' in response
          ? response.message
          : exception.message;
      return {
        status: CODIGOS_ERROR_INGESTA.CUERPO_INVALIDO,
        body: {
          code: 'CUERPO_INVALIDO',
          message: Array.isArray(message)
            ? message.join('; ')
            : String(message),
        },
      };
    }
    if (exception instanceof HttpException && exception.getStatus() < 500) {
      return {
        status: exception.getStatus(),
        body: { code: 'CUERPO_INVALIDO', message: exception.message },
      };
    }
    this.logger.error(`Ingesta failed: ${errorMessage(exception)}`);
    return {
      status: CODIGOS_ERROR_INGESTA.ERROR_INTERNO,
      body: {
        code: 'ERROR_INTERNO',
        message: 'Error interno al guardar el envío',
      },
    };
  }
}
