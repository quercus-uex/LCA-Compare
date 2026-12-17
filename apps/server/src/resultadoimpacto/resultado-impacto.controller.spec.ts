import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ResultadoImpactoController } from './resultado-impacto.controller';
import type { ResultadoImpactoService } from './resultado-impacto.service';
import type { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';

describe('ResultadoImpactoController', () => {
  let resultadoImpactoService: jest.Mocked<
    Pick<ResultadoImpactoService, 'findOne'>
  >;
  let accesoService: jest.Mocked<
    Pick<OrganizacionAccesoService, 'getAccesoOrganizacion'>
  >;
  let controller: ResultadoImpactoController;

  beforeEach(() => {
    accesoService = { getAccesoOrganizacion: jest.fn() };
    resultadoImpactoService = {
      findOne: jest.fn(),
    };
    controller = new ResultadoImpactoController(
      resultadoImpactoService as unknown as ResultadoImpactoService,
      accesoService as unknown as OrganizacionAccesoService,
    );
  });

  describe('getById', () => {
    it('returns result when owner matches', async () => {
      const user = { sub: 'u1', email: 'test@example.com' };
      const datos = {
        impacto_fertilizantes: [],
        impacto_manejo_cultivo: [],
        impacto_pesticidas: [{ category: 'GWP', amount: 2, unit: 'kg' }],
        impacto_sistema_riego: [],
        impacto_total: [{ category: 'GWP', amount: 2, unit: 'kg' }],
      };
      const resultado = {
        id: 'r1',
        datos,
        cultivo: {
          fechaInicioCampania: new Date('2024-03-01T00:00:00.000Z'),
          parcela: { idPropietario: 'u1' },
        },
      } as never;
      resultadoImpactoService.findOne.mockResolvedValue(resultado);

      const result = await controller.getById(user, 'r1');

      expect(resultadoImpactoService.findOne).toHaveBeenCalledWith({
        id: 'r1',
      });
      // Lo guardado no cambia; se añade la forma común (v1 → cuatro etapas)
      expect(result).toEqual({
        data: {
          ...(resultado as object),
          versionDatos: 1,
          impactoEtapas: {
            etapas: [
              {
                clave: 'impacto_pesticidas',
                nombre: null,
                impactos: [{ category: 'GWP', amount: 2, unit: 'kg' }],
              },
              { clave: 'impacto_fertilizantes', nombre: null, impactos: [] },
              { clave: 'impacto_sistema_riego', nombre: null, impactos: [] },
              { clave: 'impacto_manejo_cultivo', nombre: null, impactos: [] },
            ],
            total: [{ category: 'GWP', amount: 2, unit: 'kg' }],
          },
        },
      });
    });

    it('returns the free stages of a v2 result with their names', async () => {
      const user = { sub: 'u1', email: 'test@example.com' };
      resultadoImpactoService.findOne.mockResolvedValue({
        id: 'r2',
        datos: {
          versionResultado: 2,
          categorias: [
            {
              clave: 'riego',
              nombre: 'Riego',
              impactos: [{ category: 'GWP', amount: 1, unit: 'kg' }],
            },
          ],
          total: [{ category: 'GWP', amount: 1, unit: 'kg' }],
        },
        cultivo: {
          fechaInicioCampania: new Date('2024-03-01T00:00:00.000Z'),
          parcela: { idPropietario: 'u1' },
        },
      } as never);

      const { data } = await controller.getById(user, 'r2');

      expect(data.versionDatos).toBe(2);
      expect(data.impactoEtapas).toEqual({
        etapas: [
          {
            clave: 'riego',
            nombre: 'Riego',
            impactos: [{ category: 'GWP', amount: 1, unit: 'kg' }],
          },
        ],
        total: [{ category: 'GWP', amount: 1, unit: 'kg' }],
      });
    });

    it('throws NotFoundException when result does not exist', async () => {
      const user = { sub: 'u1', email: 'test@example.com' };
      resultadoImpactoService.findOne.mockResolvedValue(null);

      await expect(controller.getById(user, 'r1')).rejects.toThrow(
        NotFoundException,
      );
    });

    describe('as a non-owner', () => {
      const user = { sub: 'admin', email: 'admin@example.com' };
      const resultado = {
        id: 'r1',
        cultivo: {
          // Año UTC 2023
          fechaInicioCampania: new Date('2023-12-31T23:30:00.000Z'),
          parcela: { idPropietario: 'u2' },
        },
      };
      const acceso = (anios: number[]) => ({
        propietario: {
          id: 'u2',
          nombre: 'Ana',
          apellidos: 'Pérez',
          email: 'ana@example.com',
        },
        organizaciones: [{ id: 'org-1', nombre: 'Cooperativa' }],
        anios,
      });

      beforeEach(() => {
        resultadoImpactoService.findOne.mockResolvedValue(resultado as never);
      });

      it('returns the result to an organization admin with its campaign year consented', async () => {
        accesoService.getAccesoOrganizacion.mockResolvedValue(
          acceso([2022, 2023]),
        );

        await expect(controller.getById(user, 'r1')).resolves.toMatchObject({
          data: resultado,
        });
        expect(accesoService.getAccesoOrganizacion).toHaveBeenCalledWith(
          'admin',
          'u2',
        );
      });

      it.each([
        ['a stranger without access', null],
        ['an organization admin without that year', acceso([2024])],
      ])('throws UnauthorizedException for %s', async (_name, found) => {
        accesoService.getAccesoOrganizacion.mockResolvedValue(found);

        await expect(controller.getById(user, 'r1')).rejects.toStrictEqual(
          new UnauthorizedException('No eres el propietario de esta parcela'),
        );
      });
    });
  });
});
