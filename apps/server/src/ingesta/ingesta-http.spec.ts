import 'reflect-metadata';
import { PassThrough } from 'node:stream';
import type { ServerResponse } from 'node:http';
import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { comprobarClaveIngesta } from './ingesta-clave';
import { middlewareCuerpoIngesta } from './ingesta-body.middleware';
import { IngestaExceptionFilter } from './ingesta-exception.filter';
import { IngestaException } from './ingesta.errores';
import { IngestaCaptureDto } from './dto/ingesta-capture.dto';
import { IngestaController } from './ingesta.controller';
import type { IngestaService } from './ingesta.service';
import { huellaCuerpo } from './ingesta.conversion';

const CLAVE = 'clave-de-prueba';

function cuerpoValido() {
  const exportacionId = '8d3c6f0e-1b2a-4c5d-9e8f-0a1b2c3d4e5f';
  const encuesta = { id: '5f0c9a54-0d6a-4d55-9d3b-2b4b2f6f1a10', revision: 1 };
  return {
    version: 1,
    exportacionId,
    encuesta,
    propietario: { email: 'ana@example.com', nombre: 'Ana', apellidos: null },
    parcela: {
      nombre: 'La Vega',
      identificador: {
        tipo: 'sigpac',
        provincia: 6,
        municipio: 15,
        agregado: 0,
        zona: 0,
        poligono: 3,
        parcela: 45,
      },
    },
    campania: {
      anioCosecha: 2026,
      fechaInicio: '2025-11-01',
      fechaFin: '2026-10-31',
      duracionCicloDias: null,
    },
    cultivo: {
      codigo: 'olivo',
      nombre: 'Olivo',
      superficieHa: 2,
      produccionTHa: 6,
      consumoAguaM3Ha: null,
    },
    resultado: {
      versionResultado: 2,
      plantilla: { cultivo: 'olivo', revision: 1, huella: 'b'.repeat(64) },
      encuesta,
      exportacionId,
      unidadFuncional: { cantidad: 1, unidad: 'kg' },
      categorias: [
        {
          clave: 'riego',
          nombre: 'Riego',
          impactos: [{ category: 'GWP', amount: 1, unit: 'kg CO2 eq' }],
        },
      ],
      total: [{ category: 'GWP', amount: 1, unit: 'kg CO2 eq' }],
      avisos: [],
      inventario: [],
      descartados: { avisos: 0, inventario: 0 },
    },
  };
}

describe('comprobarClaveIngesta', () => {
  const codigo = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      expect(e).toBeInstanceOf(IngestaException);
      const error = e as IngestaException;
      return [error.getStatus(), error.code];
    }
    return null;
  };

  it('answers 503 INGESTA_NO_CONFIGURADA when the server has no key', () => {
    expect(codigo(() => comprobarClaveIngesta(CLAVE, undefined))).toEqual([
      503,
      'INGESTA_NO_CONFIGURADA',
    ]);
    expect(codigo(() => comprobarClaveIngesta(CLAVE, '  '))).toEqual([
      503,
      'INGESTA_NO_CONFIGURADA',
    ]);
  });

  it.each([
    ['a missing header', undefined],
    ['a wrong key', 'otra-clave'],
    ['a prefix of the key', 'clave'],
    ['an empty header', ''],
  ])('answers 401 NO_AUTORIZADO for %s', (_name, cabecera) => {
    expect(codigo(() => comprobarClaveIngesta(cabecera, CLAVE))).toEqual([
      401,
      'NO_AUTORIZADO',
    ]);
  });

  it('accepts the right key (also as the first of repeated headers)', () => {
    expect(codigo(() => comprobarClaveIngesta(CLAVE, CLAVE))).toBeNull();
    expect(codigo(() => comprobarClaveIngesta([CLAVE], CLAVE))).toBeNull();
  });
});

