import { UnprocessableEntityException } from '@nestjs/common';
import { CompareService, formatAmount, formatPercent } from './compare.service';
import { ResultadoImpactoService } from '../resultadoimpacto/resultado-impacto.service';
import { ParcelaService } from '../parcela/parcela.service';
import { ProvinciaService } from '../provincia/provincia.service';
import { PoblacionService } from '../poblacion/poblacion.service';
import { PaisService } from '../pais/pais.service';
import { AiService } from '../ai/ai.service';
import {
  IMPACT_KEYS,
  type ResultadoImpactoTrace,
  ResultadoImpactoWithRelations,
} from './compare.types';
import { CompareQueryItemDto } from './dto/compare-query.dto';
import { CompareQueryBuilder } from './compare-query.builder';
import { ResultadoImpactoDto } from '../resultadoimpacto/dto/resultado-impacto.dto';
import type { CompareReportLanguage } from 'common/compare';
import { leerImpacto } from 'common/etapas';
import type { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';

jest.mock('playwright', () => {
  const page = {
    setContent: jest.fn().mockResolvedValue(undefined),
    pdf: jest.fn().mockResolvedValue(Buffer.from('mock-pdf')),
    close: jest.fn().mockResolvedValue(undefined),
  };
  const browser = {
    newPage: jest.fn().mockResolvedValue(page),
    close: jest.fn().mockResolvedValue(undefined),
  };
  return {
    chromium: {
      launch: jest.fn().mockResolvedValue(browser),
    },
    __mockPage: page,
    __mockBrowser: browser,
  };
});

type PlaywrightMock = {
  chromium: { launch: jest.Mock };
  __mockPage: {
    setContent: jest.Mock<Promise<void>, [html: string, options?: unknown]>;
    pdf: jest.Mock;
    close: jest.Mock;
  };
  __mockBrowser: { newPage: jest.Mock; close: jest.Mock };
};

const playwrightMock = jest.requireMock<PlaywrightMock>('playwright');

function makeImpactItems(
  overrides?: { category: string; amount: number; unit: string }[],
) {
  return (
    overrides ?? [
      { category: 'GWP', amount: 10, unit: 'kg CO2 eq' },
      { category: 'AP', amount: 5, unit: 'mol H+ eq' },
    ]
  );
}

function makeImpactDto(
  overrides?: Partial<
    Record<
      (typeof IMPACT_KEYS)[number],
      { category: string; amount: number; unit: string }[]
    >
  >,
): ResultadoImpactoDto {
  const dto: Record<string, any> = {};
  for (const key of IMPACT_KEYS) {
    dto[key] = overrides?.[key] ?? makeImpactItems();
  }
  return dto as ResultadoImpactoDto;
}

function makeResultadoImpacto(
  datos: ResultadoImpactoDto,
  relations?: Partial<{
    id: string;
    cultivoTipo: string;
    parcelaId: string;
    parcelaNombre: string;
    poblacionId: string;
    provinciaId: string;
    paisId: string;
    fechaInicio: Date;
  }>,
): ResultadoImpactoTrace {
  return {
    id: relations?.id ?? 'ri-1',
    datos: datos as any,
    impacto: { id: 'metodo-1', nombre: 'EF 3.1' },
    cultivo: {
      id: 'cult-1',
      tipo: relations?.cultivoTipo ?? 'trigo',
      fechaInicioCampania: relations?.fechaInicio ?? new Date('2025-01-01'),
      superficieCultivada: 1.5,
      produccion: 100,
      consumoAgua: 20,
      ciclo: 120,
      parcela: {
        id: relations?.parcelaId ?? 'par-1',
        nombre: relations?.parcelaNombre ?? 'Parcela 1',
        sigpac: 'SIGPAC-1',
        refCat: null,
        ptIdParcela: null,
        esParcelaReferencia: true,
        idPropietario: 'u-1',
        propietario: {
          nombre: 'Ana',
          apellidos: 'García',
          email: 'ana@example.com',
        },
        idPoblacion: relations?.poblacionId ?? 'pop-1',
        poblacion: {
          id: relations?.poblacionId ?? 'pop-1',
          nombre: 'Badajoz',
          idCatastro: 123,
          idProvincia: relations?.provinciaId ?? 'prov-1',
          provincia: {
            id: relations?.provinciaId ?? 'prov-1',
            nombre: 'Badajoz',
            idCatastro: 456,
            idPais: relations?.paisId ?? 'pais-1',
            pais: {
              id: relations?.paisId ?? 'pais-1',
              nombre: 'España',
              codigo: 'ES',
            },
          },
        },
      },
    },
  } as unknown as ResultadoImpactoTrace;
}

describe('CompareService', () => {
  let service: CompareService;
  let resultadoImpactoService: jest.Mocked<
    Pick<ResultadoImpactoService, 'findMany' | 'findManyDatos'>
  >;
  let parcelaService: jest.Mocked<
    Pick<ParcelaService, 'findMany' | 'findManyByPointRange'>
  >;
  let provinciaService: jest.Mocked<Pick<ProvinciaService, 'findMany'>>;
  let poblacionService: jest.Mocked<Pick<PoblacionService, 'findMany'>>;
  let paisService: jest.Mocked<Pick<PaisService, 'findMany'>>;
  let aiService: jest.Mocked<Pick<AiService, 'generateFromTemplate'>>;
  let accesoService: jest.Mocked<
    Pick<
      OrganizacionAccesoService,
      | 'getConsentimientosAceptados'
      | 'getConsentimientosDeParcelas'
      | 'getOrganizacionRef'
    >
  >;

  beforeEach(() => {
    accesoService = {
      getConsentimientosAceptados: jest.fn(),
      getConsentimientosDeParcelas: jest.fn(),
      getOrganizacionRef: jest.fn(),
    };
    resultadoImpactoService = {
      findMany: jest.fn(),
      findManyDatos: jest.fn(),
    };
    parcelaService = { findMany: jest.fn(), findManyByPointRange: jest.fn() };
    provinciaService = { findMany: jest.fn() };
    poblacionService = { findMany: jest.fn() };
    paisService = { findMany: jest.fn() };
    aiService = { generateFromTemplate: jest.fn() };

    service = new CompareService(
      resultadoImpactoService as unknown as ResultadoImpactoService,
      parcelaService as unknown as ParcelaService,
      provinciaService as unknown as ProvinciaService,
      poblacionService as unknown as PoblacionService,
      paisService as unknown as PaisService,
      aiService as unknown as AiService,
      accesoService as unknown as OrganizacionAccesoService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findResults', () => {
    it('returns empty array when no filters are provided', async () => {
      const result = await service.findResults({});

      expect(result).toEqual([]);
      expect(parcelaService.findManyByPointRange).not.toHaveBeenCalled();
      expect(resultadoImpactoService.findMany).not.toHaveBeenCalled();
    });

    const radiusCases: [number, number, number, string[]][] = [
      [40, -3, 50, ['par-1', 'par-2']],
      [0, 0, 10, ['par-zero']],
      // No parcels found keeps the spatial condition (matches nothing)
      [40, -3, 50, []],
    ];
    it.each(radiusCases)(
      'filters a radius (%d, %d, %d) by the ids of the parcels within it: %j',
      async (lat, long, range, ids) => {
        parcelaService.findManyByPointRange.mockResolvedValue(
          ids.map((id) => ({ id })),
        );
        const expectedResults = [] as ResultadoImpactoWithRelations[];
        resultadoImpactoService.findMany.mockResolvedValue(expectedResults);
        const filters: CompareQueryItemDto = { lat, long, range };

        const result = await service.findResults(filters);

        expect(parcelaService.findManyByPointRange).toHaveBeenCalledWith(
          lat,
          long,
          range,
        );
        expect(resultadoImpactoService.findMany).toHaveBeenCalledWith({
          where: CompareQueryBuilder.build(filters, ids),
        });
        expect(result).toBe(expectedResults);
      },
    );
  });

  describe('buildTraceExport', () => {
    const org = { id: 'org-1', nombre: 'Cooperativa Sur' };
    const refFilters: CompareQueryItemDto = {
      idOrganizacion: org.id,
      idPais: 'pais-1',
      idsProvincia: ['prov-1'],
      idsPoblacion: ['pop-1'],
      // par-ajena no aparece en los resultados: su nombre no debe salir
      idsParcela: ['par-a', 'par-b', 'par-ajena'],
      tipoCultivo: 'trigo',
      anioCampaniaInicio: 2023,
      soloParcelasReferencia: true,
    };
    const tarFilters: CompareQueryItemDto = {
      idOrganizacion: org.id,
      tipoCultivo: 'cebada',
    };

    beforeEach(() => {
      paisService.findMany.mockResolvedValue([
        { id: 'pais-1', nombre: 'España', codigo: 'ES' },
      ]);
      provinciaService.findMany.mockResolvedValue([
        { id: 'prov-1', nombre: 'Badajoz', idPais: 'pais-1', idCatastro: 1 },
      ]);
      poblacionService.findMany.mockResolvedValue([
        { id: 'pop-1', nombre: 'Mérida', idProvincia: 'prov-1', idCatastro: 2 },
      ]);
    });

    it('includes filters with resolved names, means, individual rows and comparison', async () => {
      const refResults = [
        makeResultadoImpacto(makeImpactDto(), {
          id: 'ri-b',
          parcelaId: 'par-b',
          parcelaNombre: 'Parcela B',
          fechaInicio: new Date('2024-03-01'),
        }),
        makeResultadoImpacto(makeImpactDto(), {
          id: 'ri-a',
          parcelaId: 'par-a',
          parcelaNombre: 'Parcela A',
          fechaInicio: new Date('2025-03-01'),
        }),
      ];
      const tarResults = [
        makeResultadoImpacto(
          makeImpactDto({
            impacto_total: [{ category: 'GWP', amount: 20, unit: 'kg CO2 eq' }],
          }),
          { id: 'ri-t', cultivoTipo: 'cebada' },
        ),
      ];

      const trace = await service.buildTraceExport({
        scope: 'full',
        reference: {
          filters: refFilters,
          results: refResults,
          organizacion: org,
        },
        target: { filters: tarFilters, results: tarResults, organizacion: org },
      });

      expect(trace.scope).toBe('full');
      expect(trace.generatedAt).toEqual(expect.any(String));
      expect(trace.reference!.count).toBe(2);
      expect(trace.reference!.mean.total).toEqual([
        { category: 'GWP', amount: 10, unit: 'kg CO2 eq' },
        { category: 'AP', amount: 5, unit: 'mol H+ eq' },
      ]);
      // Rows are sorted by plot name and expose the owner with basic identity
      expect(
        trace.reference!.results.map((result) => result.cultivo.parcela.nombre),
      ).toEqual(['Parcela A', 'Parcela B']);
      expect(trace.reference!.results[0].cultivo.parcela.propietario).toEqual({
        nombre: 'Ana García',
        email: 'ana@example.com',
      });
      // Filter ids are kept and their names are resolved for readability
      expect(trace.reference!.filters).toMatchObject({
        idOrganizacion: org.id,
        organizacion: org,
        pais: { id: 'pais-1', nombre: 'España', codigo: 'ES' },
        provincias: [{ id: 'prov-1', nombre: 'Badajoz' }],
        poblaciones: [{ id: 'pop-1', nombre: 'Mérida' }],
        // Parcel names come from the exported rows, never from a lookup
        parcelas: [
          { id: 'par-a', nombre: 'Parcela A' },
          { id: 'par-b', nombre: 'Parcela B' },
        ],
        tipoCultivo: 'trigo',
      });
      expect(parcelaService.findMany).not.toHaveBeenCalled();
      expect(trace.comparison!.total[0]).toMatchObject({
        category: 'GWP',
        refAmount: 10,
        tarAmount: 20,
        diff: 100,
      });
    });

    it('exports only the target set when the scope is target', async () => {
      const trace = await service.buildTraceExport({
        scope: 'target',
        target: {
          filters: tarFilters,
          results: [makeResultadoImpacto(makeImpactDto(), { id: 'ri-t' })],
          organizacion: org,
        },
      });

      expect(trace).toMatchObject({ scope: 'target' });
      expect(trace.reference).toBeUndefined();
      expect(trace.comparison).toBeUndefined();
      expect(trace.target!.count).toBe(1);
    });

    it('rejects a set whose results have no crop with 422', async () => {
      const result = makeResultadoImpacto(makeImpactDto());
      await expect(
        service.buildTraceExport({
          scope: 'reference',
          reference: {
            filters: refFilters,
            results: [{ ...result, cultivo: null }],
            organizacion: org,
          },
        }),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('does not resolve filter names that are not present', async () => {
      await service.buildTraceExport({
        scope: 'target',
        target: {
          filters: { idOrganizacion: org.id },
          results: [makeResultadoImpacto(makeImpactDto())],
          organizacion: org,
        },
      });

      expect(paisService.findMany).not.toHaveBeenCalled();
      expect(provinciaService.findMany).not.toHaveBeenCalled();
      expect(poblacionService.findMany).not.toHaveBeenCalled();
      expect(parcelaService.findMany).not.toHaveBeenCalled();
    });
  });

  describe('organization filter', () => {
    const ORG_ID = '11111111-1111-4111-8111-111111111111';

    it('limits the results to the accepted consents of the organization', async () => {
      const consentimientos = [
        { idUsuario: 'u-1', anio: 2023 },
        { idUsuario: 'u-2', anio: 2024 },
      ];
      accesoService.getConsentimientosAceptados.mockResolvedValue(
        consentimientos,
      );
      resultadoImpactoService.findMany.mockResolvedValue([]);
      const filters: CompareQueryItemDto = {
        idOrganizacion: ORG_ID,
        tipoCultivo: 'Olivo',
      };

      await service.findResults(filters);

      expect(accesoService.getConsentimientosAceptados).toHaveBeenCalledWith(
        ORG_ID,
      );
      expect(resultadoImpactoService.findMany).toHaveBeenCalledWith({
        where: CompareQueryBuilder.build(filters, undefined, consentimientos),
      });
    });

    it('limits a plot filter to what the viewer can see', async () => {
      const consentimientos = [{ idUsuario: 'u-1', anio: 2023 }];
      accesoService.getConsentimientosDeParcelas.mockResolvedValue(
        consentimientos,
      );
      resultadoImpactoService.findMany.mockResolvedValue([]);
      const filters: CompareQueryItemDto = { idsParcela: ['par-1'] };

      await service.findResults(filters, 'me');

      expect(accesoService.getConsentimientosDeParcelas).toHaveBeenCalledWith(
        'me',
        ['par-1'],
      );
      expect(resultadoImpactoService.findMany).toHaveBeenCalledWith({
        where: CompareQueryBuilder.build(filters, undefined, [], {
          idUsuario: 'me',
          consentimientos,
        }),
      });
    });

    it('matches no plot for an anonymous plot filter', async () => {
      resultadoImpactoService.findManyDatos.mockResolvedValue([]);
      const filters: CompareQueryItemDto = { idsParcela: ['par-1'] };

      await service.getMeanByFilters(filters);

      expect(accesoService.getConsentimientosDeParcelas).not.toHaveBeenCalled();
      expect(resultadoImpactoService.findManyDatos).toHaveBeenCalledWith({
        AND: [{ OR: [{ OR: [] }] }],
      });
    });

    it('does not read consents without an organization', async () => {
      resultadoImpactoService.findManyDatos.mockResolvedValue([]);

      await service.getMeanByFilters({ tipoCultivo: 'Olivo' });

      expect(accesoService.getConsentimientosAceptados).not.toHaveBeenCalled();
    });

    it('shows the organization name, escaped, in the description of the set that uses it', async () => {
      aiService.generateFromTemplate.mockResolvedValue('');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);
      accesoService.getOrganizacionRef.mockResolvedValue({
        id: ORG_ID,
        nombre: 'Cooperativa <Sur>',
      });

      await service.generateReport(
        { idOrganizacion: ORG_ID },
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' })],
        { tipoCultivo: 'trigo' },
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-2' })],
        'en',
      );

      expect(accesoService.getOrganizacionRef.mock.calls).toEqual([[ORG_ID]]);
      const html = playwrightMock.__mockPage.setContent.mock.calls[0][0];
      expect(html).toContain('Organization:');
      expect(html).toContain('Cooperativa &lt;Sur&gt;');
      expect(html).not.toContain('Cooperativa <Sur>');
    });
  });

  describe('getMeanOfResults', () => {
    it('returns undefined for empty input', () => {
      const result = service.getMeanOfResults([]);
      expect(result).toBeUndefined();
    });

    it('averages each category only over the results that include it', () => {
      const r1Impact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 10, unit: 'kg CO2 eq' }],
      });
      const r2Impact = makeImpactDto({
        impacto_total: [
          { category: 'GWP', amount: 30, unit: 'kg CO2 eq' },
          { category: 'AP', amount: 6, unit: 'mol H+ eq' },
        ],
      });

      const result = service.getMeanOfResults([
        makeResultadoImpacto(r1Impact),
        makeResultadoImpacto(r2Impact),
      ]);

      // AP is not dropped because the first result lacks it, nor halved
      expect(result!.total).toEqual([
        { category: 'GWP', amount: 20, unit: 'kg CO2 eq' },
        { category: 'AP', amount: 6, unit: 'mol H+ eq' },
      ]);
    });

    it('groups categories spelled differently by openLCA', () => {
      const r1Impact = makeImpactDto({
        impacto_total: [
          { category: 'Particulate matter', amount: 1, unit: 'disease inc.' },
        ],
      });
      const r2Impact = makeImpactDto({
        impacto_total: [
          {
            category: 'Particulate matter formation',
            amount: 3,
            unit: 'disease inc.',
          },
        ],
      });

      const result = service.getMeanOfResults([
        makeResultadoImpacto(r1Impact),
        makeResultadoImpacto(r2Impact),
      ]);

      expect(result!.total).toEqual([
        { category: 'Particulate matter', amount: 2, unit: 'disease inc.' },
      ]);
    });

    it('skips non-finite amounts instead of letting them poison the mean', () => {
      const r1Impact = makeImpactDto({
        impacto_total: [
          { category: 'GWP', amount: NaN, unit: 'kg CO2 eq' },
          { category: 'AP', amount: Infinity, unit: 'mol H+ eq' },
        ],
      });
      const r2Impact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 30, unit: 'kg CO2 eq' }],
      });

      const result = service.getMeanOfResults([
        makeResultadoImpacto(r1Impact),
        makeResultadoImpacto(r2Impact),
      ]);

      // GWP averages only the finite value; AP has none, so it is dropped
      expect(result!.total).toEqual([
        { category: 'GWP', amount: 30, unit: 'kg CO2 eq' },
      ]);
    });
  });

  describe('getMeanByFilters', () => {
    it('loads only the impact data of the matching results and returns their mean', async () => {
      const impactDto = makeImpactDto();
      resultadoImpactoService.findManyDatos.mockResolvedValue([
        { datos: impactDto as any },
      ]);

      const filters: CompareQueryItemDto = { tipoCultivo: 'trigo' };
      const result = await service.getMeanByFilters(filters);

      expect(resultadoImpactoService.findManyDatos).toHaveBeenCalledWith({
        AND: [{ cultivo: { tipo: 'trigo' } }],
      });
      expect(resultadoImpactoService.findMany).not.toHaveBeenCalled();
      expect(result).toEqual(leerImpacto(impactDto));
    });

    it('returns undefined without querying when no filters are provided', async () => {
      const result = await service.getMeanByFilters({});

      expect(result).toBeUndefined();
      expect(resultadoImpactoService.findManyDatos).not.toHaveBeenCalled();
    });
  });

  describe('compareResults', () => {
    it('returns reference-only comparison without tarAmount or diff', () => {
      const refImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 100, unit: 'kg CO2 eq' }],
      });

      const result = service.compareResults(leerImpacto(refImpact)!);

      // Strict: tarAmount and diff must be absent, not just undefined
      expect(result.total).toStrictEqual([
        { category: 'GWP', unit: 'kg CO2 eq', refAmount: 100 },
      ]);
    });

    it('returns target comparison with tarAmount and diff relative to the reference', () => {
      const refImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 100, unit: 'kg CO2 eq' }],
      });
      const tarImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 120, unit: 'kg CO2 eq' }],
      });

      const result = service.compareResults(
        leerImpacto(refImpact)!,
        leerImpacto(tarImpact)!,
      );

      expect(result.total).toEqual([
        {
          category: 'GWP',
          unit: 'kg CO2 eq',
          refAmount: 100,
          tarAmount: 120,
          diff: 20,
        },
      ]);
    });

    it('returns null (n/a) diff for zero reference amount or missing target category', () => {
      const refImpact = makeImpactDto({
        impacto_total: [
          { category: 'GWP', amount: 0, unit: 'kg CO2 eq' },
          { category: 'AP', amount: 30, unit: 'mol H+ eq' },
          { category: 'EU', amount: 40, unit: 'kg P eq' },
        ],
      });
      const tarImpact = makeImpactDto({
        impacto_total: [
          { category: 'GWP', amount: 10, unit: 'kg CO2 eq' },
          { category: 'EU', amount: 0, unit: 'kg P eq' },
        ],
      });

      const result = service.compareResults(
        leerImpacto(refImpact)!,
        leerImpacto(tarImpact)!,
      );

      // When the reference amount is zero the relative difference is undefined
      // and reported as null (rendered as n/a), while absolute means remain.
      const gwp = result.total.find((i) => i.category === 'GWP')!;
      expect(gwp.tarAmount).toBe(10);
      expect(gwp.diff).toBeNull();

      // A category missing from the target has no amount, not a 0
      const ap = result.total.find((i) => i.category === 'AP')!;
      expect(ap.tarAmount).toBeUndefined();
      expect(ap.diff).toBeNull();

      // A real zero in the target is a 100 % reduction
      const eu = result.total.find((i) => i.category === 'EU')!;
      expect(eu.tarAmount).toBe(0);
      expect(eu.diff).toBe(-100);
    });

    it('keeps the sign meaning (positive = higher target impact) with a negative reference', () => {
      const refImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: -4, unit: 'kg CO2 eq' }],
      });
      const tarImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: -2, unit: 'kg CO2 eq' }],
      });

      const result = service.compareResults(
        leerImpacto(refImpact)!,
        leerImpacto(tarImpact)!,
      );

      expect(result.total[0].diff).toBe(50);
    });

    it('matches categories spelled differently by openLCA', () => {
      const refImpact = makeImpactDto({
        impacto_total: [
          {
            category: 'Eutrophication: freshwater',
            amount: 2,
            unit: 'kg P eq',
          },
        ],
      });
      const tarImpact = makeImpactDto({
        impacto_total: [
          {
            category: 'Eutrophication, freshwater',
            amount: 3,
            unit: 'kg P eq',
          },
        ],
      });

      const result = service.compareResults(
        leerImpacto(refImpact)!,
        leerImpacto(tarImpact)!,
      );

      expect(result.total[0]).toMatchObject({ tarAmount: 3, diff: 50 });
    });

    it('uses the first target item when a category is repeated in the target', () => {
      const refImpact = makeImpactDto({
        impacto_total: [{ category: 'GWP', amount: 100, unit: 'kg CO2 eq' }],
      });
      const tarImpact = makeImpactDto({
        impacto_total: [
          { category: 'GWP', amount: 120, unit: 'kg CO2 eq' },
          { category: 'GWP', amount: 999, unit: 'kg CO2 eq' },
        ],
      });

      const result = service.compareResults(
        leerImpacto(refImpact)!,
        leerImpacto(tarImpact)!,
      );

      expect(result.total[0]).toMatchObject({
        tarAmount: 120,
        diff: 20,
      });
    });
  });

  describe('free stages', () => {
    const v2 = (
      categorias: { clave: string; nombre: string; amount: number }[],
      total = 10,
    ) => ({
      versionResultado: 2,
      categorias: categorias.map(({ clave, nombre, amount }) => ({
        clave,
        nombre,
        impactos: [{ category: 'GWP', amount, unit: 'kg CO2 eq' }],
      })),
      total: [{ category: 'GWP', amount: total, unit: 'kg CO2 eq' }],
    });
    const resultado = (datos: object) =>
      makeResultadoImpacto(datos as unknown as ResultadoImpactoDto);

    it('keeps the four v1 stages, in their display order, with the same means as before', () => {
      const mean = service.getMeanOfResults([
        resultado(makeImpactDto()),
        resultado(makeImpactDto()),
      ])!;

      expect(mean.etapas.map((e) => [e.clave, e.nombre])).toEqual([
        ['impacto_pesticidas', null],
        ['impacto_fertilizantes', null],
        ['impacto_sistema_riego', null],
        ['impacto_manejo_cultivo', null],
      ]);
      expect(mean.etapas[0].impactos).toEqual(makeImpactItems());
      expect(mean.total).toEqual(makeImpactItems());
    });

    it('averages each stage only over the results that have it (missing is not 0)', () => {
      const mean = service.getMeanOfResults([
        resultado(
          v2([
            { clave: 'fertilizacion', nombre: 'Fertilización', amount: 4 },
            { clave: 'riego', nombre: 'Riego', amount: 6 },
          ]),
        ),
        resultado(
          v2([{ clave: 'fertilizacion', nombre: 'Fertilización', amount: 8 }]),
        ),
      ])!;

      expect(mean.etapas).toEqual([
        {
          clave: 'fertilizacion',
          nombre: 'Fertilización',
          impactos: [{ category: 'GWP', amount: 6, unit: 'kg CO2 eq' }],
        },
        {
          clave: 'riego',
          nombre: 'Riego',
          // Only the first result has it: 6, not (6 + 0) / 2
          impactos: [{ category: 'GWP', amount: 6, unit: 'kg CO2 eq' }],
        },
      ]);
    });

    it('matches stages by key and leaves the side that lacks a stage without amount', () => {
      const ref = leerImpacto(
        v2([
          { clave: 'fertilizacion', nombre: 'Fertilización', amount: 10 },
          { clave: 'riego', nombre: 'Riego', amount: 4 },
        ]),
      )!;
      const tar = leerImpacto(
        v2([
          { clave: 'cosecha', nombre: 'Cosecha', amount: 3 },
          { clave: 'fertilizacion', nombre: 'Abonado', amount: 15 },
        ]),
      )!;

      const result = service.compareResults(ref, tar);

      expect(result.etapas).toEqual([
        {
          clave: 'fertilizacion',
          nombre: 'Fertilización',
          impactos: [
            {
              category: 'GWP',
              unit: 'kg CO2 eq',
              refAmount: 10,
              tarAmount: 15,
              diff: 50,
            },
          ],
        },
        {
          clave: 'riego',
          nombre: 'Riego',
          impactos: [
            {
              category: 'GWP',
              unit: 'kg CO2 eq',
              refAmount: 4,
              tarAmount: undefined,
              diff: null,
            },
          ],
        },
        {
          clave: 'cosecha',
          nombre: 'Cosecha',
          impactos: [
            { category: 'GWP', unit: 'kg CO2 eq', tarAmount: 3, diff: null },
          ],
        },
      ]);
      expect(result.etapas[2].impactos[0]).not.toHaveProperty('refAmount');
      expect(result.total[0]).toMatchObject({ refAmount: 10, tarAmount: 10 });
    });

    it('compares v1 and v2 results by their totals, without mixing their stages', () => {
      const ref = service.getMeanOfResults([resultado(makeImpactDto())])!;
      const tar = service.getMeanOfResults([
        resultado(v2([{ clave: 'riego', nombre: 'Riego', amount: 2 }], 20)),
      ])!;

      const result = service.compareResults(ref, tar);

      expect(result.etapas.map((e) => e.clave)).toEqual([
        'impacto_pesticidas',
        'impacto_fertilizantes',
        'impacto_sistema_riego',
        'impacto_manejo_cultivo',
        'riego',
      ]);
      expect(result.total[0]).toMatchObject({
        category: 'GWP',
        refAmount: 10,
        tarAmount: 20,
        diff: 100,
      });
    });
  });

  describe('browser lifecycle', () => {
    const generateMinimalReport = () => {
      aiService.generateFromTemplate.mockResolvedValue('');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);
      return service.generateReport(
        {},
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' })],
        {},
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-2' })],
      );
    };

    it('does not launch Chromium until a report is generated, and then only once', async () => {
      expect(playwrightMock.chromium.launch).not.toHaveBeenCalled();

      await Promise.all([generateMinimalReport(), generateMinimalReport()]);

      expect(playwrightMock.chromium.launch).toHaveBeenCalledTimes(1);
    });

    it('closes the browser on destroy only if it was launched', async () => {
      await service.onModuleDestroy();
      expect(playwrightMock.__mockBrowser.close).not.toHaveBeenCalled();

      await generateMinimalReport();
      await service.onModuleDestroy();
      expect(playwrightMock.__mockBrowser.close).toHaveBeenCalled();
    });

    it('retries the launch on the next report when it fails', async () => {
      playwrightMock.chromium.launch.mockRejectedValueOnce(
        new Error('no chromium'),
      );

      await expect(generateMinimalReport()).rejects.toThrow('no chromium');
      await expect(generateMinimalReport()).resolves.toEqual(
        Buffer.from('mock-pdf'),
      );
      expect(playwrightMock.chromium.launch).toHaveBeenCalledTimes(2);
    });

    it('closes the page even when printing the PDF fails', async () => {
      playwrightMock.__mockPage.pdf.mockRejectedValueOnce(
        new Error('pdf failed'),
      );

      await expect(generateMinimalReport()).rejects.toThrow('pdf failed');
      expect(playwrightMock.__mockPage.close).toHaveBeenCalledTimes(1);
    });
  });

  describe('generateReport', () => {
    const refFilters: CompareQueryItemDto = {
      idPais: 'pais-1',
      idsProvincia: ['prov-1'],
      idsPoblacion: ['pop-1'],
      tipoCultivo: 'trigo',
      anioCampaniaInicio: 2023,
      anioCampaniaFin: 2025,
    };
    const tarFilters: CompareQueryItemDto = {
      idPais: 'pais-2',
      tipoCultivo: 'cebada',
    };

    it('computes comparison, generates AI text, builds context, and returns PDF buffer', async () => {
      const refResults = [
        makeResultadoImpacto(
          makeImpactDto({
            impacto_total: [
              { category: 'GWP', amount: 100, unit: 'kg CO2 eq' },
            ],
          }),
          {
            id: 'ri-1',
            cultivoTipo: 'trigo',
            paisId: 'pais-1',
            provinciaId: 'prov-1',
            poblacionId: 'pop-1',
          },
        ),
      ];
      const tarResults = [
        makeResultadoImpacto(
          makeImpactDto({
            impacto_total: [{ category: 'GWP', amount: 80, unit: 'kg CO2 eq' }],
          }),
          {
            id: 'ri-2',
            cultivoTipo: 'cebada',
            paisId: 'pais-2',
            provinciaId: 'prov-2',
            poblacionId: 'pop-2',
          },
        ),
      ];

      aiService.generateFromTemplate
        .mockResolvedValueOnce('overview-text')
        .mockResolvedValueOnce('recommendations-text');
      paisService.findMany
        .mockResolvedValueOnce([{ id: 'pais-1', nombre: 'Spain' }] as any)
        .mockResolvedValueOnce([{ id: 'pais-2', nombre: 'Portugal' }] as any);
      // prov-9 appears in the reference data but was not chosen in the filter
      provinciaService.findMany
        .mockResolvedValueOnce([
          { id: 'prov-1', nombre: 'Badajoz' },
          { id: 'prov-9', nombre: 'Cáceres' },
        ] as any)
        .mockResolvedValueOnce([{ id: 'prov-2' }] as any);
      poblacionService.findMany
        .mockResolvedValueOnce([{ id: 'pop-1' }] as any)
        .mockResolvedValueOnce([{ id: 'pop-2' }] as any);

      // No language: falls back to Spanish
      const pdfBuffer = await service.generateReport(
        refFilters,
        refResults,
        tarFilters,
        tarResults,
      );

      expect(aiService.generateFromTemplate).toHaveBeenCalledTimes(2);
      expect(aiService.generateFromTemplate).toHaveBeenNthCalledWith(
        1,
        'compare-overview',
        { data: expect.any(String) },
      );
      expect(aiService.generateFromTemplate).toHaveBeenNthCalledWith(
        2,
        'compare-recommendations',
        { data: 'overview-text' },
      );

      expect(playwrightMock.__mockBrowser.newPage).toHaveBeenCalled();
      expect(playwrightMock.__mockPage.setContent).toHaveBeenCalledWith(
        expect.any(String),
        { waitUntil: 'networkidle' },
      );
      expect(playwrightMock.__mockPage.pdf).toHaveBeenCalledWith({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
      });
      expect(playwrightMock.__mockPage.close).toHaveBeenCalled();
      expect(pdfBuffer).toEqual(Buffer.from('mock-pdf'));

      const html = playwrightMock.__mockPage.setContent.mock.calls[0][0];
      expect(html).toContain('<html lang="es">');
      expect(html).toContain('Informe de comparativa de ACV');
      // Chosen filters get the set colour (blue = reference, red = target);
      // values only present in the data are grey
      expect(html).toMatch(/text-blue-600[^"]*">Spain</);
      expect(html).toMatch(/text-blue-600[^"]*">Badajoz</);
      expect(html).toMatch(/text-gray-500[^"]*">Cáceres</);
      expect(html).toMatch(/text-red-600[^"]*">Portugal</);
    });

    it('shows the campaign years chosen in the filter, and labels the data range when no year filter was applied', async () => {
      aiService.generateFromTemplate.mockResolvedValue('');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);

      await service.generateReport(
        { ...refFilters, anioCampaniaInicio: 2020, anioCampaniaFin: 2022 },
        [
          makeResultadoImpacto(makeImpactDto(), {
            id: 'ri-1',
            fechaInicio: new Date('2021-03-01'),
          }),
        ],
        tarFilters,
        [
          makeResultadoImpacto(makeImpactDto(), {
            id: 'ri-2',
            fechaInicio: new Date('2023-03-01'),
          }),
          makeResultadoImpacto(makeImpactDto(), {
            id: 'ri-3',
            fechaInicio: new Date('2024-03-01'),
          }),
        ],
      );

      const html = playwrightMock.__mockPage.setContent.mock.calls[0][0];
      expect(html).toContain('Desde 2020');
      expect(html).toContain('Hasta 2022');
      expect(html).not.toContain('Desde 2021');
      expect(html).toContain('Desde 2023 (según los datos)');
      expect(html).toContain('Hasta 2024 (según los datos)');
    });

    it('prints one table per stage: v1 stages with their translated title, free stages with their name', async () => {
      aiService.generateFromTemplate.mockResolvedValue('');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);
      const v2 = {
        versionResultado: 2,
        categorias: [
          {
            clave: 'poda',
            nombre: 'Poda y triturado',
            impactos: [{ category: 'GWP', amount: 1, unit: 'kg CO2 eq' }],
          },
        ],
        total: [{ category: 'GWP', amount: 1, unit: 'kg CO2 eq' }],
      } as unknown as ResultadoImpactoDto;

      await service.generateReport(
        refFilters,
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' })],
        tarFilters,
        [makeResultadoImpacto(v2, { id: 'ri-2' })],
      );

      const html = playwrightMock.__mockPage.setContent.mock.calls[0][0];
      const titles = [
        ...html.matchAll(
          /<h2 class="text-center font-bold uppercase text-gray-700">([^<]*)<\/h2>/g,
        ),
      ].map((m) => m[1]);
      expect(titles).toEqual([
        'IMPACTO TOTAL',
        'IMPACTO DE PESTICIDAS',
        'IMPACTO DE FERTILIZANTES',
        'IMPACTO DEL SISTEMA DE RIEGO',
        'IMPACTO DEL MANEJO DEL CULTIVO',
        'Poda y triturado',
      ]);
    });

    describe('when OpenRouter fails', () => {
      const aiDisclaimer = '* Contenido generado por IA. Puede ser inexacto.';

      const generateWithAiMock = async (
        setupAi: (mock: jest.Mock) => void,
      ): Promise<string> => {
        setupAi(aiService.generateFromTemplate as jest.Mock);
        paisService.findMany.mockResolvedValue([]);
        provinciaService.findMany.mockResolvedValue([]);
        poblacionService.findMany.mockResolvedValue([]);

        const pdfBuffer = await service.generateReport(
          refFilters,
          [makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' })],
          tarFilters,
          [makeResultadoImpacto(makeImpactDto(), { id: 'ri-2' })],
        );
        expect(pdfBuffer).toEqual(Buffer.from('mock-pdf'));

        return playwrightMock.__mockPage.setContent.mock.calls[0][0];
      };

      it.each<[string, (mock: jest.Mock) => void]>([
        [
          'throws',
          (mock) => mock.mockRejectedValueOnce(new Error('OpenRouter down')),
        ],
        ['returns blank content', (mock) => mock.mockResolvedValueOnce('   ')],
      ])(
        'omits overview and recommendations when overview generation %s',
        async (_case, setupAi) => {
          const html = await generateWithAiMock(setupAi);

          expect(aiService.generateFromTemplate).toHaveBeenCalledTimes(1);
          expect(html).not.toContain(aiDisclaimer);
        },
      );

      it('omits only recommendations when their generation throws', async () => {
        const html = await generateWithAiMock((mock) =>
          mock
            .mockResolvedValueOnce('overview-text')
            .mockRejectedValueOnce(new Error('OpenRouter down')),
        );

        expect(html).toContain('overview-text');
        expect(html.split(aiDisclaimer)).toHaveLength(2);
      });
    });

    it('renders target location coordinates from target filters', async () => {
      const refResults = [
        makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' }),
      ];
      const tarResults = [
        makeResultadoImpacto(makeImpactDto(), { id: 'ri-2' }),
      ];

      aiService.generateFromTemplate.mockResolvedValue('text');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);

      await service.generateReport(
        refFilters,
        refResults,
        { ...tarFilters, lat: 41, long: -8, range: 100 },
        tarResults,
      );

      const htmlArg = playwrightMock.__mockPage.setContent.mock.calls[0][0];

      expect(htmlArg).toContain('41.00000, -8.00000');
      expect(htmlArg).not.toContain('NaN');
    });

    it('localizes labels, prompts, and date when an English language is requested', async () => {
      const refResults = [
        makeResultadoImpacto(makeImpactDto(), {
          id: 'ri-1',
          cultivoTipo: 'Tomate',
          paisId: 'pais-1',
          provinciaId: 'prov-1',
          poblacionId: 'pop-1',
        }),
      ];
      const tarResults = [
        makeResultadoImpacto(makeImpactDto(), {
          id: 'ri-2',
          cultivoTipo: 'Olivo',
          paisId: 'pais-2',
          provinciaId: 'prov-2',
          poblacionId: 'pop-2',
        }),
      ];

      aiService.generateFromTemplate
        .mockResolvedValueOnce('overview-en')
        .mockResolvedValueOnce('recommendations-en');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);

      await service.generateReport(
        refFilters,
        refResults,
        tarFilters,
        tarResults,
        'en',
      );

      expect(aiService.generateFromTemplate).toHaveBeenNthCalledWith(
        1,
        'compare-overview-en',
        { data: expect.any(String) },
      );
      expect(aiService.generateFromTemplate).toHaveBeenNthCalledWith(
        2,
        'compare-recommendations-en',
        { data: 'overview-en' },
      );

      const htmlArg = playwrightMock.__mockPage.setContent.mock.calls[0][0];

      expect(htmlArg).toContain('<html lang="en">');
      expect(htmlArg).toContain('LCA comparison report');
      expect(htmlArg).toContain('SELECTED FILTERS');
      expect(htmlArg).toContain('Reference set');
      expect(htmlArg).toContain('KEY RESULTS');
      expect(htmlArg).toContain('SUMMARY');
      expect(htmlArg).toContain('RECOMMENDATIONS');
      expect(htmlArg).toContain('TOTAL IMPACT');
      expect(htmlArg).toContain('AI-generated content');
      expect(htmlArg).toContain('Tomato');
      expect(htmlArg).toContain('Olive');
    });

    it('falls back to Spanish when an unsupported language is requested', async () => {
      aiService.generateFromTemplate.mockResolvedValue('text');
      paisService.findMany.mockResolvedValue([]);
      provinciaService.findMany.mockResolvedValue([]);
      poblacionService.findMany.mockResolvedValue([]);

      await service.generateReport(
        refFilters,
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-1' })],
        tarFilters,
        [makeResultadoImpacto(makeImpactDto(), { id: 'ri-2' })],
        'fr' as CompareReportLanguage,
      );

      expect(aiService.generateFromTemplate).toHaveBeenNthCalledWith(
        1,
        'compare-overview',
        { data: expect.any(String) },
      );
      const html = playwrightMock.__mockPage.setContent.mock.calls[0][0];
      expect(html).toContain('<html lang="es">');
      expect(html).toContain('Informe de comparativa de ACV');
    });
  });
});

