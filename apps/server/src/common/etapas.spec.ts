import {
  leerImpacto,
  ordenarClavesParaExportar,
  versionDatos,
} from 'common/etapas';

// Lector común de `ResultadoImpacto.datos` (packages/common/src/etapas.ts):
// lo usan el servidor y la web, así que se prueba aquí
describe('common/etapas', () => {
  const gwp = (amount: number) => ({
    category: 'Climate change',
    amount,
    unit: 'kg CO2 eq',
  });

  describe('leerImpacto', () => {
    it('converts a v1 result into its four stages (display order) and total', () => {
      const datos = {
        impacto_fertilizantes: [gwp(1)],
        impacto_manejo_cultivo: [gwp(2)],
        impacto_pesticidas: [gwp(3)],
        impacto_sistema_riego: [gwp(4)],
        impacto_total: [gwp(10)],
      };

      expect(versionDatos(datos)).toBe(1);
      expect(leerImpacto(datos)).toEqual({
        etapas: [
          { clave: 'impacto_pesticidas', nombre: null, impactos: [gwp(3)] },
          { clave: 'impacto_fertilizantes', nombre: null, impactos: [gwp(1)] },
          { clave: 'impacto_sistema_riego', nombre: null, impactos: [gwp(4)] },
          { clave: 'impacto_manejo_cultivo', nombre: null, impactos: [gwp(2)] },
        ],
        total: [gwp(10)],
      });
    });

    it('reads a v2 result with its free stages, keeping their order and names', () => {
      const datos = {
        versionResultado: 2,
        unidadFuncional: { cantidad: 1, unidad: 'kg' },
        categorias: [
          {
            clave: 'suelo',
            nombre: 'Preparación del suelo',
            impactos: [gwp(1)],
          },
          { clave: 'riego', nombre: 'Riego', impactos: [gwp(2)] },
        ],
        total: [gwp(3)],
      };

      expect(versionDatos(datos)).toBe(2);
      expect(leerImpacto(datos)).toEqual({
        etapas: [
          {
            clave: 'suelo',
            nombre: 'Preparación del suelo',
            impactos: [gwp(1)],
          },
          { clave: 'riego', nombre: 'Riego', impactos: [gwp(2)] },
        ],
        total: [gwp(3)],
      });
    });

    it('keeps the first of repeated v2 stage keys and names an unnamed stage by its key', () => {
      const impacto = leerImpacto({
        versionResultado: 2,
        categorias: [
          { clave: 'riego', impactos: [gwp(1)] },
          { clave: 'riego', nombre: 'Otra', impactos: [gwp(9)] },
          { nombre: 'Sin clave', impactos: [gwp(5)] },
        ],
        total: [],
      });

      expect(impacto!.etapas).toEqual([
        { clave: 'riego', nombre: 'riego', impactos: [gwp(1)] },
      ]);
    });

    it('drops malformed items and lists, never throwing', () => {
      const impacto = leerImpacto({
        impacto_pesticidas: 'oops',
        impacto_total: [gwp(1), { category: 'X' }, { amount: 2 }, null],
      });

      expect(impacto!.total).toEqual([gwp(1)]);
      expect(impacto!.etapas.every((e) => e.impactos.length === 0)).toBe(true);
    });

    it('fills a missing unit with an empty string', () => {
      expect(
        leerImpacto({ impacto_total: [{ category: 'X', amount: 1 }] })!.total,
      ).toEqual([{ category: 'X', amount: 1, unit: '' }]);
    });

    it.each([null, undefined, 42, 'x', [1, 2]])(
      'returns null for %p',
      (datos) => {
        expect(leerImpacto(datos)).toBeNull();
      },
    );
  });

  describe('ordenarClavesParaExportar', () => {
    it('puts the v1 stages in their historic column order and the rest after, as they come', () => {
      expect(
        ordenarClavesParaExportar([
          'riego',
          'impacto_pesticidas',
          'impacto_sistema_riego',
          'cosecha',
          'impacto_fertilizantes',
          'impacto_manejo_cultivo',
        ]),
      ).toEqual([
        'impacto_fertilizantes',
        'impacto_manejo_cultivo',
        'impacto_pesticidas',
        'impacto_sistema_riego',
        'riego',
        'cosecha',
      ]);
    });
  });
});
