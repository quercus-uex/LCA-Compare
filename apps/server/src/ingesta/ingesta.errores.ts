import { HttpException, HttpStatus } from '@nestjs/common';

/** Códigos de error de la ingesta (cuerpo `{ code, message }`) */
export const CODIGOS_ERROR_INGESTA = {
  CUERPO_INVALIDO: HttpStatus.BAD_REQUEST,
  NO_AUTORIZADO: HttpStatus.UNAUTHORIZED,
  INGESTA_NO_CONFIGURADA: HttpStatus.SERVICE_UNAVAILABLE,
  EXPORTACION_DISTINTA: HttpStatus.CONFLICT,
  PARCELA_DE_OTRO_PROPIETARIO: HttpStatus.CONFLICT,
  PARCELA_NO_LOCALIZADA: HttpStatus.UNPROCESSABLE_ENTITY,
  ERROR_INTERNO: HttpStatus.INTERNAL_SERVER_ERROR,
} as const;

export type CodigoErrorIngesta = keyof typeof CODIGOS_ERROR_INGESTA;

export type CuerpoErrorIngesta = { code: CodigoErrorIngesta; message: string };

export class IngestaException extends HttpException {
  constructor(
    readonly code: CodigoErrorIngesta,
    message: string,
  ) {
    super(
      { code, message } satisfies CuerpoErrorIngesta,
      CODIGOS_ERROR_INGESTA[code],
    );
  }
}
