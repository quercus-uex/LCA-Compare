import { UnauthorizedException } from '@nestjs/common';
import type { OrganizacionAccesoService } from '../organizacion/organizacion-acceso.service';

/**
 * Un cultivo (y su resultado) lo ve el propietario de la parcela o el
 * administrador de una organización a la que el propietario ha consentido la
 * campaña (año UTC del inicio). Lanza 401 en otro caso.
 */
export async function assertPuedeVerCultivo(
  accesoService: Pick<OrganizacionAccesoService, 'getAccesoOrganizacion'>,
  idUsuario: string,
  cultivo: {
    fechaInicioCampania: Date;
    parcela: { idPropietario: string };
  },
): Promise<void> {
  if (cultivo.parcela.idPropietario === idUsuario) return;
  const acceso = await accesoService.getAccesoOrganizacion(
    idUsuario,
    cultivo.parcela.idPropietario,
  );
  const anio = cultivo.fechaInicioCampania.getUTCFullYear();
  if (!acceso?.anios.includes(anio))
    throw new UnauthorizedException('No eres el propietario de esta parcela');
}
