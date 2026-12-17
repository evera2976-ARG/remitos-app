import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, mensajeDeError } from '../core/api.service';
import { TonoPipe } from '../core/ui';
import { ESTADOS, ESTADOS_GENERALES } from '../core/constantes';
import { ConsultaRespuesta, ObraSocial, Remito } from '../core/models';

const FILTROS_INICIALES = {
  estado: '',
  estadoGeneral: '',
  situacion: '',
  inconvenientes: '',
  obraSocialId: '',
  medidoDesde: '',
  farmacia: '',
  remito: '',
  remitoProveedor: '',
  numeroSerie: '',
  orden: 'reciente',
  texto: '',
};

@Component({
  selector: 'app-consultas',
  standalone: true,
  imports: [FormsModule, TonoPipe],
  templateUrl: './consultas.component.html',
  styleUrls: ['./consultas.component.css'],
})
export class ConsultasComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  estados = ESTADOS;
  generales = ESTADOS_GENERALES;
  obrasSociales = signal<ObraSocial[]>([]);
  f = { ...FILTROS_INICIALES };
  res = signal<ConsultaRespuesta | null>(null);
  error = signal('');

  ngOnInit() {
    this.api.obrasSociales().subscribe({
      next: (lista) => this.obrasSociales.set(lista),
      error: () => {},
    });

    const qp = this.route.snapshot.queryParamMap;
    const estado = qp.get('estado');
    const estadoGeneral = qp.get('estadoGeneral');
    if (estado) this.f.estado = estado;
    if (estadoGeneral) this.f.estadoGeneral = estadoGeneral;

    this.consultar();
  }

  consultar() {
    this.error.set('');
    this.api.consultar({ ...this.f }).subscribe({
      next: (r) => this.res.set(r),
      error: (e) => this.error.set(mensajeDeError(e)),
    });
  }

  limpiar() {
    this.f = { ...FILTROS_INICIALES };
    this.consultar();
  }

  seriesDe(r: Remito): string {
    return r.items
      .map((it) => it.serieTrazabilidad)
      .filter((s): s is string => Boolean(s))
      .join(', ');
  }

  descargarCsv() {
    const data = this.res();
    if (!data || !data.items.length) return;

    const esc = (v: unknown) => {
      let t = String(v === null || v === undefined ? '' : v);
      if (/^[=+\-@]/.test(t)) t = "'" + t;
      return '"' + t.replace(/"/g, '""') + '"';
    };

    const encabezados = [
      'Remito intercompany',
      'Remito proveedor',
      'Farmacia / Institución',
      'Localidad',
      'Provincia',
      'Obra social',
      'Paciente',
      'Teléfono',
      'N° de serie',
      'Fecha remito',
      'Fecha remito proveedor',
      'Estado general',
      'Estado',
      'Presentado',
      'Demora (hábiles)',
      'Duración total (hábiles)',
      'Medido desde',
      'Observaciones',
      'Inconvenientes',
    ];

    const filas = data.items.map((r) => [
      r.numero,
      r.remitoProveedor ?? '',
      r.farmacia?.nombre ?? '',
      r.localidad,
      r.provincia,
      r.afiliado?.obraSocial ?? '',
      r.afiliado?.nombre ?? '',
      r.telefono ?? '',
      this.seriesDe(r),
      r.fechaRemito ?? '',
      r.fechaRemitoProveedor ?? '',
      r.estadoGeneral ?? '',
      r.estado ?? '',
      r.presentado
        ? `SI${r.fechaPresentacion ? ` (${r.fechaPresentacion})` : ''}`
        : 'NO',
      r.demoraDias ?? '',
      r.duracionHabiles ?? '',
      r.medidoDesde || '',
      r.obsRed ?? '',
      r.inconvenientes ? 'SI' : 'NO',
    ]);

    const csv = [encabezados.map(esc).join(';')]
      .concat(filas.map((fila) => fila.map(esc).join(';')))
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `remitos_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