describe('middlewareCuerpoIngesta', () => {
  const original = process.env.CAPTURE_INGESTA_API_KEY;
  beforeEach(() => {
    process.env.CAPTURE_INGESTA_API_KEY = CLAVE;
  });
  afterAll(() => {
    process.env.CAPTURE_INGESTA_API_KEY = original;
  });

  function peticion(
    cuerpo: string,
    headers: Record<string, string> = {},
    method = 'PUT',
  ) {
    const req = new PassThrough() as PassThrough & {
      method: string;
      headers: Record<string, string>;
      body?: unknown;
      _body?: boolean;
    };
    req.method = method;
    req.headers = {
      'content-type': 'application/json',
      'x-api-key': CLAVE,
      ...headers,
    };
    req.end(cuerpo);
    return req;
  }

  function ejecutar(req: ReturnType<typeof peticion>, limite?: number) {
    return new Promise<{
      siguiente: boolean;
      status?: number;
      body?: unknown;
    }>((resolve) => {
      const res = {
        statusCode: 200,
        headersSent: false,
        setHeader: jest.fn(),
        end(texto: string) {
          resolve({
            siguiente: false,
            status: res.statusCode,
            body: JSON.parse(texto),
          });
        },
      };
      middlewareCuerpoIngesta(limite)(
        req as never,
        res as unknown as ServerResponse,
        () => resolve({ siguiente: true }),
      );
    });
  }

  it('parses the JSON body above the general 100 kB limit and lets it through', async () => {
    const cuerpo = { ...cuerpoValido(), relleno: 'x'.repeat(200_000) };
    const req = peticion(JSON.stringify(cuerpo));

    const resultado = await ejecutar(req);

    expect(resultado.siguiente).toBe(true);
    expect(req.body).toEqual(cuerpo);
    expect(req._body).toBe(true);
  });

  it('checks the key before reading the body', async () => {
    const req = peticion('{ no es json', { 'x-api-key': 'mala' });

    await expect(ejecutar(req)).resolves.toEqual({
      siguiente: false,
      status: 401,
      body: { code: 'NO_AUTORIZADO', message: expect.any(String) },
    });
  });

  it('answers 503 when the ingest is not configured', async () => {
    delete process.env.CAPTURE_INGESTA_API_KEY;

    await expect(ejecutar(peticion('{}'))).resolves.toMatchObject({
      status: 503,
      body: { code: 'INGESTA_NO_CONFIGURADA' },
    });
  });

  it.each([
    ['invalid JSON', '{ no es json', {}],
    ['a JSON array', '[]', {}],
    ['a non-JSON content type', '{}', { 'content-type': 'text/plain' }],
  ])('rejects %s with 400 CUERPO_INVALIDO', async (_name, cuerpo, headers) => {
    await expect(ejecutar(peticion(cuerpo, headers))).resolves.toMatchObject({
      status: 400,
      body: { code: 'CUERPO_INVALIDO' },
    });
  });

  it('rejects a body over the limit', async () => {
    await expect(
      ejecutar(peticion(JSON.stringify({ a: 'x'.repeat(100) }), {}), 50),
    ).resolves.toMatchObject({
      status: 400,
      body: { code: 'CUERPO_INVALIDO' },
    });
    await expect(
      ejecutar(peticion('{}', { 'content-length': '1000' }), 50),
    ).resolves.toMatchObject({
      status: 400,
      body: { code: 'CUERPO_INVALIDO' },
    });
  });

  it('leaves other methods to the rest of the app', async () => {
    await expect(ejecutar(peticion('', {}, 'GET'))).resolves.toEqual({
      siguiente: true,
    });
  });
});

describe('IngestaExceptionFilter', () => {
  let status: jest.Mock;
  let json: jest.Mock;
  let host: ArgumentsHost;

  beforeEach(() => {
    json = jest.fn();
    status = jest.fn().mockReturnValue({ json });
    host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
  });

  it('turns validation errors into 400 CUERPO_INVALIDO with { code, message }', () => {
    new IngestaExceptionFilter().catch(
      new BadRequestException(['version must be one of 1', 'x is wrong']),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      code: 'CUERPO_INVALIDO',
      message: 'version must be one of 1; x is wrong',
    });
  });

  it('keeps the code of the ingest errors', () => {
    new IngestaExceptionFilter().catch(
      new IngestaException('PARCELA_DE_OTRO_PROPIETARIO', 'otra cuenta'),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      code: 'PARCELA_DE_OTRO_PROPIETARIO',
      message: 'otra cuenta',
    });
  });

  it('hides unexpected errors behind 500 ERROR_INTERNO', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    new IngestaExceptionFilter().catch(
      new Error('SELECT * FROM secreto'),
      host,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      code: 'ERROR_INTERNO',
      message: expect.not.stringContaining('secreto'),
    });
  });
});

