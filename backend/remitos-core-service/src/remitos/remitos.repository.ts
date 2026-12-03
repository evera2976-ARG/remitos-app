import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { INCLUDE_REMITO } from './remito.mapper';

/** Cliente de Prisma dentro de una transacción. */
type Cliente = Prisma.TransactionClient;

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

  /** Ejecuta varias operaciones como una sola: o se guardan todas o ninguna. */
  enTransaccion<T>(fn: (tx: Cliente) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  private db(tx?: Cliente): Cliente {
    return tx ?? this.prisma;
  }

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

  crear(data: Prisma.RemitoUncheckedCreateInput, items: ItemEntrada[] = [], tx?: Cliente) {
    return this.db(tx).remito.create({
      data: { ...data, items: { create: items } },
      include: INCLUDE_REMITO,
    });
  }

  /**
   * Si `items` viene, REEMPLAZA todos los ítems del remito.
   * Sin `tx` abre su propia transacción; con `tx` participa de la del llamador.
   */
  actualizar(
    numero: string,
    data: Prisma.RemitoUncheckedUpdateInput,
    items?: ItemEntrada[],
    tx?: Cliente,
  ) {
    const ejecutar = async (db: Cliente) => {
      if (items) {
        const actual = await db.remito.findUniqueOrThrow({ where: { numero }, select: { id: true } });
        await db.remitoItem.deleteMany({ where: { remitoId: actual.id } });
        await db.remitoItem.createMany({
          data: items.map((i) => ({ ...i, remitoId: actual.id })),
        });
      }
      return db.remito.update({ where: { numero }, data, include: INCLUDE_REMITO });
    };
    return tx ? ejecutar(tx) : this.prisma.$transaction(ejecutar);
  }

  listar(where: Prisma.RemitoWhereInput) {
    return this.prisma.remito.findMany({
      where,
      include: INCLUDE_REMITO,
      orderBy: { fechaRemito: 'desc' },
    });
  }
}
