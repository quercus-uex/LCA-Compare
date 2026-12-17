/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument --
   Prisma en memoria sin tipos: las filas son registros sueltos */
import { randomUUID } from 'node:crypto';
import type { Feature, Polygon } from 'geojson';
import generator from 'generate-password';
import { leerImpacto } from 'common/etapas';
import { IngestaService } from './ingesta.service';
import type { IngestaCaptureDto } from './dto/ingesta-capture.dto';
import { huellaCuerpo } from './ingesta.conversion';
import { IngestaException } from './ingesta.errores';
import type { PrismaService } from '../prisma/prisma.service';
import type { MailerService } from '../mailer/mailer.service';
import type { SigpacCaptureStrategy } from '../capture/strategies/sigpac-capture.strategy';
import type { CatastroCaptureStrategy } from '../capture/strategies/catastro-capture.strategy';
import type { PredialCaptureStrategy } from '../capture/strategies/predial-capture.strategy';
import { hashPassword } from '../auth/auth.helpers';

jest.mock('../auth/auth.helpers', () => ({ hashPassword: jest.fn() }));
jest.mock('generate-password', () => ({ generate: jest.fn() }));

type Fila = Record<string, any>;

/**
 * Prisma en memoria con lo que usa la ingesta: las tablas, sus índices únicos
 * y las claves ajenas que importan (el resultado borrado deja el envío sin
 * resultado). La transacción se ejecuta sobre las mismas tablas.
 */
class FakePrisma {
  usuarios: Fila[] = [];
  parcelas: Fila[] = [];
  cultivos: Fila[] = [];
  resultados: Fila[] = [];
  metodos: Fila[] = [{ id: 'ef-31', nombre: 'EF 3.1' }];
  envios: Fila[] = [];
  geoms = new Map<string, string>();

  private pick(fila: Fila | undefined, select?: Record<string, boolean>) {
    if (!fila) return null;
    if (!select) return { ...fila };
    return Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]]));
  }

  private matches(fila: Fila, where: Fila) {
    return Object.entries(where).every(([k, v]) => fila[k] === v);
  }

  usuario = {
    findUnique: ({ where, select }: Fila) =>
      Promise.resolve(
        this.pick(
          this.usuarios.find((u) => u.email === where.email),
          select,
        ),
      ),
    create: ({ data, select }: Fila) => {
      if (this.usuarios.some((u) => u.email === data.email))
        throw new Error('unique email');
      const fila = { id: randomUUID(), ...data };
      this.usuarios.push(fila);
      return Promise.resolve(this.pick(fila, select));
    },
  };

  parcela = {
    findFirst: ({ where, select }: Fila) =>
      Promise.resolve(
        this.pick(
          this.parcelas.find((p) => this.matches(p, where)),
          select,
        ),
      ),
    create: ({ data, select }: Fila) => {
      const fila = {
        id: randomUUID(),
        sigpac: null,
        refCat: null,
        ptIdParcela: null,
        ...data,
      };
      this.parcelas.push(fila);
      return Promise.resolve(this.pick(fila, select));
    },
  };

  cultivo = {
    findUnique: ({ where, select }: Fila) => {
      const clave = where.fechaInicioCampania_idParcela;
      const fila = clave
        ? this.cultivos.find(
            (c) =>
              c.idParcela === clave.idParcela &&
              c.fechaInicioCampania.getTime() ===
                clave.fechaInicioCampania.getTime(),
          )
        : this.cultivos.find((c) => c.id === where.id);
      return Promise.resolve(this.pick(fila, select));
    },
    create: ({ data, select }: Fila) => {
      const fila = { id: randomUUID(), ...data };
      this.cultivos.push(fila);
      return Promise.resolve(this.pick(fila, select));
    },
    update: ({ where, data }: Fila) => {
      const fila = this.cultivos.find((c) => c.id === where.id)!;
      Object.assign(fila, data);
      return Promise.resolve({ ...fila });
    },
  };

  resultadoImpacto = {
    create: ({ data, select }: Fila) => {
      if (!this.metodos.some((m) => m.id === data.idImpacto))
        throw new Error('foreign key idImpacto');
      const fila = { id: randomUUID(), ...data };
      this.resultados.push(fila);
      return Promise.resolve(this.pick(fila, select));
    },
    delete: ({ where }: Fila) => {
      this.resultados = this.resultados.filter((r) => r.id !== where.id);
      // ON DELETE SET NULL
      for (const e of this.envios)
        if (e.idResultadoImpacto === where.id) e.idResultadoImpacto = null;
      return Promise.resolve({ id: where.id });
    },
  };

  metodoImpacto = {
    upsert: ({ where, create }: Fila) => {
      if (!this.metodos.some((m) => m.id === where.id))
        this.metodos.push({ ...create });
      return Promise.resolve({ ...create });
    },
  };

  envioCapture = {
    findUnique: ({ where }: Fila) =>
      Promise.resolve(
        this.pick(
          this.envios.find((e) => e.exportacionId === where.exportacionId),
        ),
      ),
    create: ({ data }: Fila) => {
      if (this.envios.some((e) => e.exportacionId === data.exportacionId))
        throw new Error('unique exportacionId');
      const fila = {
        id: randomUUID(),
        fechaRecepcion: new Date('2026-12-17T10:00:00Z'),
        ...data,
      };
      this.envios.push(fila);
      return Promise.resolve({ ...fila });
    },
    updateMany: ({ where, data }: Fila) => {
      const filas = this.envios.filter((e) => this.matches(e, where));
      for (const e of filas) Object.assign(e, data);
      return Promise.resolve({ count: filas.length });
    },
  };

  $executeRaw = (_sql: TemplateStringsArray, geojson: string, id: string) => {
    this.geoms.set(id, geojson);
    return Promise.resolve(1);
  };

  $transaction = async <T>(fn: (tx: this) => Promise<T>): Promise<T> => {
    // Sin rollback real: las pruebas comprueban que los errores llegan antes
    // de escribir nada
    return fn(this);
  };
}