describe('report formatters', () => {
  it('formats amounts with significant digits', () => {
    expect(formatAmount(45.17419)).toBe('45.17');
    expect(formatAmount(0.81506)).toBe('0.8151');
    expect(formatAmount(0.01382)).toBe('0.01382');
    expect(formatAmount(123456.7)).toBe('123457');
    expect(formatAmount(0)).toBe('0');
  });

  it('uses scientific notation for values below 0.01 instead of rounding them to 0', () => {
    expect(formatAmount(2.1e-9)).toBe('2.100×10<sup>-9</sup>');
    expect(formatAmount(0.00214)).toBe('2.140×10<sup>-3</sup>');
    expect(formatAmount(-0.0005)).toBe('-5.000×10<sup>-4</sup>');
  });

  it('returns an empty string for missing or non-numeric amounts', () => {
    expect(formatAmount(undefined)).toBe('');
    expect(formatAmount(null)).toBe('');
    expect(formatAmount('abc')).toBe('');
  });

  it('prefixes positive percentages with a sign', () => {
    expect(formatPercent(36.184, 2)).toBe('+36.18 %');
    expect(formatPercent(-12, 2)).toBe('-12.00 %');
    expect(formatPercent(0, 2)).toBe('0.00 %');
    expect(formatPercent(null, 2)).toBeUndefined();
  });
});
