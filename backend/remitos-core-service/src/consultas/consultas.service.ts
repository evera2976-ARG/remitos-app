import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import {
  calcularKpis,
  cumpleFiltroRemito,
  normalizarNumeroRemito,
  resolverEstadosFiltro,
} from '../domain';
import { FeriadosService } from '../feriados/feriados.service';
import { aVista } from '../remitos/remito.mapper';
import { RemitosRepository } from '../remitos/remitos.repository';
import { ConsultaQueryDto } from './consultas.dto';
import { COMPARADORES } from './consultas.ordenes';
import { OrdenConsultaEnum } from './model/consulta-service.enum';
import { ConsultaScreenModel } from './model/consulta-service.model';

@Injectable()
export class ConsultasService {
  private readonly usarIntercompanySiFalta: boolean;
  private readonly minRemitosTop: number;

  constructor(
    private readonly repo: RemitosRepository,
    private readonly feriados: FeriadosService,
    config: ConfigService,
  ) {
    this.usarIntercompanySiFalta =
      config.get<string>('USAR_FECHA_INTERCOMPANY_SI_FALTA_PROVEEDOR') !== 'false';
    const minTop = Number(config.get<string>('MIN_REMITOS_TOP_FARMACIAS') ?? 3);
    this.minRemitosTop = Number.isFinite(minTop) && minTop >= 1 ? minTop : 3;
  }

  async consultar(q: ConsultaQueryDto): Promise<ConsultaScreenModel> {
    const estados = resolverEstadosFiltro(q);

    // Filtros contradictorios: no puede haber resultados.
    if (estados && estados.length === 0) {
      return new ConsultaScreenModel({
        total: 0,
        kpis: calcularKpis([], [], this.minRemitosTop),
        items: [],
      });
    }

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
      if (tRemito && tRemito !== t.toUpperCase()) {
        condiciones.push(
          { numero: { contains: tRemito, mode: 'insensitive' } },
          { remitoProveedor: { contains: tRemito, mode: 'insensitive' } },
        );
      }
      where.OR = condiciones;
    }

    const [filas, { feriados, hoy }] = await Promise.all([
      this.repo.listar(where),
      this.feriados.contextoTiempo(),
    ]);
    let items = filas.map((r) => aVista(r, feriados, hoy, this.usarIntercompanySiFalta));

    // Filtros derivados o por sufijo de remito
    if (estados) {
      items = items.filter((i) => i.estado !== null && estados.includes(i.estado));
    }
    if (q.remito?.trim()) {
      items = items.filter((i) => cumpleFiltroRemito(i.numero, q.remito));
    }
    if (q.remitoProveedor?.trim()) {
      items = items.filter((i) => cumpleFiltroRemito(i.remitoProveedor, q.remitoProveedor));
    }
    if (q.medidoDesde) {
      items = items.filter((i) => i.medidoDesde === q.medidoDesde);
    }

    // "Presentado pero sin duración medible" requiere el campo derivado.
    if (q.situacion === 'SIN_DURACION') {
      items = items.filter((i) => i.duracionHabiles === null);
    }

    // KPIs y rankings sobre el conjunto filtrado, antes de ordenar.
    const kpis = calcularKpis(
      items.map((i) => i.duracionHabiles),
      items.map((i) => ({
        farmacia: i.farmacia?.nombre ?? null,
        duracionHabiles: i.duracionHabiles,
        inconvenientes: i.inconvenientes,
      })),
      this.minRemitosTop,
    );

    const comparar = COMPARADORES[q.orden ?? OrdenConsultaEnum.RECIENTE];
    if (comparar) items.sort(comparar);

    return new ConsultaScreenModel({ total: items.length, kpis, items });
  }
}
