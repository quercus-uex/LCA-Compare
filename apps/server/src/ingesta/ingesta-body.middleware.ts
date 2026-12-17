import type { IncomingMessage, ServerResponse } from 'node:http';
import { CABECERA_CLAVE_INGESTA, comprobarClaveIngesta } from './ingesta-clave';
import { IngestaException } from './ingesta.errores';

/**
 * Tamaño máximo del cuerpo de la ingesta. El resultado de LCA-Bridge lleva el
 * inventario (hasta 20 000 intercambios en Capture), muy por encima del límite
 * de 100 kB del analizador JSON general, que no se sube para el resto de rutas.
 */
export const LIMITE_CUERPO_INGESTA_BYTES = 32 * 1024 * 1024;

/** Ruta (sin el prefijo `/api` de Nginx) en la que se monta el middleware */
export const RUTA_INGESTA_CAPTURE = '/ingesta/capture';

type Peticion = IncomingMessage & { body?: unknown; _body?: boolean };

function responder(res: ServerResponse, error: IngestaException) {
  if (res.headersSent) return;
  res.statusCode = error.getStatus();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(error.getResponse()));
}

const cuerpoInvalido = (message: string) =>
  new IngestaException('CUERPO_INVALIDO', message);

/**
 * Lee el cuerpo JSON de `PUT /ingesta/capture/:exportacionId` antes que el
 * analizador general de Nest (se monta en `main.ts` con `app.use`, que lo
 * registra antes que él; el general ya no lo vuelve a leer). Comprueba la
 * clave **antes** de leer el cuerpo, así que sin clave no se acepta ni un byte.
 * Los errores salen con `{ code, message }`, como los del controlador.
 */
export function middlewareCuerpoIngesta(
  limite = LIMITE_CUERPO_INGESTA_BYTES,
): (
  req: Peticion,
  res: ServerResponse,
  next: (error?: unknown) => void,
) => void {
  return (req, res, next) => {
    if (req.method !== 'PUT' || req._body) return next();

    try {
      comprobarClaveIngesta(req.headers[CABECERA_CLAVE_INGESTA]);
    } catch (error) {
      if (error instanceof IngestaException) return responder(res, error);
      return next(error);
    }

    const tipo = req.headers['content-type'] ?? '';
    if (!/^application\/(?:[\w.+-]+\+)?json\b/i.test(tipo)) {
      return responder(res, cuerpoInvalido('El cuerpo debe ser JSON'));
    }
    const declarado = Number(req.headers['content-length']);
    if (Number.isFinite(declarado) && declarado > limite) {
      res.setHeader('Connection', 'close');
      return responder(
        res,
        cuerpoInvalido(`El cuerpo supera el máximo de ${limite} bytes`),
      );
    }

    const trozos: Buffer[] = [];
    let tamano = 0;
    let excedido = false;
    req.on('data', (trozo: Buffer) => {
      tamano += trozo.length;
      if (tamano > limite) excedido = true;
      // Lo que pasa del límite se descarta mientras termina de llegar
      if (!excedido) trozos.push(trozo);
    });
    req.on('error', (error) => next(error));
    req.on('end', () => {
      if (excedido) {
        return responder(
          res,
          cuerpoInvalido(`El cuerpo supera el máximo de ${limite} bytes`),
        );
      }
      let cuerpo: unknown;
      try {
        cuerpo = JSON.parse(Buffer.concat(trozos).toString('utf8'));
      } catch {
        return responder(res, cuerpoInvalido('El cuerpo no es un JSON válido'));
      }
      if (
        typeof cuerpo !== 'object' ||
        cuerpo === null ||
        Array.isArray(cuerpo)
      ) {
        return responder(
          res,
          cuerpoInvalido('El cuerpo debe ser un objeto JSON'),
        );
      }
      req.body = cuerpo;
      req._body = true;
      next();
    });
  };
}
