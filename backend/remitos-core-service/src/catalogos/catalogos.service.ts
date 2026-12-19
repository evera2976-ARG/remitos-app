import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CrearAfiliadoDto, CrearMedicamentoDto } from './catalogos.dto';
import { CatalogosRepository } from './catalogos.repository';

@Injectable()
export class CatalogosService {
  constructor(private readonly repo: CatalogosRepository) {}

  /** Farmacias activas con su localidad y provincia (aplanadas para el front). */
  async farmacias() {
    const filas = await this.repo.listarFarmaciasActivas();
    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      localidad: f.localidad?.nombre ?? null,
      provincia: f.localidad?.provincia.nombre ?? null,
    }));
  }

  buscarFarmaciaPorId(id: number) {
    return this.repo.buscarFarmaciaPorId(id);
  }

  obrasSociales() {
    return this.repo.listarObrasSociales();
  }

  afiliados(texto?: string, obraSocialId?: number) {
    return this.repo.listarAfiliados(texto, obraSocialId);
  }

  crearAfiliado(dto: CrearAfiliadoDto) {
    return this.repo.crearAfiliado(dto.nombre.trim(), dto.obraSocialId);
  }

  medicamentos() {
    return this.repo.listarMedicamentos();
  }

  async crearMedicamento(dto: CrearMedicamentoDto) {
    try {
      return await this.repo.crearMedicamento(
        dto.sku.trim().toUpperCase(),
        dto.nombre.trim(),
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(`Ya existe un medicamento con SKU ${dto.sku}`);
      }
      throw e;
    }
  }
}
