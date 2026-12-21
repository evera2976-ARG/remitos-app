import { Injectable } from '@nestjs/common';
import {
  ClasificacionInconvenienteIa,
  ClasificarInconvenienteEntrada,
  ExtraerRemitoEntrada,
  FiltrosConsultasIa,
  IaProvider,
  RemitoExtraidoIa,
  RespuestaCopilotoIa,
} from './ia.port';

/**
 * Adaptador simulado de IA (`IA_MODO=simulado`).
 * Permite probar OCR/extracción, copiloto de lenguaje natural y clasificación
 * de inconvenientes en local y Render sin requerir una `GEMINI_API_KEY`.
 */
@Injectable()
export class IaSimuladoAdapter implements IaProvider {
  async extraerRemito(entrada: ExtraerRemitoEntrada): Promise<RemitoExtraidoIa> {
    const texto = `${entrada.textoCrudo ?? ''} ${entrada.nombreArchivo ?? ''}`;

    const matchR1213 = /R?1213[- ]?(\d{8})/i.exec(texto);
    const matchFecha = /(\d{4}-\d{2}-\d{2})/.exec(texto);
    const matchSku = /(SKU-\d{4})/i.exec(texto);
    const matchSerie = /(SERIE[-_A-Z0-9]+|\b(?!1213|1209)\d{12,18}\b)/i.exec(texto);

    return {
      origen: 'SIMULADO',
      remitoProveedor: matchR1213 ? `R1213${matchR1213[1]}` : 'R121300000999',
      fechaRemitoProveedor: matchFecha ? matchFecha[1] : new Date().toISOString().slice(0, 10),
      farmaciaNombre: /san martin/i.test(texto)
        ? 'Farmacia San Martín'
        : /del plata/i.test(texto)
          ? 'Farmacia del Plata'
          : 'Farmacia Central',
      afiliadoNombre: 'Afiliado 1001',
      observaciones: entrada.nombreArchivo
        ? `Extraído de ${entrada.nombreArchivo} (Simulado)`
        : 'Extraído automáticamente (Simulado)',
      items: [
        {
          sku: matchSku ? matchSku[1].toUpperCase() : 'SKU-0001',
          cantidad: 1,
          serieTrazabilidad: matchSerie ? matchSerie[1] : 'SIM-IA-7790001234',
        },
      ],
    };
  }

