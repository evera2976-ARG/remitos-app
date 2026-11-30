import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CrearAfiliadoDto, CrearMedicamentoDto } from './catalogos.dto';

@Injectable()
export class CatalogosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Farmacias activas con su localidad y provincia (aplanadas para el front). */
  async farmacias() {
    const filas = await this.prisma.farmacia.findMany({
      where: { activa: true },
      include: { localidad: { include: { provincia: true } } },
      orderBy: { nombre: 'asc' },
    });
    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      localidad: f.localidad?.nombre ?? null,
      provincia: f.localidad?.provincia.nombre ?? null,
    }));
  }

  buscarFarmaciaPorId(id: number) {
    return this.prisma.farmacia.findUnique({ where: { id } });
  }

  obrasSociales() {
    return this.prisma.obraSocial.findMany({ orderBy: { nombre: 'asc' } });
  }

  afiliados(texto?: string, obraSocialId?: number) {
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

  crearAfiliado(dto: CrearAfiliadoDto) {
    return this.prisma.afiliado.create({
      data: { nombre: dto.nombre.trim(), obraSocialId: dto.obraSocialId },
      include: { obraSocial: true },
    });
  }

  medicamentos() {
    return this.prisma.medicamento.findMany({ orderBy: { nombre: 'asc' } });
  }

  async crearMedicamento(dto: CrearMedicamentoDto) {
    try {
      return await this.prisma.medicamento.create({
        data: { sku: dto.sku.trim().toUpperCase(), nombre: dto.nombre.trim() },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(`Ya existe un medicamento con SKU ${dto.sku}`);
      }
      throw e;
    }
  }
}
