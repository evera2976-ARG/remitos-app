import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, mensajeDeError } from '../core/api.service';
import { CAMPOS } from '../core/constantes';
import { Afiliado, Farmacia, ItemRemito, Medicamento, ObraSocial } from '../core/models';
import {
  completarRemito,
  REGEX_REMITO,
  REGEX_REMITO_PROVEEDOR,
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
    if (clave === 'remitoProveedor' && this.datos[clave]) {
      this.datos[clave] = completarRemito(String(this.datos[clave]), 'proveedor');
    }
  }

  proveedorValido(): boolean {
    const v = this.datos['remitoProveedor'];
    if (!v || !String(v).trim()) return true;
    return REGEX_REMITO_PROVEEDOR.test(completarRemito(String(v), 'proveedor'));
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

  guardar() {
    if (!this.proveedorValido()) {
      this.error.set(
        'El remito del proveedor debe ser R1213 seguido de 8 dígitos (ej. R1213-00000001) o sus últimos dígitos.',
      );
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
