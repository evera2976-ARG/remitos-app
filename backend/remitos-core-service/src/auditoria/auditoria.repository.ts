import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AccionAuditoria = 'CREAR' | 'ACTUALIZAR';

/**
 * Capa de acceso a datos de auditoría (equivale a la hoja LOG del sistema original).
 * Aísla Prisma del servicio de auditoría.
 */
@Injectable()
export class AuditoriaRepository {
  constructor(private readonly prisma: PrismaService) {}

  crear(
    accion: AccionAuditoria,
    remitoId: number,
    detalle?: Prisma.InputJsonValue,
    usuarioId?: number,
    tx?: Prisma.TransactionClient,
  ) {
    // Si llega `tx`, participa de la misma transacción del remito para garantizar atomicidad.
    return (tx ?? this.prisma).auditoria.create({
      data: { accion, remitoId, detalle, usuarioId },
    });
  }

  listarPorRemito(numeroNormalizado: string) {
    return this.prisma.auditoria.findMany({
      where: {
        OR: [
          { remito: { numero: numeroNormalizado } },
          { remito: { remitoProveedor: numeroNormalizado } },
        ],
      },
      include: { usuario: { select: { nombre: true } } },
      orderBy: { fecha: 'desc' },
    });
  }
}