const polygon: Feature<Polygon> = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [-6.0, 39.0],
        [-6.1, 39.1],
        [-6.2, 39.0],
        [-6.0, 39.0],
      ],
    ],
  },
};

const HUELLA_PLANTILLA = 'a'.repeat(64);

function envio(
  overrides: {
    exportacionId?: string;
    email?: string;
    sigpac?: Partial<{ provincia: number; parcela: number }>;
    fechaInicio?: string;
    metodo?: { id: string; nombre: string } | null;
    consumoAguaM3Ha?: number | null;
    duracionCicloDias?: number | null;
  } = {},
): IngestaCaptureDto {
  const exportacionId = overrides.exportacionId ?? randomUUID();
  const encuesta = { id: '5f0c9a54-0d6a-4d55-9d3b-2b4b2f6f1a10', revision: 3 };
  return {
    version: 1,
    exportacionId,
    encuesta,
    propietario: {
      email: overrides.email ?? 'titular@example.com',
      nombre: 'Ana',
      apellidos: null,
    },
    parcela: {
      nombre: 'La Vega',
      identificador: {
        tipo: 'sigpac',
        provincia: overrides.sigpac?.provincia ?? 6,
        municipio: 15,
        agregado: 0,
        zona: 0,
        poligono: 3,
        parcela: overrides.sigpac?.parcela ?? 45,
      },
    },
    campania: {
      anioCosecha: 2026,
      fechaInicio: overrides.fechaInicio ?? '2025-11-01',
      fechaFin: '2026-10-31',
      duracionCicloDias:
        overrides.duracionCicloDias === undefined
          ? 240
          : overrides.duracionCicloDias,
    },
    cultivo: {
      codigo: 'olivo',
      nombre: 'Olivo',
      superficieHa: 2,
      produccionTHa: 6,
      consumoAguaM3Ha:
        overrides.consumoAguaM3Ha === undefined
          ? 2500
          : overrides.consumoAguaM3Ha,
    },
    resultado: {
      versionResultado: 2,
      plantilla: { cultivo: 'olivo', revision: 4, huella: HUELLA_PLANTILLA },
      encuesta,
      exportacionId,
      unidadFuncional: { cantidad: 1, unidad: 'kg' },
      ...(overrides.metodo !== null && {
        metodo: overrides.metodo ?? {
          id: 'b4571628-4b7b-3e4f-81b1-9a8cca6cb3f8',
          nombre: 'EF v3.1',
        },
      }),
      categorias: [
        {
          clave: 'fertilizacion',
          nombre: 'Fertilización',
          impactos: [
            { category: 'Climate change', amount: 0.2, unit: 'kg CO2 eq' },
          ],
        },
      ],
      total: [{ category: 'Climate change', amount: 0.5, unit: 'kg CO2 eq' }],
      avisos: [],
      inventario: [{ categoria: 'fertilizacion', linea: 'n', cantidad: 1 }],
    },
  };
}

