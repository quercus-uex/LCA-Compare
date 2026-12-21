import { PoblacionService } from './poblacion.service';

describe('PoblacionService', () => {
  describe('delete', () => {
    const setup = (parcelas: number) => {
      const deletePoblacion = jest.fn().mockResolvedValue({ id: 'pob1' });
      const service = new PoblacionService({
        parcela: { count: jest.fn().mockResolvedValue(parcelas) },
        poblacion: { delete: deletePoblacion },
      } as never);
      return { service, deletePoblacion };
    };

    it('rejects deleting a town that still has plots', async () => {
      const { service, deletePoblacion } = setup(2);

      await expect(service.delete({ id: 'pob1' })).rejects.toMatchObject({
        status: 409,
        response: { error: 'in-use' },
      });
      expect(deletePoblacion).not.toHaveBeenCalled();
    });

    it('deletes a town without plots', async () => {
      const { service, deletePoblacion } = setup(0);

      await expect(service.delete({ id: 'pob1' })).resolves.toEqual({
        id: 'pob1',
      });
      expect(deletePoblacion).toHaveBeenCalledWith({ where: { id: 'pob1' } });
    });
  });

  describe('findByCatastroIds', () => {
    it('looks the town up by its catastro ids and country, returning the first match or undefined', async () => {
      const findMany = jest
        .fn()
        .mockResolvedValueOnce([{ id: 'pob1' }, { id: 'pob2' }])
        .mockResolvedValueOnce([]);
      const service = new PoblacionService({
        poblacion: { findMany },
      } as never);

      await expect(service.findByCatastroIds(6, 44, 'ES')).resolves.toEqual({
        id: 'pob1',
      });
      await expect(service.findByCatastroIds(6, 44, 'ES')).resolves.toBe(
        undefined,
      );

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            provincia: { idCatastro: 6, pais: { codigo: 'ES' } },
            idCatastro: 44,
          },
        }),
      );
    });
  });
});