describe('IngestaCaptureDto', () => {
  const errores = (plain: object) =>
    validateSync(plainToInstance(IngestaCaptureDto, plain), {
      whitelist: true,
    });

  it('accepts the contract body, with nulls where it allows them', () => {
    expect(errores(cuerpoValido())).toEqual([]);
  });

  it('accepts catastro and predial identifiers with their reference', () => {
    for (const tipo of ['catastro', 'predial']) {
      const cuerpo = cuerpoValido();
      (cuerpo.parcela as { identificador: object }).identificador = {
        tipo,
        referencia: 'ABC123456789',
      };
      expect(errores(cuerpo)).toEqual([]);
    }
  });

  /* eslint-disable @typescript-eslint/no-unsafe-member-access --
     cada caso estropea a propósito una parte del cuerpo */
  it.each([
    ['a missing nested object', (c: any) => delete c.parcela],
    ['an unknown version', (c: any) => (c.version = 2)],
    [
      'an unknown identifier type',
      (c: any) => (c.parcela.identificador.tipo = 'otro'),
    ],
    [
      'a SIGPAC identifier without its parcel',
      (c: any) => delete c.parcela.identificador.parcela,
    ],
    [
      'a cadastral identifier without reference',
      (c: any) => (c.parcela.identificador = { tipo: 'catastro' }),
    ],
    ['a non-positive area', (c: any) => (c.cultivo.superficieHa = 0)],
    [
      'a negative water consumption',
      (c: any) => (c.cultivo.consumoAguaM3Ha = -1),
    ],
    ['a malformed date', (c: any) => (c.campania.fechaInicio = '01/11/2025')],
    ['an empty total', (c: any) => (c.resultado.total = [])],
    [
      'an impact without amount',
      (c: any) => delete c.resultado.categorias[0].impactos[0].amount,
    ],
    ['another result version', (c: any) => (c.resultado.versionResultado = 1)],
    [
      'a functional unit other than kg',
      (c: any) => (c.resultado.unidadFuncional.unidad = 'ha'),
    ],
    ['a bad e-mail', (c: any) => (c.propietario.email = 'no-es-correo')],
    ['a non-UUID exportacionId', (c: any) => (c.exportacionId = '123')],
  ])('rejects %s', (_name, cambiar) => {
    const cuerpo = cuerpoValido();
    cambiar(cuerpo);
    expect(errores(cuerpo).length).toBeGreaterThan(0);
  });
  /* eslint-enable @typescript-eslint/no-unsafe-member-access */
});

describe('IngestaController', () => {
  it('rejects a body whose exportacionId is not the one in the route', async () => {
    const ingerir = jest.fn();
    const controller = new IngestaController({
      ingerir,
    } as unknown as IngestaService);
    const cuerpo = cuerpoValido();

    await expect(
      controller.put(
        'f'.repeat(8) + '-0000-4000-8000-000000000000',
        cuerpo as unknown as IngestaCaptureDto,
        { body: cuerpo } as never,
      ),
    ).rejects.toMatchObject({ code: 'CUERPO_INVALIDO' });
    expect(ingerir).not.toHaveBeenCalled();
  });

  it('passes the fingerprint of the body as it arrived', async () => {
    const ingerir = jest.fn().mockResolvedValue({ vigente: true });
    const controller = new IngestaController({
      ingerir,
    } as unknown as IngestaService);
    const cuerpo = cuerpoValido();
    const validado = plainToInstance(IngestaCaptureDto, cuerpo);

    await controller.put(cuerpo.exportacionId, validado, {
      body: cuerpo,
    } as never);

    expect(ingerir).toHaveBeenCalledWith(validado, huellaCuerpo(cuerpo));
    // La huella no depende del orden de las claves
    expect(huellaCuerpo({ b: 1, a: [{ d: 2, c: 3 }] })).toBe(
      huellaCuerpo({ a: [{ c: 3, d: 2 }], b: 1 }),
    );
  });
});