  async interpretarConsulta(pregunta: string): Promise<RespuestaCopilotoIa> {
    const q = pregunta.toLowerCase();
    const filtros: FiltrosConsultasIa = {};
    const partes: string[] = [];

    if (q.includes('sin presentar') || q.includes('pendiente') || q.includes('faltan presentar')) {
      filtros.situacion = 'SIN_PRESENTAR';
      filtros.soloPendientes = true;
      partes.push('sin presentar');
    } else if (q.includes('presentad')) {
      filtros.estadoGeneral = 'PROCESO FINALIZADO';
      filtros.soloPresentados = true;
      partes.push('presentados');
    }

    if (q.includes('dispensad') || q.includes('entregado al paciente') || q.includes('entregados a paciente')) {
      filtros.soloDispensados = true;
      filtros.soloPendientes = true;
      filtros.situacion = 'SIN_PRESENTAR';
      partes.push('dispensados al paciente pendientes');
    }

    if (q.includes('no esten en viaje') || q.includes('no estén en viaje') || q.includes('sin viaje')) {
      filtros.estadosExcluidos = [
        'DOCUMENTACION EN VIAJE',
        'DOCUMENTACIÓN EN VIAJE',
        'CONFORMADO POR AFILIADO EN VIAJE',
        'CONFORMADO POR PUNTO DE DISPENSA EN VIAJE',
      ];
      partes.push('excluyendo estados en viaje');
    }

    if (q.includes('sin inconveniente')) {
      filtros.inconvenientes = 'false';
      partes.push('sin inconvenientes');
    } else if (q.includes('con inconveniente') || q.includes('inconveniente') || q.includes('problema')) {
      filtros.inconvenientes = 'true';
      partes.push('con inconvenientes');
    }

    if (q.includes('demora') || q.includes('atrasad') || q.includes('7 dias') || q.includes('7 días')) {
      filtros.orden = 'demora';
      partes.push('ordenados por mayor demora');
    } else if (q.includes('duracion') || q.includes('duración')) {
      filtros.orden = 'duracion';
      partes.push('ordenados por mayor duración');
    }

    if (q.includes('cerrado') || q.includes('finalizado')) {
      filtros.estadoGeneral = 'PROCESO FINALIZADO';
      partes.push('estado general PROCESO FINALIZADO');
    } else if (q.includes('anulado')) {
      filtros.estadoGeneral = 'ANULACIONES/DEVOLUCIONES';
      partes.push('estado general ANULACIONES/DEVOLUCIONES');
    } else if (q.includes('en proceso')) {
      filtros.estadoGeneral = 'EN PROCESO';
      partes.push('estado general EN PROCESO');
    }

    const matchFarmacia = /(farmacia\s+[a-záéíóúñ\s]{3,24})/i.exec(pregunta);
    if (matchFarmacia) {
      filtros.texto = matchFarmacia[1].trim();
      partes.push(`farmacia "${filtros.texto}"`);
    } else if (q.includes('andreani')) {
      filtros.texto = 'ANDREANI';
      partes.push('operador Andreani');
    } else if (q.includes('oca')) {
      filtros.texto = 'OCA';
      partes.push('operador OCA');
    }

    const matchNumero = /(R1209\d{8}|R1213\d{8})/i.exec(pregunta);
    if (matchNumero) {
      filtros.texto = matchNumero[1].toUpperCase();
      partes.push(`remito ${filtros.texto}`);
    }

    return {
      origen: 'SIMULADO',
      interpretacion:
        partes.length > 0
          ? `Filtros aplicados: ${partes.join(', ')}.`
          : 'Resumen general de todos los remitos registrados.',
      filtros,
    };
  }

  async clasificarInconveniente(
    entrada: ClasificarInconvenienteEntrada,
  ): Promise<ClasificacionInconvenienteIa> {
    const texto = `${entrada.detalleInconvenientes ?? ''} ${entrada.obsRed ?? ''} ${entrada.estadoRemito ?? ''}`.toLowerCase();

    if (texto.includes('receta') || texto.includes('troquel') || /\bfirma\b/.test(texto)) {
      return {
        origen: 'SIMULADO',
        categoria: 'RECETA_INCOMPLETA',
        severidad: 'ALTA',
        resumen: 'Problema documental en receta o conformidad.',
        accionSugerida: 'Contactar a la farmacia para solicitar receta corregida o re-conformidad.',
      };
    }
    if (texto.includes('anmat') || texto.includes('serie') || texto.includes('trazabilidad')) {
      return {
        origen: 'SIMULADO',
        categoria: 'TRAZABILIDAD_ANMAT',
        severidad: 'ALTA',
        resumen: 'Inconsistencia o falta de confirmación de serie en ANMAT.',
        accionSugerida: 'Verificar en SNT si la serie figura INFORMADA sin confirmar recepción.',
      };
    }
    if (texto.includes('extrav') || texto.includes('perdid')) {
      return {
        origen: 'SIMULADO',
        categoria: 'EXTRAVIO_DOCUMENTACION',
        severidad: 'ALTA',
        resumen: 'Documentación extraviada durante el circuito.',
        accionSugerida: 'Solicitar copia certificada y generar nuevo retiro logístico.',
      };
    }
    if ((entrada.demoraDias ?? 0) > 7 || texto.includes('demora') || texto.includes('viaje')) {
      return {
        origen: 'SIMULADO',
        categoria: 'DEMORA_LOGISTICA',
        severidad: 'MEDIA',
        resumen: 'Demora superior a 7 días hábiles en retiro o traslado.',
        accionSugerida: 'Revisar tracking OCA/Andreani y reclamar en sucursal destino.',
      };
    }

    return {
      origen: 'SIMULADO',
      categoria: 'OTRO',
      severidad: 'BAJA',
      resumen: 'Observación operativa registrada sin bloqueos críticos.',
      accionSugerida: 'Dar seguimiento habitual hasta la presentación ante la obra social.',
    };
  }
}
