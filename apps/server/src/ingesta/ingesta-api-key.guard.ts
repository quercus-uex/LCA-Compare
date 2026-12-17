import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { CABECERA_CLAVE_INGESTA, comprobarClaveIngesta } from './ingesta-clave';

/**
 * Exige la clave de la ingesta. El middleware del cuerpo ya la comprueba antes
 * de leerlo (`ingesta-body.middleware.ts`); el guard la vuelve a exigir por si
 * la ruta se alcanzara sin él.
 */
@Injectable()
export class IngestaApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    comprobarClaveIngesta(request.headers[CABECERA_CLAVE_INGESTA]);
    return true;
  }
}
