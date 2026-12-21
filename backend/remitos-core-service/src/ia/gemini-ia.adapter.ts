import {
  BadGatewayException,
  Injectable,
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
    const prompt = `Traducí la consulta del usuario sobre remitos médicos a filtros JSON.
Campos permitidos en "filtros":
- "estadoGeneral": "EN PROCESO" | "CON INCONVENIENTES" | "CERRADO" | "ANULADO" (opcional)
- "situacion": "SIN_PRESENTAR" | "SIN_DURACION" (opcional)
- "inconvenientes": "true" | "false" (opcional)
- "orden": "reciente" | "demora" | "duracion" (opcional)
- "texto": string (para farmacia, afiliado, remito, serie o SKU; opcional)
Devolvé SOLO JSON: { "interpretacion": string, "filtros": { ... } }.
Pregunta: "${pregunta}"`;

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
