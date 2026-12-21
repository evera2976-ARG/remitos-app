import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Afiliado, ConsultaRespuesta, EventoAuditoria, Farmacia, Medicamento, ObraSocial, Remito } from './models';

import { environment } from '../../environments/environment';

export const API_BASE = environment.apiBase;
const BASE = API_BASE;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** Remitos cuyo número termina con `q` (hasta 10). */
  sugerir(q: string): Observable<Remito[]> {
    return this.http.get<Remito[]>(`${BASE}/remitos`, { params: { q } });
  }

  historial(numero: string): Observable<EventoAuditoria[]> {
    return this.http.get<EventoAuditoria[]>(`${BASE}/remitos/${encodeURIComponent(numero)}/historial`);
  }

  trazabilidad(numero: string): Observable<import('./models').ResultadoTrazabilidadRemito> {
    return this.http.get<import('./models').ResultadoTrazabilidadRemito>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/trazabilidad`,
    );
  }

  trackingLogistica(
    numero: string,
    operador?: import('./models').OperadorLogistico,
  ): Observable<import('./models').ResultadoTrackingLogistico> {
    const q = operador ? `?operador=${operador}` : '';
    return this.http.get<import('./models').ResultadoTrackingLogistico>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/logistica/tracking${q}`,
    );
  }

  crearRetiroLogistica(
    numero: string,
    body: { operador: import('./models').OperadorLogistico; bultos?: number; pesoKg?: number },
  ): Observable<import('./models').ResultadoRetiroLogistico> {
    return this.http.post<import('./models').ResultadoRetiroLogistico>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/logistica/retiros`,
      body,
    );
  }

  descargarEtiquetaLogistica(numero: string): Observable<Blob> {
    return this.http.get(`${BASE}/remitos/${encodeURIComponent(numero)}/logistica/etiqueta`, {
      responseType: 'blob',
    });
  }

  cancelarRetiroLogistica(numero: string): Observable<{ cancelado: boolean }> {
    return this.http.delete<{ cancelado: boolean }>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/logistica/retiros`,
    );
  }

  extraerRemitoIa(body: {
    textoCrudo?: string;
    archivoBase64?: string;
    mimeType?: string;
    nombreArchivo?: string;
  }): Observable<import('./models').RemitoExtraidoIa> {
    return this.http.post<import('./models').RemitoExtraidoIa>(
      `${BASE}/ia/extraer-remito`,
      body,
    );
  }

  interpretarConsultaIa(pregunta: string): Observable<import('./models').RespuestaCopilotoIa> {
    return this.http.post<import('./models').RespuestaCopilotoIa>(
      `${BASE}/ia/interpretar-consulta`,
      { pregunta },
    );
  }

  chatIa(pregunta: string): Observable<import('./models').RespuestaChatIa> {
    return this.http.post<import('./models').RespuestaChatIa>(`${BASE}/ia/chat`, { pregunta });
  }

  clasificarInconvenienteIa(body: {
    numero?: string;
    detalleInconvenientes?: string;
    obsRed?: string;
  }): Observable<import('./models').ClasificacionInconvenienteIa> {
    return this.http.post<import('./models').ClasificacionInconvenienteIa>(
      `${BASE}/ia/clasificar-inconveniente`,
      body,
    );
  }

  estadoAgenteRetiro(numero: string): Observable<import('./models').EstadoAgenteRetiro> {
    return this.http.get<import('./models').EstadoAgenteRetiro>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/agente-retiro`,
    );
  }

  contactarFarmaciaAgente(
    numero: string,
    body: {
      canal: 'WHATSAPP' | 'EMAIL';
      destinatario?: string;
      operadorLogistico?: import('./models').OperadorLogistico;
    },
  ): Observable<{ coordinacion: import('./models').CoordinacionRetiro }> {
    return this.http.post<{ coordinacion: import('./models').CoordinacionRetiro }>(
      `${BASE}/remitos/${encodeURIComponent(numero)}/agente-retiro/contactar`,
      body,
    );
  }

  confirmarAgenteRetiro(
    numero: string,
    body: {
      respuestaFarmacia?: string;
      operadorLogistico?: import('./models').OperadorLogistico;
    },
  ): Observable<{
    coordinacion: import('./models').CoordinacionRetiro;
    retiro: import('./models').ResultadoRetiroLogistico;
  }> {
    return this.http.post<{
      coordinacion: import('./models').CoordinacionRetiro;
      retiro: import('./models').ResultadoRetiroLogistico;
    }>(`${BASE}/remitos/${encodeURIComponent(numero)}/agente-retiro/confirmar`, body);
  }

  buscar(numero: string): Observable<Remito> {
    return this.http.get<Remito>(`${BASE}/remitos/${encodeURIComponent(numero)}`);
  }

  crear(datos: Record<string, unknown>): Observable<Remito> {
    return this.http.post<Remito>(`${BASE}/remitos`, datos);
  }

  actualizar(numero: string, datos: Record<string, unknown>): Observable<Remito> {
    return this.http.patch<Remito>(`${BASE}/remitos/${encodeURIComponent(numero)}`, datos);
  }

  farmacias(): Observable<Farmacia[]> {
    return this.http.get<Farmacia[]>(`${BASE}/farmacias`);
  }

  obrasSociales(): Observable<ObraSocial[]> {
    return this.http.get<ObraSocial[]>(`${BASE}/obras-sociales`);
  }

  afiliados(): Observable<Afiliado[]> {
    return this.http.get<Afiliado[]>(`${BASE}/afiliados`);
  }

  crearAfiliado(nombre: string, obraSocialId: number): Observable<Afiliado> {
    return this.http.post<Afiliado>(`${BASE}/afiliados`, { nombre, obraSocialId });
  }

  medicamentos(): Observable<Medicamento[]> {
    return this.http.get<Medicamento[]>(`${BASE}/medicamentos`);
  }

  consultar(filtros: Record<string, string | boolean | undefined>): Observable<ConsultaRespuesta> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filtros)) {
      if (v !== undefined && v !== '') params = params.set(k, String(v));
    }
    return this.http.get<ConsultaRespuesta>(`${BASE}/consultas`, { params });
  }
}

/** Mensaje legible a partir de un error HTTP de la API. */
export function mensajeDeError(e: any): string {
  const m = e?.error?.message;
  if (Array.isArray(m)) return m.join(' · ');
  return m ?? 'No se pudo conectar con la API';
}
