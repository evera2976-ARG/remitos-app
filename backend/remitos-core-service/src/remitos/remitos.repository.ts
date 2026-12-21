import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { INCLUDE_REMITO, RemitoCompleto } from './remito.mapper';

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
 * (Equivale a PedidoRepo del proyecto en Apps Script.)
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

  /** Busca por remito intercompany (R1209) o del proveedor (R1213). */
  buscarPorNumero(numero: string) {
    if (numero.startsWith('R1209')) {
      return this.prisma.remito.findUnique({ where: { numero }, include: INCLUDE_REMITO });
    }
    if (numero.startsWith('R1213')) {
      return this.prisma.remito.findUnique({
        where: { remitoProveedor: numero },
        include: INCLUDE_REMITO,
      });
    }
    return this.prisma.remito.findFirst({
      where: { OR: [{ numero }, { remitoProveedor: numero }] },
      include: INCLUDE_REMITO,
    });
  }

  /**
   * Búsqueda por últimos dígitos (sufijo) o por prefijo ('R1209' | 'R1213').
   * Cuando no se especifica prefijo, siempre prioriza coincidencias en R1213
   * (remito proveedor) y solo recurre a R1209 si no hubo coincidencias en R1213.
   */
  async buscarPorSufijo(
    sufijo: string,
    prefijo: '' | 'R1209' | 'R1213',
    limite: number,
  ): Promise<RemitoCompleto[]> {
    const usarProv = !prefijo || prefijo === 'R1213';
    const usarInter = !prefijo || prefijo === 'R1209';

    if (usarProv) {
      const porProv = await this.prisma.remito.findMany({
        where: {
          remitoProveedor: sufijo ? { endsWith: sufijo } : { not: null },
        },
        include: INCLUDE_REMITO,
        orderBy: { id: 'desc' },
        take: limite,
      });
      if (porProv.length > 0 || prefijo === 'R1213') {
        return porProv;
      }
    }

    if (usarInter) {
      return this.prisma.remito.findMany({
        where: sufijo ? { numero: { endsWith: sufijo } } : {},
        include: INCLUDE_REMITO,
        orderBy: { id: 'desc' },
        take: limite,
      });
    }

    return [];
  }

  existe(numero: string) {
    return this.prisma.remito.count({ where: { numero } }).then((c) => c > 0);
  }

  existeProveedor(remitoProveedor: string, excluirId?: number) {
    return this.prisma.remito
      .count({
        where: {
          remitoProveedor,
          ...(excluirId !== undefined ? { id: { not: excluirId } } : {}),
        },
      })
      .then((c) => c > 0);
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
      orderBy: [{ fechaRemito: 'desc' }, { id: 'desc' }],
    });
  }

  /** Actualiza los datos logísticos (orden de retiro, envío, etiqueta y estado) de un remito. */
  actualizarLogistica(
    numero: string,
    data: {
      logisticaOperador?: string | null;
      logisticaOrdenRetiro?: string | null;
      logisticaNumeroEnvio?: string | null;
      logisticaEstado?: string | null;
      logisticaEtiquetaUrl?: string | null;
    },
  ) {
    return this.prisma.remito.update({
      where: { numero },
      data,
    });
  }
}
