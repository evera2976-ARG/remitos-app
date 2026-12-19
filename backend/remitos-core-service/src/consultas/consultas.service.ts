import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RemitosConfig } from '../config/remitos-config';
import { calcularKpis, normalizarNumeroRemito, resolverEstadosFiltro } from '../domain';
import { FeriadosService } from '../feriados/feriados.service';
import { aVista } from '../remitos/remito.mapper';
import { RemitosRepository } from '../remitos/remitos.repository';
import { ConsultaQueryDto } from './consultas.dto';
import { filtrarEnMemoria } from './consultas.filtros';
import { COMPARADORES } from './consultas.ordenes';
import { OrdenConsultaEnum } from './model/consulta-service.enum';
import { ConsultaScreenModel } from './model/consulta-service.model';

@Injectable()
export class ConsultasService {
  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
    private readonly config: RemitosConfig,
  ) {}

  async consultar(q: ConsultaQueryDto): Promise<ConsultaScreenModel> {
    const estadosPermitidos = resolverEstadosFiltro(q);

    // Filtros contradictorios: no puede haber resultados.
    if (estadosPermitidos && estadosPermitidos.length === 0) {
      return new ConsultaScreenModel({
        total: 0,
        kpis: calcularKpis([], [], this.config.minRemitosTop),
        items: [],
      });
    }

    const where = this.armarWherePrisma(q);
    const [filas, { feriados, hoy }] = await Promise.all([
      this.repo.listar(where),
      this.feriados.contextoTiempo(),
    ]);

    const vistas = filas.map((r) =>
      aVista(r, feriados, hoy, this.config.usarIntercompanySiFalta),
    );
    const items = filtrarEnMemoria(vistas, { query: q, estadosPermitidos });

    // KPIs y rankings sobre el conjunto filtrado, antes de ordenar.
    const kpis = calcularKpis(
      items.map((i) => i.duracionHabiles),
      items.map((i) => ({
        farmacia: i.farmacia?.nombre ?? null,
        duracionHabiles: i.duracionHabiles,
        inconvenientes: i.inconvenientes,
      })),
      this.config.minRemitosTop,
    );

    const comparar = COMPARADORES[q.orden ?? OrdenConsultaEnum.RECIENTE];
    if (comparar) items.sort(comparar);

    return new ConsultaScreenModel({ total: items.length, kpis, items });
  }

  /** Traduce los filtros que pueden ejecutarse directamente en PostgreSQL vía Prisma. */
  private armarWherePrisma(q: ConsultaQueryDto): Prisma.RemitoWhereInput {
    const where: Prisma.RemitoWhereInput = {};
    if (q.inconvenientes !== undefined) where.inconvenientes = q.inconvenientes;
    if (q.farmaciaId) where.farmaciaId = q.farmaciaId;
    if (q.farmacia?.trim()) {
      where.farmacia = { nombre: { contains: q.farmacia.trim(), mode: 'insensitive' } };
    }
    if (q.obraSocialId) {
      where.afiliado = { obraSocialId: q.obraSocialId };
    }
    if (q.numeroSerie?.trim()) {
      where.items = {
        some: { serieTrazabilidad: { contains: q.numeroSerie.trim(), mode: 'insensitive' } },
      };
    }
    if (q.texto?.trim()) {
      const t = q.texto.trim();
      const tRemito = normalizarNumeroRemito(t);
      const condiciones: Prisma.RemitoWhereInput[] = [
        { numero: { contains: t, mode: 'insensitive' } },
        { remitoProveedor: { contains: t, mode: 'insensitive' } },
        { oc: { contains: t, mode: 'insensitive' } },
        { farmacia: { nombre: { contains: t, mode: 'insensitive' } } },
        { afiliado: { nombre: { contains: t, mode: 'insensitive' } } },
        { items: { some: { serieTrazabilidad: { contains: t, mode: 'insensitive' } } } },
        { items: { some: { medicamento: { sku: { contains: t, mode: 'insensitive' } } } } },
        { obsRed: { contains: t, mode: 'insensitive' } },
        { observacionesPresentar: { contains: t, mode: 'insensitive' } },
      ];
      // Si el usuario buscó con guiones/espacios (ej. R1209-10000025), también compara normalizado.
      if (tRemito && tRemito !== t.toUpperCase()) {
        condiciones.push(
          { numero: { contains: tRemito, mode: 'insensitive' } },
          { remitoProveedor: { contains: tRemito, mode: 'insensitive' } },
        );
      }
      where.OR = condiciones;
    }
    return where;
  }
}
