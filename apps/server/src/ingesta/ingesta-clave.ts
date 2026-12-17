import { createHash, timingSafeEqual } from 'node:crypto';
import { IngestaException } from './ingesta.errores';

/** Variable con la clave que LCA-Capture envía en `x-api-key` */
export const VARIABLE_CLAVE_INGESTA = 'CAPTURE_INGESTA_API_KEY';
export const CABECERA_CLAVE_INGESTA = 'x-api-key';

const digest = (valor: string) => createHash('sha256').update(valor).digest();

/**
 * Comprueba la clave de la ingesta: 503 `INGESTA_NO_CONFIGURADA` si el
 * servidor no tiene clave y 401 `NO_AUTORIZADO` si la cabecera no coincide.
 * Compara los SHA-256 en tiempo constante (misma longitud siempre).
 */
export function comprobarClaveIngesta(
  cabecera: string | string[] | undefined,
  clave: string | undefined = process.env[VARIABLE_CLAVE_INGESTA],
): void {
  if (!clave?.trim()) {
    throw new IngestaException(
      'INGESTA_NO_CONFIGURADA',
      'La ingesta desde LCA-Capture no está configurada en este servidor',
    );
  }
  const recibida = Array.isArray(cabecera) ? cabecera[0] : cabecera;
  if (
    typeof recibida !== 'string' ||
    !timingSafeEqual(digest(recibida), digest(clave.trim()))
  ) {
    throw new IngestaException('NO_AUTORIZADO', 'Clave de API no válida');
  }
}
