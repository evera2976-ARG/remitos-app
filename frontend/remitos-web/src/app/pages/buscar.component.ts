import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PASOS, PasoPipe, TonoPipe } from '../core/ui';
import { CAMPOS } from '../core/constantes';
import { EventoAuditoria, Remito } from '../core/models';
import { REGEX_REMITO } from '../core/remito.utils';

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

  buscar() {
    this.error.set('');
    this.ok.set('');
    this.opciones.set([]);
    const texto = this.numero.trim().toUpperCase();
    if (!texto) return;

    // Número completo: búsqueda directa.
    if (REGEX_REMITO.test(texto)) {
      this.api.buscar(texto).subscribe({
        next: (r) => this.cargar(r),
        error: (e) => this.fallo(e),
      });
      return;
    }

    // Últimos dígitos: 1 coincidencia se abre sola; varias, se elige.
    this.api.sugerir(texto).subscribe({
      next: (lista) => {
        if (lista.length === 0) {
          this.remito.set(null);
          this.error.set(`No hay remitos que terminen en «${texto}».`);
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
    this.api.historial(r.numero).subscribe({
      next: (h) => this.historial.set(h),
      error: () => this.historial.set([]),
    });
    this.remito.set(r);
    this.original = {};
    this.form = {};
    for (const c of CAMPOS) {
      const v = (r as any)[c.clave] ?? '';
      this.original[c.clave] = v;
      this.form[c.clave] = v;
    }
  }

  guardar(r: Remito) {
    // Solo se envía lo que cambió.
    const cambios: Record<string, unknown> = {};
    for (const c of CAMPOS) {
      const nuevo = this.form[c.clave];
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
