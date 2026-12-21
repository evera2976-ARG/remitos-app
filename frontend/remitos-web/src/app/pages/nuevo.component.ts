import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';
import { ApiService, mensajeDeError } from '../core/api.service';
import { CAMPOS } from '../core/constantes';
import { Afiliado, Farmacia, ItemRemito, Medicamento, ObraSocial } from '../core/models';
import {
  completarRemito,
  esRemitoProveedorValidoOpcional,
  expandirCampoFormulario,
  MSG_REMITO_PROVEEDOR_INVALIDO,
  REGEX_REMITO,
} from '../core/remito.utils';

@Component({
  selector: 'app-nuevo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './nuevo.component.html',
  styleUrls: ['./nuevo.component.css'],
})
export class NuevoComponent implements OnInit {
  private readonly api = inject(ApiService);
  campos = CAMPOS.filter((c) => !c.soloActualizar);
  numero = '';
  farmaciaId: number | null = null;
  afiliadoId: number | null = null;
  datos: Record<string, any> = {};
  items: ItemRemito[] = [{ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' }];
  nuevoAfiliado = '';
  nuevaObra: number | null = null;

  farmacias = signal<Farmacia[]>([]);
  afiliados = signal<Afiliado[]>([]);
  obras = signal<ObraSocial[]>([]);
  medicamentos = signal<Medicamento[]>([]);
  guardando = signal(false);
  extrayendoIa = signal(false);
  textoIa = '';
  notaIa = signal('');
  ok = signal('');
  error = signal('');

  ngOnInit() {
    const falla = (e: unknown) => this.error.set(mensajeDeError(e));
    this.api.farmacias().subscribe({ next: (x) => this.farmacias.set(x), error: falla });
    this.api.afiliados().subscribe({ next: (x) => this.afiliados.set(x), error: falla });
    this.api.obrasSociales().subscribe({ next: (x) => this.obras.set(x), error: falla });
    this.api.medicamentos().subscribe({ next: (x) => this.medicamentos.set(x), error: falla });
  }

  completo() {
    return completarRemito(this.numero, 'intercompany');
  }

  formatoOk() {
    return REGEX_REMITO.test(this.completo());
  }

  expandirCampo(clave: string) {
    expandirCampoFormulario(this.datos, clave);
  }

  agregar() {
    this.items.push({ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' });
  }

  quitar(i: number) {
    this.items.splice(i, 1);
  }

  crearAfiliado() {
    this.api.crearAfiliado(this.nuevoAfiliado, this.nuevaObra!).subscribe({
      next: (a) => {
        this.afiliados.update((l) => [...l, a]);
        this.afiliadoId = a.id;
        this.nuevoAfiliado = '';
        this.nuevaObra = null;
      },
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  /** Lee un archivo (foto o PDF) y pide a la IA extraer los datos del remito proveedor. */
  subirArchivoIa(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;

    const reader = new FileReader();
    reader.onload = () => {
      const resultado = String(reader.result ?? '');
      const base64 = resultado.includes(',') ? resultado.split(',')[1] : resultado;
      this.ejecutarExtraccionIa({
        archivoBase64: base64,
        mimeType: archivo.type || 'application/octet-stream',
        nombreArchivo: archivo.name,
        textoCrudo: this.textoIa || undefined,
      });
    };
    reader.readAsDataURL(archivo);
  }

  extraerDesdeTextoIa() {
    if (!this.textoIa.trim()) return;
    this.ejecutarExtraccionIa({ textoCrudo: this.textoIa.trim() });
  }

  private ejecutarExtraccionIa(body: {
    textoCrudo?: string;
    archivoBase64?: string;
    mimeType?: string;
    nombreArchivo?: string;
  }) {
    this.extrayendoIa.set(true);
    this.notaIa.set('');
    this.error.set('');
    this.api
      .extraerRemitoIa(body)
      .pipe(
        catchError((e) => {
          this.error.set(mensajeDeError(e));
          return of(null);
        }),
        finalize(() => this.extrayendoIa.set(false)),
      )
      .subscribe((res) => {
        if (!res) return;
        if (res.remitoProveedor) this.datos['remitoProveedor'] = res.remitoProveedor;
        if (res.fechaRemitoProveedor) this.datos['fechaRemitoProveedor'] = res.fechaRemitoProveedor;
        if (res.observaciones) this.datos['obsRed'] = res.observaciones;

        if (res.farmaciaNombre) {
          const f = this.farmacias().find((x) =>
            x.nombre.toLowerCase().includes(res.farmaciaNombre!.toLowerCase()),
          );
          if (f) this.farmaciaId = f.id;
        }
        if (res.afiliadoNombre) {
          const a = this.afiliados().find((x) =>
            x.nombre.toLowerCase().includes(res.afiliadoNombre!.toLowerCase()),
          );
          if (a) this.afiliadoId = a.id;
        }
        if (res.items?.length) {
          const mapeados = res.items.map((it) => {
            const med = this.medicamentos().find(
              (m) => m.sku.toLowerCase() === it.sku.toLowerCase(),
            );
            return {
              medicamentoId: med?.id ?? 0,
              cantidad: it.cantidad || 1,
              serieTrazabilidad: it.serieTrazabilidad ?? '',
            };
          });
          this.items = mapeados;
        }
        this.notaIa.set(`Datos completados con IA (${res.origen}). Revisalos antes de guardar.`);
      });
  }

  guardar() {
    if (!esRemitoProveedorValidoOpcional(this.datos['remitoProveedor'])) {
      this.error.set(MSG_REMITO_PROVEEDOR_INVALIDO);
      return;
    }

    this.guardando.set(true);
    this.ok.set('');
    this.error.set('');
    const cuerpo: Record<string, unknown> = { numero: this.completo() };
    for (const c of this.campos) {
      let v = this.datos[c.clave];
      if (c.clave === 'remitoProveedor' && v) {
        v = completarRemito(String(v), 'proveedor');
      }
      if (v !== undefined && v !== '' && v !== null) {
        cuerpo[c.clave] = c.tipo === 'number' ? Number(v) : v;
      }
    }
    if (this.farmaciaId) cuerpo['farmaciaId'] = this.farmaciaId;
    if (this.afiliadoId) cuerpo['afiliadoId'] = this.afiliadoId;
    cuerpo['items'] = this.items
      .filter((i) => i.medicamentoId)
      .map((i) => ({
        medicamentoId: i.medicamentoId,
        cantidad: Number(i.cantidad) || 1,
        ...(i.serieTrazabilidad ? { serieTrazabilidad: i.serieTrazabilidad } : {}),
      }));

    this.api.crear(cuerpo).subscribe({
      next: (r) => {
        this.ok.set(`Remito ${r.numero} guardado. Estado: ${r.estado}`);
        this.numero = '';
        this.datos = {};
        this.items = [{ medicamentoId: 0, cantidad: 1, serieTrazabilidad: '' }];
        this.guardando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}
