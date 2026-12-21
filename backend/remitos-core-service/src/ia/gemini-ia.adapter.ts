import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RemitosConfig } from '../config/remitos-config';
import {
  ClasificacionInconvenienteIa,
  ClasificarInconvenienteEntrada,
  ExtraerRemitoEntrada,
  IaProvider,
  RemitoExtraidoIa,
  RespuestaCopilotoIa,
} from './ia.port';

/**
 * Adaptador real de IA usando Google Gemini API (`IA_MODO=gemini`).
 * Soporta prompts multimodales (imagen/PDF en base64 + texto) y respuesta JSON estricta.
 */
@Injectable()
export class GeminiIaAdapter implements IaProvider {
  private readonly logger = new Logger(GeminiIaAdapter.name);
  private modeloResuelto: string | null = null;

  constructor(private readonly config: RemitosConfig) {}

  async extraerRemito(entrada: ExtraerRemitoEntrada): Promise<RemitoExtraidoIa> {
    const prompt = `Sos un asistente de farmacia que extrae datos de remitos argentinos en JSON estricto.
Devolvé SOLO un JSON con esta estructura exacta:
{
  "remitoProveedor": string | null, // formato R1213XXXXXXXX si aparece
  "fechaRemitoProveedor": string | null, // formato YYYY-MM-DD
  "farmaciaNombre": string | null,
  "afiliadoNombre": string | null,
  "observaciones": string | null,
  "items": [{ "sku": string, "cantidad": number, "serieTrazabilidad": string | null }]
}
Texto adicional: ${entrada.textoCrudo ?? '(ninguno)'}`;

    const partes: Array<Record<string, unknown>> = [{ text: prompt }];
    if (entrada.archivoBase64 && entrada.mimeType) {
      partes.push({
        inlineData: {
          mimeType: entrada.mimeType,
          data: entrada.archivoBase64,
        },
      });
    }

    const json = await this.invocarGeminiJson<Omit<RemitoExtraidoIa, 'origen'>>(partes);
    return { origen: 'GEMINI', ...json };
  }

  async interpretarConsulta(pregunta: string): Promise<RespuestaCopilotoIa> {
    const hoy = new Date().toISOString().slice(0, 10);
    const instruccionSistema = [
      'Sos el asistente operativo del sistema de gestión de remitos (3PL farmacéutico).',
      `Fecha actual: ${hoy}.`,
      '',
      'CAMPOS DE LA BASE:',
      '- numero: remito intercompany (R1209). remitoProveedor: remito del proveedor (R1213).',
      '- duracionHabiles: días hábiles desde el remito hasta la presentación (solo presentado = true).',
      '- demoraDias: días hábiles que lleva abierto un pedido aún NO presentado.',
      '- estadoAnmat: estado en trazabilidad ANMAT (INFORMADA, CONFIRMADA o SIN_SERIES).',
      '- logisticaOperador / logisticaEstado: operador (OCA / ANDREANI) y estado de tracking.',
      '- inconvenientes: true o false.',
      '',
      'DEFINICIÓN OFICIAL DE ESTADOS Y CIRCUITOS:',
      '1. PRESENTADO: remito ya presentado a la obra social (presentado = true).',
      '2. PARA PRESENTAR: ya entregado al paciente y documentación en oficinas lista para presentar.',
      '3. ENTREGADO AL PACIENTE: entregado al paciente, pendiente de coordinar retiro documental con logística.',
      '4. DOCUMENTACION EN VIAJE: documentación retirada de farmacia en viaje hacia droguería.',
      '5. CONFORMADO POR AFILIADO EN VIAJE: remito conformado por el afiliado en viaje hacia droguería.',
      '6. CONFORMADO POR PUNTO DE DISPENSA EN VIAJE: conformidad de farmacia/clínica en viaje (no implica entrega al afiliado).',
      '7. EN FARMACIA: recepcionado por la farmacia, pendiente de entregar al afiliado.',
      '8. PEDIDO NUEVO: salió de droguería hacia farmacia sin certeza interna de recepción.',
      '9. ANULADO / DEVOLUCIÓN: cancelado o a devolver.',
      '',
      'REGLAS DE INTERPRETACIÓN:',
      '- Si preguntan por remitos "dispensados al paciente" o "entregados" que faltan presentar: NO filtres por un único estado; poné soloDispensados=true y soloPendientes=true (incluye PARA PRESENTAR, ENTREGADO AL PACIENTE, DOCUMENTACION EN VIAJE, CONFORMADO POR AFILIADO EN VIAJE y observaciones de entrega al paciente).',
      '- Si además dicen "que no estén en viaje", agregá en estadosExcluidos: ["DOCUMENTACION EN VIAJE", "CONFORMADO POR AFILIADO EN VIAJE", "CONFORMADO POR PUNTO DE DISPENSA EN VIAJE"].',
      '- Respondé en español, claro y directo.',
    ].join('\n');

    const prompt = `${instruccionSistema}

Traducí la pregunta del usuario a JSON estricto con esta estructura:
{
  "interpretacion": string, // explicación breve en español de qué se busca
  "filtros": {
    "estadoGeneral"?: "PEDIDO NUEVO" | "EN PROCESO" | "PROCESO FINALIZADO" | "DOC. CON PROBLEMAS" | "DOC EN SB CON PROBLEMAS" | "ANULACIONES/DEVOLUCIONES" | "DOC CON PROBLEMAS EN FARMACIA O CON OPERADOR LOGISTICO",
    "situacion"?: "SIN_PRESENTAR" | "SIN_DURACION",
    "inconvenientes"?: "true" | "false",
    "orden"?: "reciente" | "demora" | "duracion",
    "texto"?: string,
    "soloPresentados"?: boolean,
    "soloPendientes"?: boolean,
    "soloDispensados"?: boolean,
    "estadosIncluidos"?: string[],
    "estadosExcluidos"?: string[]
  }
}
Pregunta del usuario: "${pregunta}"`;

    const json = await this.invocarGeminiJson<Omit<RespuestaCopilotoIa, 'origen'>>([
      { text: prompt },
    ]);
    return { origen: 'GEMINI', ...json };
  }

