import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConsultasService } from '../consultas/consultas.service';
import { OrdenConsultaEnum } from '../consultas/model/consulta-service.enum';
import { ESTADOS_GENERALES, EstadoGeneral, Situacion } from '../domain';
import {
  ClasificarInconvenienteDto,
  ExtraerRemitoDto,
  InterpretarConsultaDto,
} from './ia.dto';
import { IaSimuladoAdapter } from './ia-simulado.adapter';
import { IA_PROVIDER, IaProvider } from './ia.port';

@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);

  constructor(
    @Inject(IA_PROVIDER)
    private readonly provider: IaProvider,
    private readonly simulado: IaSimuladoAdapter,
    private readonly consultas: ConsultasService,
  ) {}

  async extraerRemito(dto: ExtraerRemitoDto) {
    try {
      return await this.provider.extraerRemito(dto);
    } catch (error) {
      this.logger.warn(`Fallback a simulado en extraerRemito: ${error instanceof Error ? error.message : String(error)}`);
      return this.simulado.extraerRemito(dto);
    }
  }

  async interpretarConsulta(dto: InterpretarConsultaDto) {
    try {
      return await this.provider.interpretarConsulta(dto.pregunta);
    } catch (error) {
      this.logger.warn(`Fallback a simulado en interpretarConsulta: ${error instanceof Error ? error.message : String(error)}`);
      return this.simulado.interpretarConsulta(dto.pregunta);
    }
  }

  async clasificarInconveniente(dto: ClasificarInconvenienteDto) {
    const entrada = {
      numeroInterno: dto.numero,
      detalleInconvenientes: dto.detalleInconvenientes,
      obsRed: dto.obsRed,
    };
    try {
      return await this.provider.clasificarInconveniente(entrada);
    } catch (error) {
      this.logger.warn(`Fallback a simulado en clasificarInconveniente: ${error instanceof Error ? error.message : String(error)}`);
      return this.simulado.clasificarInconveniente(entrada);
    }
  }

  /**
   * Responde preguntas conversacionales consultando los remitos reales en Postgres
   * según los filtros interpretados por la IA.
   */
  async chat(pregunta: string) {
    const interpretado = await this.interpretarConsulta({ pregunta });
    const q = pregunta.toLowerCase();
    const f = interpretado.filtros;
    const estadoGeneral = (ESTADOS_GENERALES as readonly string[]).includes(f.estadoGeneral ?? '')
      ? (f.estadoGeneral as EstadoGeneral)
      : undefined;
    const situacion =
      f.situacion === 'SIN_PRESENTAR' || f.situacion === 'SIN_DURACION'
        ? (f.situacion as Situacion)
        : undefined;
    const inconvenientes =
      f.inconvenientes === 'true' ? true : f.inconvenientes === 'false' ? false : undefined;
    const orden =
      f.orden === 'demora'
        ? OrdenConsultaEnum.DEMORA
        : f.orden === 'duracion'
          ? OrdenConsultaEnum.DURACION
          : OrdenConsultaEnum.RECIENTE;

    const { items, kpis } = await this.consultas.consultar({
      estadoGeneral,
      situacion,
      inconvenientes,
      orden,
      texto: f.texto === 'OCA' || f.texto === 'ANDREANI' ? undefined : f.texto,
    });

    let filtrados = items;
    if (f.soloPresentados || (q.includes('presentad') && !q.includes('sin presentar') && !q.includes('faltan presentar'))) {
      filtrados = filtrados.filter((r) => r.presentado);
    }
    if (f.soloPendientes) {
      filtrados = filtrados.filter((r) => !r.presentado);
    }
    if (f.soloDispensados) {
      const estadosDispensados = new Set([
        'PARA PRESENTAR',
        'ENTREGADO AL PACIENTE',
        'DOCUMENTACION EN VIAJE',
        'DOCUMENTACIÓN EN VIAJE',
        'CONFORMADO POR AFILIADO EN VIAJE',
      ]);
      filtrados = filtrados.filter((r) => {
        const est = (r.estado ?? '').toUpperCase();
        const obs = `${r.obsRed ?? ''} ${r.observacionesPresentar ?? ''} ${r.detalleInconvenientes ?? ''}`.toLowerCase();
        return (
          estadosDispensados.has(est) ||
          Boolean(r.retiroAfiliado) ||
          Boolean(r.fechaConfPaciente) ||
          obs.includes('entregad') ||
          obs.includes('dispensad')
        );
      });
    }
    if (f.estadosIncluidos?.length) {
      const inc = new Set(f.estadosIncluidos.map((e) => e.toUpperCase()));
      filtrados = filtrados.filter((r) => inc.has((r.estado ?? '').toUpperCase()));
    }
    if (f.estadosExcluidos?.length) {
      const exc = new Set(f.estadosExcluidos.map((e) => e.toUpperCase()));
      filtrados = filtrados.filter((r) => !exc.has((r.estado ?? '').toUpperCase()));
    }
    if (q.includes('demorad') || q.includes('7 dias') || q.includes('7 días')) {
      filtrados = filtrados.filter((r) => (r.demoraDias ?? r.duracionHabiles ?? 0) > 7);
    }
    if (q.includes('oca')) {
      filtrados = filtrados.filter((r) => r.logisticaOperador === 'OCA');
    } else if (q.includes('andreani')) {
      filtrados = filtrados.filter((r) => r.logisticaOperador === 'ANDREANI');
    } else if (q.includes('tracking') || q.includes('retiro')) {
      filtrados = filtrados.filter((r) => Boolean(r.logisticaOrdenRetiro));
    }
    if (q.includes('anmat') && q.includes('confirmad')) {
      filtrados = filtrados.filter((r) => r.estadoAnmat === 'CONFIRMADA');
    } else if (q.includes('anmat') && q.includes('informad')) {
      filtrados = filtrados.filter((r) => r.estadoAnmat === 'INFORMADA');
    }

    const totalCoincidencias = filtrados.length;
    const muestra = filtrados.slice(0, 8).map((r) => ({
      numero: r.numero,
      remitoProveedor: r.remitoProveedor,
      farmacia: r.farmacia?.nombre ?? '—',
      estado: r.estado ?? '—',
      estadoGeneral: r.estadoGeneral ?? '—',
      estadoAnmat: r.estadoAnmat,
      logisticaOperador: r.logisticaOperador,
      logisticaEstado: r.logisticaEstado,
      demoraDias: r.demoraDias,
    }));

    const respuesta =
      totalCoincidencias === 0
        ? `No encontré remitos que coincidan con "${pregunta}". (${interpretado.interpretacion})`
        : `Encontré **${totalCoincidencias} remito(s)** para tu consulta (${interpretado.interpretacion}). Promedio de duración medida: ${kpis.promedio ?? '—'} días hábiles (máximo ${kpis.maximo ?? '—'}).`;

    return {
      origen: interpretado.origen,
      respuesta,
      filtrosAplicados: interpretado.filtros,
      totalCoincidencias,
      muestra,
    };
  }
}
