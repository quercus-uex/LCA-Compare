import {
  condicionIdentificador,
  datosCultivo,
  datosResultadoV2,
  metadatosParcela,
  parseFecha,
  tipoCultivo,
} from './ingesta.conversion';

describe('ingesta.conversion', () => {
  const campania = {
    anioCosecha: 2026,
    fechaInicio: '2025-11-01',
    fechaFin: '2026-10-31',
    duracionCicloDias: 200 as number | null,
  };
  const inicio = parseFecha(campania.fechaInicio)!;
  const fin = parseFecha(campania.fechaFin)!;

  it('converts per-hectare figures to the whole-crop units of Compare (ha, kg, m³, days)', () => {
    expect(
      datosCultivo(
        {
          codigo: 'tomate',
          nombre: 'Tomate',
          superficieHa: 2.5,
          produccionTHa: 90,
          consumoAguaM3Ha: 6000,
        },
        campania,
        inicio,
        fin,
      ),
    ).toEqual({
      superficieCultivada: 2.5,
      produccion: 225_000,
      consumoAgua: 15_000,
      ciclo: 200,
      tipo: 'Tomate',
    });
  });

  it('keeps an unknown water consumption as null and derives the cycle from the dates', () => {
    const datos = datosCultivo(
      {
        codigo: 'arroz',
        nombre: 'Arroz',
        superficieHa: 1,
        produccionTHa: 8,
        consumoAguaM3Ha: null,
      },
      { ...campania, duracionCicloDias: null },
      inicio,
      fin,
    );
    expect(datos.consumoAgua).toBeNull();
    expect(datos.ciclo).toBe(364);
  });

  it.each([
    ['vinedo', 'Viña', 'Viñedo'],
    ['melocotonero', 'Melocotonero', 'Melocotonero'],
    ['almendro', 'Almendro', 'Almendro'],
  ])('maps the crop code %p to the Compare type', (codigo, nombre, tipo) => {
    expect(tipoCultivo({ codigo, nombre })).toBe(tipo);
  });

  it('builds the SIGPAC key of Compare (agregado and zona at 0, as in v1)', () => {
    const identificador = {
      tipo: 'sigpac' as const,
      provincia: 6,
      municipio: 15,
      agregado: 1,
      zona: 2,
      poligono: 3,
      parcela: 45,
    };
    expect(condicionIdentificador(identificador)).toEqual({
      sigpac: '6:15:0:0:3:45:1',
    });
    expect(
      metadatosParcela({ nombre: 'La Vega', identificador }),
    ).toMatchObject({
      nombre: 'La Vega',
      es_sigpac: { provincia: 6, municipio: 15, poligono: 3, parcela: 45 },
      es_referencia_catastral: undefined,
      pt_id_parcela_predial: undefined,
    });
  });

  it('maps cadastral and predial references to their columns', () => {
    expect(
      condicionIdentificador({
        tipo: 'catastro',
        referencia: '06015A003000450000XY',
      }),
    ).toEqual({ refCat: '06015A003000450000XY' });
    expect(
      condicionIdentificador({ tipo: 'predial', referencia: 'ABC123456789' }),
    ).toEqual({ ptIdParcela: 'ABC123456789' });
  });

  it('rejects impossible dates', () => {
    expect(parseFecha('2025-02-30')).toBeNull();
    expect(parseFecha('2025-13-01')).toBeNull();
    expect(parseFecha('2024-02-29')).toEqual(new Date(Date.UTC(2024, 1, 29)));
  });

  describe('datosResultadoV2', () => {
    const resultado = (cantidad: number) =>
      ({
        versionResultado: 2,
        plantilla: { cultivo: 'olivo', revision: 4, huella: 'a'.repeat(64) },
        encuesta: { id: 'e1', revision: 1 },
        exportacionId: 'x1',
        unidadFuncional: { cantidad, unidad: 'kg' },
        categorias: [
          {
            clave: 'riego',
            nombre: 'Riego',
            impactos: [
              { category: 'Climate change', amount: 250, unit: 'kg CO2-Eq' },
            ],
          },
        ],
        total: [{ category: 'Climate change', amount: 500, unit: 'kg CO2-Eq' }],
        avisos: ['a'],
        inventario: [{ linea: 'n' }],
      }) as never;

    it('stores the impacts as they come when they are per kg, without inventory or warnings', () => {
      const datos = datosResultadoV2(resultado(1));

      expect(datos.unidadFuncional).toEqual({ cantidad: 1, unidad: 'kg' });
      expect(datos.categorias[0].impactos[0].amount).toBe(250);
      expect(datos.total[0].amount).toBe(500);
      expect(datos).not.toHaveProperty('inventario');
      expect(datos).not.toHaveProperty('avisos');
    });

    it('brings a result calculated for another amount of product down to 1 kg', () => {
      const datos = datosResultadoV2(resultado(1000));

      expect(datos.unidadFuncional).toEqual({ cantidad: 1, unidad: 'kg' });
      expect(datos.categorias[0].impactos[0]).toEqual({
        category: 'Climate change',
        amount: 0.25,
        unit: 'kg CO2-Eq',
      });
      expect(datos.total[0].amount).toBe(0.5);
    });
  });
});
