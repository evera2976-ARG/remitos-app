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

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel,
    )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: controller.signal,
      });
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
}
