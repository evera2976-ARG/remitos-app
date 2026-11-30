export interface Kpis {
  /** Cantidad de remitos con duración medible. */
  cantidad: number;
  /** Promedio en días hábiles, con un decimal. */
  promedio: number | null;
  /** Mayor duración en días hábiles. */
  maximo: number | null;
}

/** Calcula los indicadores ignorando las duraciones no medibles (null). */
export function calcularKpis(duraciones: Array<number | null>): Kpis {
  const validas = duraciones.filter((d): d is number => d !== null);
  if (validas.length === 0) return { cantidad: 0, promedio: null, maximo: null };

  const suma = validas.reduce((acc, d) => acc + d, 0);
  return {
    cantidad: validas.length,
    promedio: Math.round((suma / validas.length) * 10) / 10,
    maximo: Math.max(...validas),
  };
}
