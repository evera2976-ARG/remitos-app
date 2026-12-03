import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { calcularKpis, resolverEstadosFiltro } from '../domain';
import { FeriadosService } from '../feriados/feriados.service';
import { aVista } from '../remitos/remito.mapper';
import { RemitosRepository } from '../remitos/remitos.repository';
import { ConsultaQueryDto } from './consultas.dto';
import { COMPARADORES } from './consultas.ordenes';
import { OrdenConsultaEnum } from './model/consulta-service.enum';
import { ConsultaScreenModel } from './model/consulta-service.model';

@Injectable()
export class ConsultasService {
  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
  ) {}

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

    const [filas, { feriados, hoy }] = await Promise.all([
      this.repo.listar(where),
      this.feriados.contextoTiempo(),
    ]);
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

    const comparar = COMPARADORES[q.orden ?? OrdenConsultaEnum.RECIENTE];
    if (comparar) items.sort(comparar);

    return new ConsultaScreenModel({ total: items.length, kpis, items });
  }
}
