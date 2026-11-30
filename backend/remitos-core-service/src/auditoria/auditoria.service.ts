import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AccionAuditoria = 'CREAR' | 'ACTUALIZAR';

@Injectable()
export class AuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  registrar(
    accion: AccionAuditoria,
    remitoId: number,
    detalle?: Prisma.InputJsonValue,
  ) {
    return this.prisma.auditoria.create({
      data: { accion, remitoId, detalle },
    });
  }

  historialDeRemito(numero: string) {
    return this.prisma.auditoria.findMany({
      where: { remito: { numero } },
      orderBy: { fecha: 'desc' },
    });
  }
}