describe('IngestaService', () => {
  let prisma: FakePrisma;
  let mailer: { sendNewUserMail: jest.Mock };
  let sigpac: { resolveParcela: jest.Mock };
  let service: IngestaService;

  const ingerir = (dto: IngestaCaptureDto) =>
    service.ingerir(dto, huellaCuerpo(dto));

  const errorDe = async (promesa: Promise<unknown>) => {
    const error = await promesa.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(IngestaException);
    return error as IngestaException;
  };

  beforeEach(() => {
    prisma = new FakePrisma();
    mailer = { sendNewUserMail: jest.fn().mockResolvedValue(undefined) };
    sigpac = {
      resolveParcela: jest.fn().mockResolvedValue({
        polygon,
        poblacion: { id: 'pob-1' },
        sigpacKey: '6:15:0:0:3:45:1',
      }),
    };
    jest.mocked(generator.generate).mockReturnValue('clave-temporal');
    jest.mocked(hashPassword).mockResolvedValue('hash');
    process.env.DEFAULT_IMPACT_METHOD_UUID = 'ef-31';
    service = new IngestaService(
      prisma as unknown as PrismaService,
      mailer as unknown as MailerService,
      sigpac as unknown as SigpacCaptureStrategy,
      { resolveParcela: jest.fn() } as unknown as CatastroCaptureStrategy,
      { resolveParcela: jest.fn() } as unknown as PredialCaptureStrategy,
    );
  });

  it('creates the owner (mailing the password), the located parcel, the crop and a v2 result', async () => {
    const dto = envio();

    const respuesta = await ingerir(dto);

    expect(respuesta).toEqual({
      exportacionId: dto.exportacionId,
      cultivoId: prisma.cultivos[0].id,
      resultadoId: prisma.resultados[0].id,
      vigente: true,
      cuentaCreada: true,
    });
    expect(prisma.usuarios).toEqual([
      expect.objectContaining({
        email: 'titular@example.com',
        nombre: 'Ana',
        apellidos: '',
        passwordHash: 'hash',
        rol: 'usuario',
      }),
    ]);
    expect(mailer.sendNewUserMail).toHaveBeenCalledWith(
      'titular@example.com',
      'clave-temporal',
    );
    expect(prisma.parcelas[0]).toMatchObject({
      sigpac: '6:15:0:0:3:45:1',
      nombre: 'La Vega',
      idPropietario: prisma.usuarios[0].id,
      idPoblacion: 'pob-1',
    });
    expect(JSON.parse(prisma.geoms.get(prisma.parcelas[0].id)!)).toEqual(
      polygon.geometry,
    );
    // Unidades de Compare: la parcela entera (kg y m³)
    expect(prisma.cultivos[0]).toMatchObject({
      fechaInicioCampania: new Date(Date.UTC(2025, 10, 1)),
      superficieCultivada: 2,
      produccion: 12000,
      consumoAgua: 5000,
      ciclo: 240,
      tipo: 'Olivo',
      idResultadoImpacto: prisma.resultados[0].id,
    });
    // El método que llega se da de alta; el inventario no se guarda
    expect(prisma.metodos).toContainEqual({
      id: 'b4571628-4b7b-3e4f-81b1-9a8cca6cb3f8',
      nombre: 'EF v3.1',
    });
    expect(prisma.resultados[0]).toMatchObject({
      versionDatos: 2,
      idImpacto: 'b4571628-4b7b-3e4f-81b1-9a8cca6cb3f8',
    });
    expect(prisma.resultados[0].datos).not.toHaveProperty('inventario');
    expect(leerImpacto(prisma.resultados[0].datos)!.etapas).toEqual([
      {
        clave: 'fertilizacion',
        nombre: 'Fertilización',
        impactos: [
          { category: 'Climate change', amount: 0.2, unit: 'kg CO2 eq' },
        ],
      },
    ]);
    expect(prisma.envios[0]).toMatchObject({
      exportacionId: dto.exportacionId,
      encuestaId: dto.encuesta.id,
      encuestaRevision: 3,
      plantillaCultivo: 'olivo',
      plantillaRevision: 4,
      plantillaHuella: HUELLA_PLANTILLA,
      huellaCuerpo: huellaCuerpo(dto),
      cuentaCreada: true,
    });
  });

  it('uses the existing owner and parcel without mailing anyone', async () => {
    prisma.usuarios.push({ id: 'u1', email: 'titular@example.com' });
    prisma.parcelas.push({
      id: 'p1',
      sigpac: '6:15:0:0:3:45:1',
      idPropietario: 'u1',
    });

    const respuesta = await ingerir(envio());

    expect(respuesta.cuentaCreada).toBe(false);
    expect(prisma.usuarios).toHaveLength(1);
    expect(prisma.parcelas).toHaveLength(1);
    expect(sigpac.resolveParcela).not.toHaveBeenCalled();
    expect(mailer.sendNewUserMail).not.toHaveBeenCalled();
    expect(prisma.cultivos[0].idParcela).toBe('p1');
  });

  it('is idempotent: the same request again returns the same and creates nothing (no second mail)', async () => {
    const dto = envio();
    const primera = await ingerir(dto);

    const segunda = await ingerir(structuredClone(dto));

    expect(segunda).toEqual(primera);
    expect(prisma.resultados).toHaveLength(1);
    expect(prisma.cultivos).toHaveLength(1);
    expect(prisma.envios).toHaveLength(1);
    expect(mailer.sendNewUserMail).toHaveBeenCalledTimes(1);
  });

  it('rejects the same exportacionId with another content (EXPORTACION_DISTINTA)', async () => {
    const dto = envio();
    await ingerir(dto);
    const distinto = structuredClone(dto);
    distinto.cultivo.produccionTHa = 7;

    const error = await errorDe(ingerir(distinto));

    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toEqual({
      code: 'EXPORTACION_DISTINTA',
      message: expect.any(String),
    });
    expect(prisma.resultados).toHaveLength(1);
  });

  it('rejects a parcel that is already in Compare under another account (PARCELA_DE_OTRO_PROPIETARIO)', async () => {
    prisma.usuarios.push({ id: 'otro', email: 'otro@example.com' });
    prisma.parcelas.push({
      id: 'p1',
      sigpac: '6:15:0:0:3:45:1',
      idPropietario: 'otro',
    });

    const error = await errorDe(ingerir(envio()));

    expect(error.getStatus()).toBe(409);
    expect(error.code).toBe('PARCELA_DE_OTRO_PROPIETARIO');
    // Ni cuenta nueva ni correo: no se ha escrito nada
    expect(prisma.usuarios).toHaveLength(1);
    expect(prisma.envios).toHaveLength(0);
    expect(mailer.sendNewUserMail).not.toHaveBeenCalled();
  });

  it('rejects a new parcel whose geometry cannot be found (PARCELA_NO_LOCALIZADA) without writing anything', async () => {
    sigpac.resolveParcela.mockResolvedValue({
      polygon: null,
      poblacion: null,
      sigpacKey: '6:15:0:0:3:45:1',
    });

    const error = await errorDe(ingerir(envio()));

    expect(error.getStatus()).toBe(422);
    expect(error.code).toBe('PARCELA_NO_LOCALIZADA');
    expect(prisma.usuarios).toHaveLength(0);
    expect(prisma.parcelas).toHaveLength(0);
  });

  it('replaces the result of the same parcel and campaign, and the old envío stops being current', async () => {
    const antiguo = envio();
    const nuevo = envio();
    const primera = await ingerir(antiguo);

    const segunda = await ingerir(nuevo);

    expect(segunda).toMatchObject({ vigente: true, cuentaCreada: false });
    expect(segunda.cultivoId).toBe(primera.cultivoId);
    expect(segunda.resultadoId).not.toBe(primera.resultadoId);
    // Un resultado por parcela y campaña: el anterior se ha borrado
    expect(prisma.resultados.map((r) => r.id)).toEqual([segunda.resultadoId]);
    expect(prisma.cultivos).toHaveLength(1);
    expect(prisma.cultivos[0].idResultadoImpacto).toBe(segunda.resultadoId);

    // Repetir el envío antiguo no crea nada y dice que ya no es el vigente
    const repetida = await ingerir(antiguo);
    expect(repetida).toEqual({
      exportacionId: antiguo.exportacionId,
      cultivoId: primera.cultivoId,
      resultadoId: segunda.resultadoId,
      vigente: false,
      cuentaCreada: true,
    });
    expect(prisma.resultados).toHaveLength(1);
  });

  it('keeps a different campaign of the same parcel as another crop', async () => {
    await ingerir(envio());
    await ingerir(envio({ fechaInicio: '2024-11-01' }));

    expect(prisma.cultivos).toHaveLength(2);
    expect(prisma.resultados).toHaveLength(2);
  });

  it('uses the default impact method when the result does not say it', async () => {
    await ingerir(envio({ metodo: null }));

    expect(prisma.resultados[0].idImpacto).toBe('ef-31');
    expect(prisma.metodos).toHaveLength(1);
  });

  it('stores an unknown water consumption as null and derives the cycle from the campaign dates', async () => {
    await ingerir(envio({ consumoAguaM3Ha: null, duracionCicloDias: null }));

    expect(prisma.cultivos[0].consumoAgua).toBeNull();
    // 2025-11-01 → 2026-10-31
    expect(prisma.cultivos[0].ciclo).toBe(364);
  });

  it('still answers when the welcome mail fails', async () => {
    mailer.sendNewUserMail.mockRejectedValue(new Error('SMTP down'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(ingerir(envio())).resolves.toMatchObject({
      cuentaCreada: true,
    });
  });

  it.each([
    [
      'resultado.exportacionId',
      (dto: IngestaCaptureDto) => {
        dto.resultado.exportacionId = randomUUID();
      },
    ],
    [
      'resultado.encuesta',
      (dto: IngestaCaptureDto) => {
        dto.resultado.encuesta = { ...dto.encuesta, revision: 9 };
      },
    ],
    [
      'repeated stage keys',
      (dto: IngestaCaptureDto) => {
        dto.resultado.categorias.push({ ...dto.resultado.categorias[0] });
      },
    ],
    [
      'a campaign that ends before it starts',
      (dto: IngestaCaptureDto) => {
        dto.campania.fechaFin = '2025-01-01';
      },
    ],
    [
      'an impossible date',
      (dto: IngestaCaptureDto) => {
        dto.campania.fechaInicio = '2025-02-30';
      },
    ],
  ])('rejects %s as CUERPO_INVALIDO', async (_name, cambiar) => {
    const dto = envio();
    cambiar(dto);

    const error = await errorDe(ingerir(dto));

    expect(error.getStatus()).toBe(400);
    expect(error.code).toBe('CUERPO_INVALIDO');
    expect(prisma.envios).toHaveLength(0);
  });
});
