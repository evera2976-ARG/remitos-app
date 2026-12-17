import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizarNumeroRemito } from '../domain';
import { PrismaService } from '../prisma/prisma.service';

export type AccionAuditoria = 'CREAR' | 'ACTUALIZAR';

@Injectable()
export class AuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  registrar(
    accion: AccionAuditoria,
    remitoId: number,
    detalle?: Prisma.InputJsonValue,
    usuarioId?: number,
    tx?: Prisma.TransactionClient,
  ) {
    // Con `tx`, el registro entra en la misma transacción que el cambio auditado.
    return (tx ?? this.prisma).auditoria.create({
      data: { accion, remitoId, detalle, usuarioId },
    });
  }

  historialDeRemito(numero: string) {
    const n = normalizarNumeroRemito(numero);
    return this.prisma.auditoria.findMany({
      where: {
        OR: [{ remito: { numero: n } }, { remito: { remitoProveedor: n } }],
      },
      include: { usuario: { select: { nombre: true } } },
      orderBy: { fecha: 'desc' },
    });
  }
}
