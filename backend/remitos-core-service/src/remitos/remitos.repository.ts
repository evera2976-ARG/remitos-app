import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { INCLUDE_REMITO } from './remito.mapper';

export interface ItemEntrada {
  medicamentoId: number;
  cantidad: number;
  serieTrazabilidad?: string;
}

/**
 * Capa de acceso a datos. Es la ÚNICA que conoce Prisma para remitos:
 * el servicio no arma consultas, solo pide operaciones con nombre de negocio.
 * (Equivale a RemitosRepo del proyecto en Apps Script.)
 */
@Injectable()
export class RemitosRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorNumero(numero: string) {
    return this.prisma.remito.findUnique({ where: { numero }, include: INCLUDE_REMITO });
  }

  /** Remitos cuyo número TERMINA con `fin` (búsqueda por los últimos dígitos). */
  buscarPorTerminacion(fin: string, limite: number) {
    return this.prisma.remito.findMany({
      where: { numero: { endsWith: fin } },
      include: INCLUDE_REMITO,
      orderBy: { numero: 'desc' },
      take: limite,
    });
  }

  existe(numero: string) {
    return this.prisma.remito.count({ where: { numero } }).then((c) => c > 0);
  }

  crear(data: Prisma.RemitoUncheckedCreateInput, items: ItemEntrada[] = []) {
    return this.prisma.remito.create({
      data: { ...data, items: { create: items } },
      include: INCLUDE_REMITO,
    });
  }

  /** Si `items` viene, REEMPLAZA todos los ítems del remito (en una transacción). */
  actualizar(
    numero: string,
    data: Prisma.RemitoUncheckedUpdateInput,
    items?: ItemEntrada[],
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (items) {
        const actual = await tx.remito.findUniqueOrThrow({ where: { numero }, select: { id: true } });
        await tx.remitoItem.deleteMany({ where: { remitoId: actual.id } });
        await tx.remitoItem.createMany({
          data: items.map((i) => ({ ...i, remitoId: actual.id })),
        });
      }
      return tx.remito.update({ where: { numero }, data, include: INCLUDE_REMITO });
    });
  }

  listar(where: Prisma.RemitoWhereInput) {
    return this.prisma.remito.findMany({
      where,
      include: INCLUDE_REMITO,
      orderBy: { fechaRemito: 'desc' },
    });
  }
}
