import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { CAMPOS } from '../core/constantes';
import {
  ClasificacionInconvenienteIa,
  EstadoAgenteRetiro,
  EventoAuditoria,
  OperadorLogistico,
  Remito,
  ResultadoTrackingLogistico,
  ResultadoTrazabilidadRemito,
} from '../core/models';
import {
  completarRemito,
  esRemitoProveedorValidoOpcional,
  expandirCampoFormulario,
  MSG_REMITO_PROVEEDOR_INVALIDO,
  normalizarRemito,
  REGEX_REMITO,
  REGEX_REMITO_PROVEEDOR,
} from '../core/remito.utils';
import { PASOS, PasoPipe, TonoPipe } from '../core/ui';

@Component({
  selector: 'app-buscar',
  standalone: true,
  imports: [FormsModule, DatePipe, PasoPipe, TonoPipe],
  templateUrl: './buscar.component.html',
  styleUrls: ['./buscar.component.css'],
})
export class BuscarComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  campos = CAMPOS;
  pasos = PASOS;
  numero = '';
  remito = signal<Remito | null>(null);
  form: Record<string, any> = {};
  original: Record<string, any> = {};
  error = signal('');
  ok = signal('');
  opciones = signal<Remito[]>([]);
  historial = signal<EventoAuditoria[]>([]);
  trazabilidad = signal<ResultadoTrazabilidadRemito | null>(null);
  cargandoTrazabilidad = signal(false);
  errorTrazabilidad = signal('');
  operadorLogistica = signal<OperadorLogistico>('OCA');
  tracking = signal<ResultadoTrackingLogistico | null>(null);
  cargandoTracking = signal(false);
  generandoRetiro = signal(false);
  errorLogistica = signal('');
  clasificacionIa = signal<ClasificacionInconvenienteIa | null>(null);
  clasificandoIa = signal(false);
  estadoAgente = signal<EstadoAgenteRetiro | null>(null);
  canalAgente = signal<'WHATSAPP' | 'EMAIL'>('WHATSAPP');
  destinatarioAgente = '';
  procesandoAgente = signal(false);
  errorAgente = signal('');

  buscar() {
    this.error.set('');
    this.ok.set('');
    this.opciones.set([]);
    let texto = normalizarRemito(this.numero);
    if (!texto) return;

    // Permite ingresar los 12 dígitos completos sin anteponer la 'R'.
    if (/^(1209|1213)\d{8}$/.test(texto)) {
      texto = `R${texto}`;
    }

    // Número completo (R1209 o R1213): búsqueda directa.
    if (REGEX_REMITO.test(texto) || REGEX_REMITO_PROVEEDOR.test(texto)) {
      this.api.buscar(texto).subscribe({
        next: (r) => this.cargar(r),
        error: (e) => this.fallo(e),
      });
      return;
    }

    // Últimos dígitos o prefijo corto: 1 coincidencia se abre sola; varias, se elige.
    this.api.sugerir(texto).subscribe({
      next: (lista) => {
        if (lista.length === 0) {
          this.remito.set(null);
          this.error.set(`No hay remitos que coincidan con «${this.numero.trim()}».`);
        } else if (lista.length === 1) {
          this.cargar(lista[0]);
        } else {
          this.remito.set(null);
          this.opciones.set(lista);
        }
      },
      error: (e) => this.fallo(e),
    });
  }

  elegir(r: Remito) {
    this.opciones.set([]);
    this.cargar(r);
  }

  expandirCampo(clave: string) {
    expandirCampoFormulario(this.form, clave);
  }

  /** Consulta en tiempo real el tracking del envío en el operador seleccionado (OCA o Andreani). */
  consultarTrackingLogistica(r: Remito) {
    this.cargandoTracking.set(true);
    this.errorLogistica.set('');
    this.api
      .trackingLogistica(r.numero, r.logisticaOperador ?? this.operadorLogistica())
      .pipe(
        catchError((e) => {
          this.errorLogistica.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.cargandoTracking.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.tracking.set(res);
        this.remito.set({ ...r, logisticaEstado: res.estadoActual, logisticaNumeroEnvio: res.numeroEnvio });
      });
  }

  /** Genera una orden de retiro y etiqueta en OCA o Andreani para el remito actual. */
  generarRetiroLogistica(r: Remito) {
    const operador = this.operadorLogistica();
    this.generandoRetiro.set(true);
    this.errorLogistica.set('');
    this.api
      .crearRetiroLogistica(r.numero, { operador })
      .pipe(
        catchError((e) => {
          this.errorLogistica.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.generandoRetiro.set(false)),
      )
      .subscribe((retiro) => {
        if (!retiro) return;
        const actualizado: Remito = {
          ...r,
          logisticaOperador: retiro.operador,
          logisticaOrdenRetiro: retiro.ordenRetiro,
          logisticaNumeroEnvio: retiro.numeroEnvio,
          logisticaEstado: retiro.estado,
          logisticaEtiquetaUrl: retiro.etiquetaUrl,
        };
        this.remito.set(actualizado);
        this.consultarTrackingLogistica(actualizado);
      });
  }

  /** Clasifica el inconveniente/observación del remito con IA y sugiere acción operativa. */
  clasificarInconveniente(r: Remito) {
    this.clasificandoIa.set(true);
    this.api
      .clasificarInconvenienteIa({
        numero: r.numero,
        detalleInconvenientes: r.detalleInconvenientes ?? undefined,
        obsRed: r.obsRed ?? undefined,
      })
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.clasificandoIa.set(false)),
      )
      .subscribe((res) => {
        if (res) this.clasificacionIa.set(res);
      });
  }

  /** Envía mensaje por WhatsApp o Email a la farmacia para coordinar retiro documental. */
  contactarFarmaciaAgente(r: Remito) {
    this.procesandoAgente.set(true);
    this.errorAgente.set('');
    this.api
      .contactarFarmaciaAgente(r.numero, {
        canal: this.canalAgente(),
        destinatario: this.destinatarioAgente.trim() || undefined,
        operadorLogistico: this.operadorLogistica(),
      })
      .pipe(
        catchError((e) => {
          this.errorAgente.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesandoAgente.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.estadoAgente.update((actual) =>
          actual ? { ...actual, coordinacion: res.coordinacion } : actual,
        );
      });
  }

  /** Confirma la respuesta de la farmacia, genera la orden de retiro y envía la etiqueta. */
  confirmarFarmaciaAgente(r: Remito) {
    this.procesandoAgente.set(true);
    this.errorAgente.set('');
    this.api
      .confirmarAgenteRetiro(r.numero, {
        operadorLogistico: this.operadorLogistica(),
      })
      .pipe(
        catchError((e) => {
          this.errorAgente.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.procesandoAgente.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.estadoAgente.update((actual) =>
          actual ? { ...actual, coordinacion: res.coordinacion } : actual,
        );
        const actualizado: Remito = {
          ...r,
          logisticaOperador: res.retiro.operador,
          logisticaOrdenRetiro: res.retiro.ordenRetiro,
          logisticaNumeroEnvio: res.retiro.numeroEnvio,
          logisticaEstado: res.retiro.estado,
          logisticaEtiquetaUrl: res.retiro.etiquetaUrl,
        };
        this.remito.set(actualizado);
        this.consultarTrackingLogistica(actualizado);
      });
  }

  /** Devuelve el enlace directo wa.me o mailto: para abrir el mensaje en el dispositivo si hace falta. */
  enlaceContactoDirecto(canal: 'WHATSAPP' | 'EMAIL', destinatario: string, mensaje: string): string {
    if (canal === 'WHATSAPP') {
      const tel = destinatario.replace(/\D/g, '');
      return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`;
    }
    return `mailto:${destinatario}?subject=${encodeURIComponent('Coordinación de retiro documental')}&body=${encodeURIComponent(mensaje)}`;
  }

  /** Solo se puede cancelar si el pedido todavía no fue retirado por la logística. */
  esCancelableLogistica(r: Remito): boolean {
    const est = r.logisticaEstado ?? 'SOLICITADO';
    return est === 'SOLICITADO' || est === 'PENDIENTE_RETIRO';
  }

  /** Cancela la orden de retiro si aún no fue retirada por el correo. */
  cancelarRetiroLogistica(r: Remito) {
    this.generandoRetiro.set(true);
    this.errorLogistica.set('');
    this.api
      .cancelarRetiroLogistica(r.numero)
      .pipe(
        catchError((e) => {
          this.errorLogistica.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.generandoRetiro.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        this.tracking.set(null);
        this.remito.set({
          ...r,
          logisticaOperador: null,
          logisticaOrdenRetiro: null,
          logisticaNumeroEnvio: null,
          logisticaEstado: null,
          logisticaEtiquetaUrl: null,
        });
      });
  }

  /** Descarga el PDF autenticado de la etiqueta logística y lo abre en una pestaña nueva. */
  verEtiquetaPdf(r: Remito) {
    this.errorLogistica.set('');
    this.api
      .descargarEtiquetaLogistica(r.numero)
      .pipe(
        catchError((e) => {
          this.errorLogistica.set(mensajeDeError(e));
          return of(null);
        }),
      )
      .subscribe((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
  }

  /** Devuelve el estado ANMAT consolidado para mostrar en la cabecera de la ficha. */
  estadoAnmatFicha(r: Remito): string | null {
    const traz = this.trazabilidad();
    if (traz) {
      if (traz.resumen.confirmadas > 0 && traz.resumen.informadas === 0) return 'CONFIRMADA';
      if (traz.resumen.confirmadas > 0) return 'CONFIRMADA';
      if (traz.resumen.informadas > 0) return 'INFORMADA';
      return traz.resumen.totalSeries === 0 ? 'SIN_SERIES' : 'SIN_MOVIMIENTOS';
    }
    return r.estadoAnmat ?? null;
  }

  /** Consulta en ANMAT (entorno de pruebas o simulado) los movimientos INFORMADA/CONFIRMADA por serie. */
  consultarTrazabilidad(r: Remito) {
    this.cargandoTrazabilidad.set(true);
    this.errorTrazabilidad.set('');
    this.api
      .trazabilidad(r.numero)
      .pipe(
        catchError((e) => {
          this.errorTrazabilidad.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.cargandoTrazabilidad.set(false)),
      )
      .subscribe((res) => {
        if (res) this.trazabilidad.set(res);
      });
  }

  private fallo(e: unknown) {
    this.remito.set(null);
    this.error.set(mensajeDeError(e));
  }

  /** Texto legible de un evento de auditoría. */
  detalle(e: EventoAuditoria): string {
    const d = e.detalle;
    if (!d) return '';
    if (d.cambios?.length) {
      return d.cambios
        .map((c) => `${c.campo}: ${c.anterior || '(vacío)'} → ${c.nuevo || '(vacío)'}`)
        .join(' · ');
    }
    return `Estado inicial: ${d.estado ?? '—'} · ${d.items ?? 0} medicamento(s)`;
  }

  private cargar(r: Remito) {
    this.trazabilidad.set(null);
    this.errorTrazabilidad.set('');
    this.tracking.set(null);
    this.errorLogistica.set('');
    this.clasificacionIa.set(null);
    this.estadoAgente.set(null);
    this.errorAgente.set('');
    this.destinatarioAgente = r.telefono ?? '';
    this.operadorLogistica.set(r.logisticaOperador ?? 'OCA');
    this.api.historial(r.numero).subscribe({
      next: (h) => this.historial.set(h),
      error: () => this.historial.set([]),
    });
    this.api.estadoAgenteRetiro(r.numero).subscribe({
      next: (est) => this.estadoAgente.set(est),
      error: () => this.estadoAgente.set(null),
    });
    this.remito.set(r);
    if (r.items.some((it) => Boolean(it.serieTrazabilidad?.trim()))) {
      this.consultarTrazabilidad(r);
    }
    if (r.logisticaOrdenRetiro) {
      this.consultarTrackingLogistica(r);
    }
    this.original = {};
    this.form = {};
    for (const c of CAMPOS) {
      const crudo = (r as any)[c.clave];
      const v = c.tipo === 'checkbox' ? Boolean(crudo) : (crudo ?? '');
      this.original[c.clave] = v;
      this.form[c.clave] = v;
    }
  }

  guardar(r: Remito) {
    // Solo se envía lo que cambió.
    const cambios: Record<string, unknown> = {};
    for (const c of CAMPOS) {
      let nuevo = this.form[c.clave];
      if (c.clave === 'remitoProveedor' && nuevo) {
        nuevo = completarRemito(String(nuevo), 'proveedor');
        this.form[c.clave] = nuevo;
      }

      if (c.tipo === 'checkbox') {
        const val = Boolean(nuevo);
        if (val !== Boolean(this.original[c.clave])) {
          cambios[c.clave] = val;
        }
        continue;
      }

      const vacio = nuevo === '' || nuevo === null || nuevo === undefined;
      const antes = this.original[c.clave] ?? '';
      if ((vacio ? '' : nuevo) !== antes) {
        // Vaciar un campo se envía como null.
        cambios[c.clave] = vacio ? null : c.tipo === 'number' ? Number(nuevo) : nuevo;
      }
    }
    if (Object.keys(cambios).length === 0) {
      this.ok.set('No hay cambios para guardar.');
      return;
    }
    if (!esRemitoProveedorValidoOpcional(cambios['remitoProveedor'])) {
      this.error.set(MSG_REMITO_PROVEEDOR_INVALIDO);
      return;
    }
    if (r.presentado && !confirm('Este remito ya está PRESENTADO. ¿Confirmás el cambio?')) return;

    this.api.actualizar(r.numero, cambios).subscribe({
      next: (res) => {
        this.cargar(res);
        this.ok.set('Cambios guardados.');
        this.error.set('');
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }
}
