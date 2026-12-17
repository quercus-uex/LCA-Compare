import {
  Injectable,
  Logger,
  OnModuleDestroy,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ResultadoImpactoService } from '../resultadoimpacto/resultado-impacto.service';
import { ParcelaService } from '../parcela/parcela.service';
import type { Organizacion } from '../generated/prisma/client';
import { Prisma, ResultadoImpacto } from '../generated/prisma/client';
import { CompareResultDto } from './dto/compare-result.dto';
import { CompareQueryItemDto } from './dto/compare-query.dto';
import { chromium, Browser } from 'playwright';
import * as fs from 'node:fs';
import Handlebars from 'handlebars';
import { ProvinciaService } from '../provincia/provincia.service';
import { PoblacionService } from '../poblacion/poblacion.service';
import path from 'node:path';
import { PaisService } from '../pais/pais.service';
import { AiService } from '../ai/ai.service';
import {
  type ResultadoImpactoTrace,
  ResultadoImpactoWithRelations,
} from './compare.types';
import { CompareQueryBuilder } from './compare-query.builder';
import { extractLocationData, getCategoryKey } from './compare.helpers';
import {
  hasCultivo,
  type ResultadoImpactoTraceWithCultivo,
  toTraceResult,
} from './compare-trace.helpers';
import { type ResultadoImpactoItemDto } from '../resultadoimpacto/dto/resultado-impacto.dto';
import {
  type EtapaImpactoDto,
  type ImpactoEtapasDto,
  leerImpacto,
} from 'common/etapas';
import {
  COMPARE_REPORT_DEFAULT_LANGUAGE,
  getReportLabels,
  isCompareReportLanguage,
  stageTitle,
  translateCategory,
  translateCropType,
} from './compare-report.i18n';
import type {
  CompareEtapaDto,
  CompareExportScope,
  CompareReportLanguage,
  CompareResultItemDto,
  CompareTraceDto,
  CompareTraceFiltersDto,
  CompareTraceSetDto,
} from 'common/compare';
import { errorMessage } from '../common/helpers/error.helper';
import { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';

/**
 * Formats an impact amount with `significant` significant digits. Values
 * below 0.01 use scientific notation so tiny indicators (e.g. CTUh, disease
 * incidence) do not collapse to 0.
 */
export function formatAmount(value: unknown, significant = 4): string {
  const num = Number(value);
  if (value == null || !Number.isFinite(num)) return '';
  if (num === 0) return '0';
  const abs = Math.abs(num);
  if (abs < 0.01) {
    const [mantissa, exponent] = num.toExponential(significant - 1).split('e');
    return `${mantissa}×10<sup>${Number(exponent)}</sup>`;
  }
  if (abs >= 10 ** significant) return num.toFixed(0);
  return num.toPrecision(significant);
}

export function formatPercent(
  value: number | null | undefined,
  digits: number,
) {
  if (value == null) return undefined;
  const sign = value > 0 ? '+' : '';
  return `${sign}${Number(value).toFixed(digits)} %`;
}

Handlebars.registerHelper(
  'amount',
  (value: unknown) => new Handlebars.SafeString(formatAmount(value)),
);
type PercentHelperOptions = {
  data?: { root?: { labels?: { notAvailable?: string } } };
};

Handlebars.registerHelper(
  'percent',
  function (
    value: number | null | undefined,
    digits: number,
    options: PercentHelperOptions,
  ) {
    const notAvailable = options?.data?.root?.labels?.notAvailable ?? 'n/a';
    return formatPercent(value, digits) ?? notAvailable;
  },
);
Handlebars.registerHelper('coords', (lat: number, long: number) =>
  [lat, long].map((n) => Number(n).toFixed(5)).join(', '),
);
// The last argument is Handlebars' options object, not a value to join
Handlebars.registerHelper('concat', (...args: unknown[]) =>
  args.slice(0, -1).join(''),
);

@Injectable()
export class CompareService implements OnModuleDestroy {
  private readonly logger = new Logger(CompareService.name);
  private readonly reportTemplate: HandlebarsTemplateDelegate;
  // Chromium solo se lanza al generar el primer informe
  private browser?: Promise<Browser>;

  constructor(
    private readonly resultadoImpactoService: ResultadoImpactoService,
    private readonly parcelaService: ParcelaService,
    private readonly provinciaService: ProvinciaService,
    private readonly poblacionService: PoblacionService,
    private readonly paisService: PaisService,
    private readonly aiService: AiService,
    private readonly accesoService: OrganizacionAccesoService,
  ) {
    const reportTemplateFile = fs.readFileSync(
      path.resolve(__dirname, '../templates/compare-report.template.hbs'),
      'utf-8',
    );
    this.reportTemplate = Handlebars.compile(reportTemplateFile);
  }

  private getBrowser(): Promise<Browser> {
    // Si el lanzamiento falla, el siguiente informe lo vuelve a intentar
    this.browser ??= chromium.launch().catch((error: unknown) => {
      this.browser = undefined;
      throw error;
    });
    return this.browser;
  }

  async onModuleDestroy() {
    const browser = await this.browser?.catch(() => undefined);
    await browser?.close();
  }

  /**
   * `where` de los resultados que cumplen los filtros, o null si no hay
   * filtros. El filtro por radio se resuelve antes a los ids de las parcelas
   * que caen dentro, y el de organización a sus campañas consentidas (quién
   * puede usarlo lo comprueba el controlador). El filtro por parcelas solo
   * alcanza las de `viewerId` y las campañas ajenas que ve como administrador
   * de una organización; sin `viewerId` no coincide con nada.
   */
  private async buildWhere(
    filters: CompareQueryItemDto,
    viewerId?: string,
  ): Promise<Prisma.ResultadoImpactoWhereInput | null> {
    const { lat, long, range, idOrganizacion, idsParcela } = filters;
    const hasLocationFilter = lat != null && long != null && range != null;

    const [nearbyParcelaIds, consentimientos, accesoParcelas] =
      await Promise.all([
        hasLocationFilter
          ? this.parcelaService
              .findManyByPointRange(lat, long, range)
              .then((parcelas) => parcelas.map((p) => p.id))
          : undefined,
        idOrganizacion
          ? this.accesoService.getConsentimientosAceptados(idOrganizacion)
          : undefined,
        viewerId && idsParcela?.length
          ? this.accesoService
              .getConsentimientosDeParcelas(viewerId, idsParcela)
              .then((c) => ({ idUsuario: viewerId, consentimientos: c }))
          : undefined,
      ]);

    return CompareQueryBuilder.build(
      filters,
      nearbyParcelaIds,
      consentimientos,
      accesoParcelas,
    );
  }

  /** Resultados con su cultivo y ubicación, que necesita el informe */
  async findResults(
    filters: CompareQueryItemDto,
    viewerId?: string,
  ): Promise<ResultadoImpactoWithRelations[]> {
    const where = await this.buildWhere(filters, viewerId);
    return where ? this.resultadoImpactoService.findMany({ where }) : [];
  }

  /** Resultados con los metadatos (propietario incluido) de la trazabilidad */
  async findTraceResults(
    filters: CompareQueryItemDto,
    viewerId?: string,
  ): Promise<ResultadoImpactoTrace[]> {
    const where = await this.buildWhere(filters, viewerId);
    return where ? this.resultadoImpactoService.findManyTrace(where) : [];
  }

  /**
   * Filtros aplicados con los nombres resueltos, para que el fichero sea
   * legible. País, provincias y poblaciones son datos de referencia públicos;
   * los nombres de las parcelas salen de los resultados exportados, así que
   * nunca se nombra una parcela que el usuario no puede ver.
   */
  private async buildTraceFilters(
    filters: CompareQueryItemDto,
    results: ResultadoImpactoTraceWithCultivo[],
    organizacion: Pick<Organizacion, 'id' | 'nombre'>,
  ): Promise<CompareTraceFiltersDto> {
    const [paises, provincias, poblaciones] = await Promise.all([
      filters.idPais
        ? this.paisService.findMany({ where: { id: filters.idPais } })
        : Promise.resolve([]),
      filters.idsProvincia?.length
        ? this.provinciaService.findMany({
            where: { id: { in: filters.idsProvincia } },
          })
        : Promise.resolve([]),
      filters.idsPoblacion?.length
        ? this.poblacionService.findMany({
            where: { id: { in: filters.idsPoblacion } },
          })
        : Promise.resolve([]),
    ]);

    const parcelasVisibles = new Map(
      results.map(({ cultivo: { parcela } }) => [parcela.id, parcela.nombre]),
    );
    const parcelas = (filters.idsParcela ?? []).flatMap((id) => {
      const nombre = parcelasVisibles.get(id);
      return nombre === undefined ? [] : [{ id, nombre }];
    });

    const pais = paises.at(0);
    return {
      ...filters,
      idOrganizacion: organizacion.id,
      organizacion: { id: organizacion.id, nombre: organizacion.nombre },
      ...(pais && {
        pais: { id: pais.id, nombre: pais.nombre, codigo: pais.codigo },
      }),
      ...(provincias.length > 0 && {
        provincias: provincias.map((p) => ({ id: p.id, nombre: p.nombre })),
      }),
      ...(poblaciones.length > 0 && {
        poblaciones: poblaciones.map((p) => ({ id: p.id, nombre: p.nombre })),
      }),
      ...(parcelas.length > 0 && { parcelas }),
    };
  }

  private async buildTraceSet(
    filters: CompareQueryItemDto,
    results: ResultadoImpactoTrace[],
    organizacion: Pick<Organizacion, 'id' | 'nombre'>,
  ): Promise<CompareTraceSetDto> {
    // Los filtros siempre restringen el cultivo, así que todos deberían tenerlo
    const exportable = results.filter(hasCultivo);
    const mean = this.getMeanOfResults(exportable);
    if (!mean)
      throw new UnprocessableEntityException('No hay datos suficientes.');

    const traceResults = exportable
      .map(toTraceResult)
      .sort(
        (a, b) =>
          a.cultivo.parcela.nombre.localeCompare(
            b.cultivo.parcela.nombre,
            'es',
          ) ||
          a.cultivo.fechaInicioCampania.localeCompare(
            b.cultivo.fechaInicioCampania,
          ) ||
          a.id.localeCompare(b.id),
      );

    return {
      filters: await this.buildTraceFilters(filters, exportable, organizacion),
      count: exportable.length,
      mean,
      results: traceResults,
    };
  }

  /**
   * Payload de trazabilidad: los resultados que cumplen los filtros en el
   * momento de exportar (con los consentimientos vigentes), con sus metadatos,
   * más la media y la comparativa agregada. Coincide con la comparativa
   * mostrada salvo que los datos o los consentimientos hayan cambiado.
   */
  async buildTraceExport(params: {
    scope: CompareExportScope;
    reference?: {
      filters: CompareQueryItemDto;
      results: ResultadoImpactoTrace[];
      organizacion: Pick<Organizacion, 'id' | 'nombre'>;
    };
    target?: {
      filters: CompareQueryItemDto;
      results: ResultadoImpactoTrace[];
      organizacion: Pick<Organizacion, 'id' | 'nombre'>;
    };
  }): Promise<CompareTraceDto> {
    const [reference, target] = await Promise.all([
      params.reference
        ? this.buildTraceSet(
            params.reference.filters,
            params.reference.results,
            params.reference.organizacion,
          )
        : undefined,
      params.target
        ? this.buildTraceSet(
            params.target.filters,
            params.target.results,
            params.target.organizacion,
          )
        : undefined,
    ]);

    return {
      schemaVersion: 2,
      generatedAt: new Date().toISOString(),
      scope: params.scope,
      ...(reference && { reference }),
      ...(target && { target }),
      ...(reference &&
        target && {
          comparison: this.compareResults(reference.mean, target.mean),
        }),
    };
  }

  /**
   * Media de cada etapa y categoría entre los resultados que la incluyen. Las
   * etapas se casan por su clave y las categorías por `getCategoryKey`; una
   * etapa o una categoría ausente en un resultado no cuenta como 0, porque
   * bajaría la media. Las etapas quedan en el orden en que aparecen.
   */
  getMeanOfResults(
    results: Pick<ResultadoImpacto, 'datos'>[],
  ): ImpactoEtapasDto | undefined {
    if (!results.length) return undefined;

    type Acumulado = Map<
      string,
      { item: ResultadoImpactoItemDto; sum: number; count: number }
    >;
    const acumular = (acc: Acumulado, items: ResultadoImpactoItemDto[]) => {
      for (const item of items) {
        if (!Number.isFinite(item.amount)) continue;
        const categoryKey = getCategoryKey(item.category);
        const entry = acc.get(categoryKey);
        if (entry) {
          entry.sum += item.amount;
          entry.count += 1;
        } else {
          acc.set(categoryKey, { item, sum: item.amount, count: 1 });
        }
      }
    };
    const media = (acc: Acumulado): ResultadoImpactoItemDto[] =>
      [...acc.values()].map(({ item, sum, count }) => ({
        category: item.category,
        unit: item.unit,
        amount: sum / count,
      }));

    const etapas = new Map<
      string,
      { nombre: EtapaImpactoDto['nombre']; acc: Acumulado }
    >();
    const total: Acumulado = new Map();
    for (const r of results) {
      const impacto = leerImpacto(r.datos);
      if (!impacto) continue;
      for (const etapa of impacto.etapas) {
        let entry = etapas.get(etapa.clave);
        if (!entry) {
          entry = { nombre: etapa.nombre, acc: new Map() };
          etapas.set(etapa.clave, entry);
        }
        acumular(entry.acc, etapa.impactos);
      }
      acumular(total, impacto.total);
    }

    return {
      etapas: [...etapas].map(([clave, { nombre, acc }]) => ({
        clave,
        nombre,
        impactos: media(acc),
      })),
      total: media(total),
    };
  }

  // La media solo lee `datos`, así que no se cargan cultivo ni ubicación
  async getMeanByFilters(filters: CompareQueryItemDto, viewerId?: string) {
    const where = await this.buildWhere(filters, viewerId);
    if (!where) return undefined;
    return this.getMeanOfResults(
      await this.resultadoImpactoService.findManyDatos(where),
    );
  }

  // Relative change of the target set with respect to the reference (baseline):
  // positive means the target has a higher impact than the reference. Dividing
  // by |ref| keeps that sign meaning when the reference is negative.
  private readonly percentageDiff = (
    refAmount: number,
    tarAmount: number,
  ): number | null =>
    refAmount === 0
      ? null
      : ((tarAmount - refAmount) / Math.abs(refAmount)) * 100;

  /**
   * Compara cada categoría del objetivo con la referencia, etapa a etapa (por
   * clave) y en el total. Una etapa que solo tiene la referencia queda sin
   * importe del objetivo, y una que solo tiene el objetivo, sin importe de
   * referencia: ninguna cuenta como 0.
   */
  compareResults(
    refResults: ImpactoEtapasDto,
    tarResults?: ImpactoEtapasDto,
  ): CompareResultDto {
    const comparar = (
      refItems: ResultadoImpactoItemDto[],
      tarItems: ResultadoImpactoItemDto[] | undefined,
    ): CompareResultItemDto[] => {
      // Con categorías repetidas en el objetivo vale la primera, como con `find`
      const tarByCategory = new Map<string, ResultadoImpactoItemDto>();
      for (const item of tarItems ?? []) {
        const categoryKey = getCategoryKey(item.category);
        if (!tarByCategory.has(categoryKey))
          tarByCategory.set(categoryKey, item);
      }
      return refItems.map((r) => {
        const tarItem = tarByCategory.get(getCategoryKey(r.category));
        return {
          category: r.category,
          unit: r.unit,
          refAmount: r.amount,
          ...(tarResults && {
            // A category missing from the target has no value to compare
            tarAmount: tarItem?.amount,
            diff: tarItem
              ? this.percentageDiff(r.amount, tarItem.amount)
              : null,
          }),
        };
      });
    };

    const tarEtapas = new Map(
      (tarResults?.etapas ?? []).map((e) => [e.clave, e]),
    );
    const refClaves = new Set(refResults.etapas.map((e) => e.clave));

    const etapas: CompareEtapaDto[] = refResults.etapas.map((etapa) => ({
      clave: etapa.clave,
      nombre: etapa.nombre,
      // Etapa que el objetivo no tiene: sin importes del objetivo
      impactos: comparar(etapa.impactos, tarEtapas.get(etapa.clave)?.impactos),
    }));
    for (const etapa of tarResults?.etapas ?? []) {
      if (refClaves.has(etapa.clave)) continue;
      etapas.push({
        clave: etapa.clave,
        nombre: etapa.nombre,
        impactos: etapa.impactos.map((t) => ({
          category: t.category,
          unit: t.unit,
          tarAmount: t.amount,
          diff: null,
        })),
      });
    }

    return {
      etapas,
      total: comparar(refResults.total, tarResults?.total),
    };
  }

  private async buildReportContext(
    results: ResultadoImpactoWithRelations[],
    filters: CompareQueryItemDto,
    language: CompareReportLanguage,
  ) {
    const { idsPais, idsProvincia, idsPoblacion, minYear, maxYear } =
      extractLocationData(results);

    const [paises, provincias, poblaciones, organizacion] = await Promise.all([
      this.paisService.findMany({ where: { id: { in: idsPais } } }),
      this.provinciaService.findMany({ where: { id: { in: idsProvincia } } }),
      this.poblacionService.findMany({ where: { id: { in: idsPoblacion } } }),
      filters.idOrganizacion
        ? this.accesoService.getOrganizacionRef(filters.idOrganizacion)
        : null,
    ]);

    const provinciaSet = new Set(filters.idsProvincia ?? []);
    const poblacionSet = new Set(filters.idsPoblacion ?? []);

    return {
      paises: paises.map((p) => ({ ...p, chosen: filters.idPais === p.id })),
      provincias: provincias.map((p) => ({
        ...p,
        chosen: provinciaSet.has(p.id),
      })),
      poblaciones: poblaciones.map((p) => ({
        ...p,
        chosen: poblacionSet.has(p.id),
      })),
      // Si el usuario filtró por año se muestra el año elegido; si no, el
      // rango de años de los datos, que la plantilla marca como no escogido
      anioCampania: {
        inicio: {
          data: filters.anioCampaniaInicio || (results.length ? minYear : null),
          chosen: !!filters.anioCampaniaInicio,
        },
        fin: {
          data: filters.anioCampaniaFin || (results.length ? maxYear : null),
          chosen: !!filters.anioCampaniaFin,
        },
      },
      tiposCultivo: [...new Set(results.map((r) => r.cultivo?.tipo))].map(
        (t) => ({
          nombre: translateCropType(t, language),
          chosen: t === filters.tipoCultivo,
        }),
      ),
      // Organización cuyas campañas consentidas limitan el conjunto
      organizacion,
      filters,
      results,
    };
  }

  private localizeComparison(
    comparison: CompareResultDto,
    language: CompareReportLanguage,
  ): CompareResultDto {
    const localize = (items: CompareResultItemDto[]) =>
      items.map((item) => ({
        ...item,
        category: translateCategory(item.category, language),
      }));
    return {
      etapas: comparison.etapas.map((etapa) => ({
        ...etapa,
        impactos: localize(etapa.impactos),
      })),
      total: localize(comparison.total),
    };
  }

  private resolveReportLanguage(
    language?: CompareReportLanguage,
  ): CompareReportLanguage {
    return language && isCompareReportLanguage(language)
      ? language
      : COMPARE_REPORT_DEFAULT_LANGUAGE;
  }

  /**
   * Returns undefined when OpenRouter fails or returns empty content, so the
   * report omits that section instead of failing.
   */
  private async tryGenerateAiText(
    templateName: string,
    context: Record<string, string>,
  ): Promise<string | undefined> {
    try {
      const text = await this.aiService.generateFromTemplate(
        templateName,
        context,
      );
      return text?.trim() ? text : undefined;
    } catch (error) {
      this.logger.warn(
        `AI generation failed for ${templateName}: ${errorMessage(error)}`,
      );
      return undefined;
    }
  }

  private promptName(base: string, language: CompareReportLanguage): string {
    return language === 'es' ? base : `${base}-${language}`;
  }

  private async generateAiSections(
    comparison: CompareResultDto,
    language: CompareReportLanguage,
  ): Promise<{ overview?: string; recommendations?: string }> {
    const overview = await this.tryGenerateAiText(
      this.promptName('compare-overview', language),
      { data: JSON.stringify(comparison) },
    );
    // Recommendations are generated from the overview, so skip them without it
    const recommendations = overview
      ? await this.tryGenerateAiText(
          this.promptName('compare-recommendations', language),
          { data: overview },
        )
      : undefined;
    return { overview, recommendations };
  }

  async generateReport(
    refFilters: CompareQueryItemDto,
    refResults: ResultadoImpactoWithRelations[],
    tarFilters: CompareQueryItemDto,
    tarResults: ResultadoImpactoWithRelations[],
    language?: CompareReportLanguage,
  ) {
    const reportLanguage = this.resolveReportLanguage(language);
    const labels = getReportLabels(reportLanguage);

    const comparison = this.compareResults(
      this.getMeanOfResults(refResults)!,
      this.getMeanOfResults(tarResults),
    );
    const localizedComparison = this.localizeComparison(
      comparison,
      reportLanguage,
    );

    // The AI texts and the location contexts are independent, so they run
    // concurrently; the AI calls never throw (a failure omits the section)
    const [{ overview, recommendations }, refContext, tarContext] =
      await Promise.all([
        this.generateAiSections(localizedComparison, reportLanguage),
        this.buildReportContext(refResults, refFilters, reportLanguage),
        this.buildReportContext(tarResults, tarFilters, reportLanguage),
      ]);

    const topImpacts = localizedComparison.total
      .toSorted((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0))
      .slice(0, 3);

    const html = this.reportTemplate({
      currentDate: new Date().toLocaleString(labels.dateLocale),
      labels,
      lang: labels.htmlLang,
      overview,
      recommendations,
      comparison: localizedComparison,
      // Total y etapas; las cuatro del v1 con su título traducido y las
      // demás con el nombre que llegó (es un dato, no se traduce)
      impactTables: [
        { title: labels.impactTotal, rows: localizedComparison.total },
        ...localizedComparison.etapas.map((etapa) => ({
          title: stageTitle(etapa, labels),
          rows: etapa.impactos,
        })),
      ],
      topImpacts,
      reference: refContext,
      target: tarContext,
    });

    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      // Tailwind and the font load from a CDN; wait for them before printing
      await page.setContent(html, { waitUntil: 'networkidle' });
      return await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
      });
    } finally {
      await page.close();
    }
  }
}
