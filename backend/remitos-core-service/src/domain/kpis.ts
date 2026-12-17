export interface TopFarmaciaDuracion {
  farmacia: string;
  promedio: number;
  maximo: number;
  cantidad: number;
}

export interface TopFarmaciaInconvenientes {
  farmacia: string;
  inconvenientes: number;
  total: number;
  porcentaje: number;
}

export interface Kpis {
  /** Cantidad de remitos con duración medible. */
  cantidad: number;
  /** Promedio en días hábiles, con un decimal. */
  promedio: number | null;
  /** Mayor duración en días hábiles. */
  maximo: number | null;
  /** Mínimo de remitos medidos requerido para entrar al ranking de duración. */
  minRemitosTop: number;
  /** Top farmacias con mayor duración promedio (en días hábiles). */
  topFarmacias: TopFarmaciaDuracion[];
  /** Top farmacias con mayor cantidad de remitos con inconvenientes. */
  topInconvenientes: TopFarmaciaInconvenientes[];
}

const normalizarNombre = (s: string | null | undefined) =>
  String(s ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();

/** Top N farmacias por mayor duración promedio del proceso completo. */
export function calcularTopFarmaciasDuracion(
  filas: Array<{ farmacia: string | null; duracionHabiles: number | null }>,
  n = 3,
  minRemitos = 3,
): TopFarmaciaDuracion[] {
  const grupos = new Map<
    string,
    { farmacia: string; suma: number; maximo: number; cantidad: number }
  >();

  for (const r of filas) {
    if (r.duracionHabiles === null || r.duracionHabiles === undefined) continue;
    const clave = normalizarNombre(r.farmacia);
    if (!clave || !r.farmacia) continue;

    let g = grupos.get(clave);
    if (!g) {
      g = { farmacia: r.farmacia, suma: 0, maximo: 0, cantidad: 0 };
      grupos.set(clave, g);
    }
    g.suma += r.duracionHabiles;
    g.cantidad++;
    if (r.duracionHabiles > g.maximo) g.maximo = r.duracionHabiles;
  }

  return Array.from(grupos.values())
    .filter((g) => g.cantidad >= (minRemitos || 1))
    .sort(
      (a, b) =>
        b.suma / b.cantidad - a.suma / a.cantidad ||
        b.cantidad - a.cantidad ||
        a.farmacia.localeCompare(b.farmacia),
    )
    .slice(0, n)
    .map((g) => ({
      farmacia: g.farmacia,
      promedio: Math.round((g.suma / g.cantidad) * 10) / 10,
      maximo: g.maximo,
      cantidad: g.cantidad,
    }));
}

/** Top N farmacias con mayor cantidad de remitos con inconvenientes. */
export function calcularTopFarmaciasInconvenientes(
  filas: Array<{ farmacia: string | null; inconvenientes: boolean }>,
  n = 3,
): TopFarmaciaInconvenientes[] {
  const grupos = new Map<
    string,
    { farmacia: string; total: number; inconvenientes: number }
  >();

  for (const r of filas) {
    const clave = normalizarNombre(r.farmacia);
    if (!clave || !r.farmacia) continue;

    let g = grupos.get(clave);
    if (!g) {
      g = { farmacia: r.farmacia, total: 0, inconvenientes: 0 };
      grupos.set(clave, g);
    }
    g.total++;
    if (r.inconvenientes) g.inconvenientes++;
  }

  return Array.from(grupos.values())
    .filter((g) => g.inconvenientes > 0)
    .sort(
      (a, b) =>
        b.inconvenientes - a.inconvenientes ||
        b.inconvenientes / b.total - a.inconvenientes / a.total ||
        a.farmacia.localeCompare(b.farmacia),
    )
    .slice(0, n)
    .map((g) => ({
      farmacia: g.farmacia,
      inconvenientes: g.inconvenientes,
      total: g.total,
      porcentaje: Math.round((g.inconvenientes / g.total) * 1000) / 10,
    }));
}

/** Calcula indicadores y rankings a partir de los registros ya filtrados. */
export function calcularKpis(
  duraciones: Array<number | null>,
  filas: Array<{
    farmacia: string | null;
    duracionHabiles: number | null;
    inconvenientes: boolean;
  }> = [],
  minRemitosTop = 3,
): Kpis {
  const validas = duraciones.filter((d): d is number => d !== null);
  const cantidad = validas.length;
  const suma = validas.reduce((acc, d) => acc + d, 0);

  return {
    cantidad,
    promedio: cantidad ? Math.round((suma / cantidad) * 10) / 10 : null,
    maximo: cantidad ? Math.max(...validas) : null,
    minRemitosTop,
    topFarmacias: calcularTopFarmaciasDuracion(filas, 3, minRemitosTop),
    topInconvenientes: calcularTopFarmaciasInconvenientes(filas, 3),
  };
}