  async clasificarInconveniente(
    entrada: ClasificarInconvenienteEntrada,
  ): Promise<ClasificacionInconvenienteIa> {
    const prompt = `Clasificá el inconveniente del remito ${entrada.numeroInterno ?? ''} en JSON estricto:
{
  "categoria": "RECETA_INCOMPLETA" | "TRAZABILIDAD_ANMAT" | "DEMORA_LOGISTICA" | "EXTRAVIO_DOCUMENTACION" | "OTRO",
  "severidad": "ALTA" | "MEDIA" | "BAJA",
  "resumen": string,
  "accionSugerida": string
}
Datos: detalle="${entrada.detalleInconvenientes ?? ''}", obs="${entrada.obsRed ?? ''}", estado="${entrada.estadoRemito ?? ''}", demoraDias=${entrada.demoraDias ?? 0}.`;

    const json = await this.invocarGeminiJson<Omit<ClasificacionInconvenienteIa, 'origen'>>([
      { text: prompt },
    ]);
    return { origen: 'GEMINI', ...json };
  }

  private async invocarGeminiJson<T>(parts: Array<Record<string, unknown>>): Promise<T> {
    const { geminiApiKey, geminiModel, timeoutMs } = this.config.ia;
    if (!geminiApiKey) {
      throw new ServiceUnavailableException(
        'Falta GEMINI_API_KEY para usar IA_MODO=gemini.',
      );
    }

    const modeloInicial = this.modeloResuelto ?? geminiModel;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let res = await this.postGenerateContent(modeloInicial, geminiApiKey, parts, controller.signal);

      // Si el modelo configurado devuelve 404 (ej. modelo retirado), autodetectamos un Flash activo.
      if (res.status === 404) {
        const alternativo = await this.descubrirModeloFlash(geminiApiKey, controller.signal);
        if (alternativo && alternativo !== modeloInicial) {
          this.modeloResuelto = alternativo;
          res = await this.postGenerateContent(alternativo, geminiApiKey, parts, controller.signal);
        }
      }

      if (!res.ok) {
        throw new BadGatewayException(`Gemini API respondió HTTP ${res.status}.`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const texto = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
      return JSON.parse(texto) as T;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      this.logger.warn(`Fallo Gemini API (${modeloInicial}): ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableException(
        `Error al consultar Gemini API: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private postGenerateContent(
    model: string,
    apiKey: string,
    parts: Array<Record<string, unknown>>,
    signal: AbortSignal,
  ) {
    const cleanModel = model.replace(/^models\//, '');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cleanModel,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      signal,
    });
  }

  private async descubrirModeloFlash(apiKey: string, signal: AbortSignal): Promise<string | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidatos = (data.models ?? [])
      .map((m) => ({
        name: m.name?.replace(/^models\//, '') ?? '',
        methods: m.supportedGenerationMethods ?? [],
      }))
      .filter((m) => {
        const n = m.name.toLowerCase();
        return (
          n.includes('flash') &&
          !n.includes('image') &&
          !n.includes('audio') &&
          !n.includes('tts') &&
          !n.includes('thinking') &&
          m.methods.includes('generateContent')
        );
      });
    // Preferimos flash-lite o el flash estándar más reciente para respuestas rápidas en JSON.
    const preferido =
      candidatos.find((m) => m.name.toLowerCase().includes('flash-lite')) ??
      candidatos[candidatos.length - 1] ??
      candidatos[0];
    return preferido?.name ?? null;
  }
}
