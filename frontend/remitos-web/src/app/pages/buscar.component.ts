import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, mensajeDeError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PASOS, PasoPipe, TonoPipe } from '../core/ui';
import { CAMPOS } from '../core/constantes';
import { EventoAuditoria, Remito } from '../core/models';
import {
  completarRemito,
  normalizarRemito,
  REGEX_REMITO,
  REGEX_REMITO_PROVEEDOR,
} from '../core/remito.utils';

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
    let texto = normalizarRemito(this.numero);
    if (!texto) return;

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
    if (clave === 'remitoProveedor' && this.form[clave]) {
      this.form[clave] = completarRemito(String(this.form[clave]), 'proveedor');
    }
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
    if (
      cambios['remitoProveedor'] &&
      !REGEX_REMITO_PROVEEDOR.test(String(cambios['remitoProveedor']))
    ) {
      this.error.set(
        'El remito del proveedor debe ser R1213 seguido de 8 dígitos (ej. R1213-00000001) o sus últimos dígitos.',
      );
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
