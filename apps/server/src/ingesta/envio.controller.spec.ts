import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { EnvioController } from './envio.controller';
import type { PrismaService } from '../prisma/prisma.service';
import type { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';

describe('EnvioController', () => {
  let findUnique: jest.Mock;
  let getAccesoOrganizacion: jest.Mock;
  let controller: EnvioController;
  const owner = { sub: 'u1', email: 'ana@example.com' };

  const envio = (
    idResultadoEnvio: string | null,
    idResultadoCultivo: string,
  ) => ({
    exportacionId: 'e1',
    idResultadoImpacto: idResultadoEnvio,
    fechaRecepcion: new Date('2026-12-17T10:00:00.000Z'),
    cultivo: {
      fechaInicioCampania: new Date('2025-11-01T00:00:00.000Z'),
      idResultadoImpacto: idResultadoCultivo,
      parcela: { idPropietario: 'u1' },
    },
  });

  beforeEach(() => {
    findUnique = jest.fn();
    getAccesoOrganizacion = jest.fn();
    controller = new EnvioController(
      { envioCapture: { findUnique } } as unknown as PrismaService,
      { getAccesoOrganizacion } as unknown as OrganizacionAccesoService,
    );
  });

  it('returns the current result of the campaign and that it is the envío one', async () => {
    findUnique.mockResolvedValue(envio('r1', 'r1'));

    await expect(controller.get(owner, 'e1')).resolves.toEqual({
      data: {
        exportacionId: 'e1',
        idResultado: 'r1',
        vigente: true,
        fechaRecepcion: '2026-12-17T10:00:00.000Z',
      },
    });
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { exportacionId: 'e1' } }),
    );
  });

  it('points an old envío to the newer result of its campaign (vigente = false)', async () => {
    // El resultado del envío se borró al sustituirlo (ON DELETE SET NULL)
    findUnique.mockResolvedValue(envio(null, 'r2'));

    await expect(controller.get(owner, 'e1')).resolves.toMatchObject({
      data: { idResultado: 'r2', vigente: false },
    });
  });

  it('answers 404 for an unknown envío', async () => {
    findUnique.mockResolvedValue(null);

    await expect(controller.get(owner, 'e1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('applies the same access rule as the result: a stranger gets 401', async () => {
    findUnique.mockResolvedValue(envio('r1', 'r1'));
    getAccesoOrganizacion.mockResolvedValue(null);

    await expect(
      controller.get({ sub: 'otro', email: 'x@example.com' }, 'e1'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('lets an organization admin with the campaign year consented see it', async () => {
    findUnique.mockResolvedValue(envio('r1', 'r1'));
    getAccesoOrganizacion.mockResolvedValue({ anios: [2025] });

    await expect(
      controller.get({ sub: 'admin', email: 'x@example.com' }, 'e1'),
    ).resolves.toMatchObject({ data: { vigente: true } });
    expect(getAccesoOrganizacion).toHaveBeenCalledWith('admin', 'u1');
  });
});
