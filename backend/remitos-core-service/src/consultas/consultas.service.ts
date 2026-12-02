import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { calcularKpis, hoyIso, resolverEstadosFiltro } from '../domain';
import { FeriadosService } from '../feriados/feriados.service';
import { aVista } from '../remitos/remito.mapper';
import { RemitosRepository } from '../remitos/remitos.repository';
import { ConsultaQueryDto } from './consultas.dto';
import { OrdenConsultaEnum } from './model/consulta-service.enum';
import { ConsultaScreenModel } from './model/consulta-service.model';

@Injectable()
export class ConsultasService {
  private readonly zona: string;

  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
    config: ConfigService,
  ) {
    this.zona = config.get<string>('TIMEZONE') ?? 'America/Argentina/Buenos_Aires';
  }

  async consultar(q: ConsultaQueryDto): Promise<ConsultaScreenModel> {
    const estados = resolverEstadosFiltro(q);

    // Filtros contradictorios: no puede haber resultados.
    if (estados && estados.length === 0) {
      return new ConsultaScreenModel({ total: 0, kpis: calcularKpis([]), items: [] });
    }

    const where: Prisma.RemitoWhereInput = {};
    if (q.inconvenientes !== undefined) where.inconvenientes = q.inconvenientes;
    if (q.farmaciaId) where.farmaciaId = q.farmaciaId;
    if (q.texto?.trim()) {
      const t = q.texto.trim();
      where.OR = [
        { numero: { contains: t, mode: 'insensitive' } },
        { oc: { contains: t, mode: 'insensitive' } },
        { afiliado: { nombre: { contains: t, mode: 'insensitive' } } },
        { items: { some: { serieTrazabilidad: { contains: t, mode: 'insensitive' } } } },
        { items: { some: { medicamento: { sku: { contains: t, mode: 'insensitive' } } } } },
        { obsRed: { contains: t, mode: 'insensitive' } },
        { observacionesPresentar: { contains: t, mode: 'insensitive' } },
      ];
    }

    const [filas, feriados] = await Promise.all([
      this.repo.listar(where),
      this.feriados.comoConjunto(),
    ]);
    const hoy = hoyIso(this.zona);
    let items = filas.map((r) => aVista(r, feriados, hoy));

    // El estado se calcula (no está en la base), por eso se filtra acá.
    // Con ~10 mil filas es inmediato; si crece, se puede mover a una vista SQL.
    if (estados) {
      items = items.filter((i) => i.estado !== null && estados.includes(i.estado));
    }

    // "Presentado pero sin duración medible" requiere el campo derivado.
    if (q.situacion === 'SIN_DURACION') {
      items = items.filter((i) => i.duracionHabiles === null);
    }

    // KPIs sobre el conjunto filtrado, antes de ordenar.
    const kpis = calcularKpis(items.map((i) => i.duracionHabiles));

    const nulosAlFinal = (v: number | null) => v ?? -1;
    if (q.orden === OrdenConsultaEnum.DEMORA) {
      items.sort((a, b) => nulosAlFinal(b.demoraDias) - nulosAlFinal(a.demoraDias));
    } else if (q.orden === OrdenConsultaEnum.DURACION) {
      items.sort(
        (a, b) => nulosAlFinal(b.duracionHabiles) - nulosAlFinal(a.duracionHabiles),
      );
    }

    return new ConsultaScreenModel({ total: items.length, kpis, items });
  }
}
