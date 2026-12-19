import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Capa de acceso a datos de catálogos (farmacias, obras sociales, afiliados y medicamentos).
 * Aísla las consultas de Prisma respecto de `CatalogosService`.
 */
@Injectable()
export class CatalogosRepository {
  constructor(private readonly prisma: PrismaService) {}

  listarFarmaciasActivas() {
    return this.prisma.farmacia.findMany({
      where: { activa: true },
      include: { localidad: { include: { provincia: true } } },
      orderBy: { nombre: 'asc' },
    });
  }

  buscarFarmaciaPorId(id: number) {
    return this.prisma.farmacia.findUnique({ where: { id } });
  }

  listarObrasSociales() {
    return this.prisma.obraSocial.findMany({ orderBy: { nombre: 'asc' } });
  }

  listarAfiliados(texto?: string, obraSocialId?: number) {
    return this.prisma.afiliado.findMany({
      where: {
        obraSocialId,
        nombre: texto ? { contains: texto, mode: 'insensitive' } : undefined,
      },
      include: { obraSocial: true },
      orderBy: { nombre: 'asc' },
      take: 200,
    });
  }

  crearAfiliado(nombre: string, obraSocialId: number) {
    return this.prisma.afiliado.create({
      data: { nombre, obraSocialId },
      include: { obraSocial: true },
    });
  }

  listarMedicamentos() {
    return this.prisma.medicamento.findMany({ orderBy: { nombre: 'asc' } });
  }

  crearMedicamento(sku: string, nombre: string) {
    return this.prisma.medicamento.create({
      data: { sku, nombre },
    });
  }
}
