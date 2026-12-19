import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizarNumeroRemito } from '../domain';
import { AccionAuditoria, AuditoriaRepository } from './auditoria.repository';

export { AccionAuditoria } from './auditoria.repository';

@Injectable()
export class AuditoriaService {
  constructor(private readonly repo: AuditoriaRepository) {}

  /** Registra un evento de auditoría (de alta o actualización), opcionalmente dentro de `tx`. */
  registrar(
    accion: AccionAuditoria,
    remitoId: number,
    detalle?: Prisma.InputJsonValue,
    usuarioId?: number,
    tx?: Prisma.TransactionClient,
  ) {
    return this.repo.crear(accion, remitoId, detalle, usuarioId, tx);
  }

  /** Devuelve el historial cronológico descendente buscando por R1209 o R1213. */
  historialDeRemito(numero: string) {
    return this.repo.listarPorRemito(normalizarNumeroRemito(numero));
  }
}
