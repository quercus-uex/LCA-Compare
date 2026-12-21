import { ConflictException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Poblacion } from '../generated/prisma/client';

@Injectable()
export class PoblacionService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(
    where: Prisma.PoblacionWhereUniqueInput,
  ): Promise<Poblacion | null> {
    return this.prisma.poblacion.findUnique({
      where,
    });
  }

  async findMany(params: {
    skip?: number;
    take?: number;
    cursor?: Prisma.PoblacionWhereUniqueInput;
    where?: Prisma.PoblacionWhereInput;
    orderBy?:
      | Prisma.PoblacionOrderByWithRelationInput
      | Prisma.PoblacionOrderByWithRelationInput[];
  }): Promise<Poblacion[]> {
    const { skip, take, cursor, where, orderBy } = params;
    return this.prisma.poblacion.findMany({
      skip,
      take,
      cursor,
      where,
      orderBy,
      include: { provincia: { include: { pais: true } } },
    });
  }

  async create(
    data: Prisma.XOR<
      Prisma.PoblacionCreateInput,
      Prisma.PoblacionUncheckedCreateInput
    >,
  ): Promise<Poblacion> {
    return this.prisma.poblacion.create({ data });
  }

  async update(params: {
    where: Prisma.PoblacionWhereUniqueInput;
    data: Prisma.XOR<
      Prisma.PoblacionUpdateInput,
      Prisma.PoblacionUncheckedUpdateInput
    >;
  }): Promise<Poblacion> {
    const { where, data } = params;
    return this.prisma.poblacion.update({ data, where });
  }

  /**
   * La clave ajena de Parcela es ON DELETE SET NULL: sin esta comprobación, las
   * parcelas de la población se quedarían sin ella y saldrían de los filtros.
   */
  async delete(where: Prisma.PoblacionWhereUniqueInput): Promise<Poblacion> {
    const parcelas = await this.prisma.parcela.count({
      where: { poblacion: where },
    });
    if (parcelas > 0) {
      throw new ConflictException({
        statusCode: HttpStatus.CONFLICT,
        error: 'in-use',
        message: 'No se puede eliminar la población porque tiene parcelas',
      });
    }
    return this.prisma.poblacion.delete({ where });
  }

  async findByCatastroIds(
    provinciaCatastro: number,
    poblacionCatastro: number,
    countryCode: string,
  ): Promise<Poblacion | undefined> {
    const res = await this.findMany({
      where: {
        provincia: {
          idCatastro: provinciaCatastro,
          pais: { codigo: countryCode },
        },
        idCatastro: poblacionCatastro,
      },
    });
    return res[0];
  }

  async count(where?: Prisma.PoblacionWhereInput): Promise<number> {
    return this.prisma.poblacion.count({ where });
  }
}
