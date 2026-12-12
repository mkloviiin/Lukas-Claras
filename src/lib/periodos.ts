/**
 * Períodos para las estadísticas: mes, trimestre, semestre y año, alineados al calendario
 * (Ene–Mar, Abr–Jun…; Ene–Jun, Jul–Dic). Funciones puras, sin base de datos.
 */
import { claveMes, MESES, moverMes, nombreMes } from '@/lib/formato';

export type TipoPeriodo = 'mes' | 'trimestre' | 'semestre' | 'anio';

export const TIPOS_PERIODO: { tipo: TipoPeriodo; etiqueta: string; meses: number }[] = [
  { tipo: 'mes', etiqueta: 'Mes', meses: 1 },
  { tipo: 'trimestre', etiqueta: '3 meses', meses: 3 },
  { tipo: 'semestre', etiqueta: '6 meses', meses: 6 },
  { tipo: 'anio', etiqueta: 'Año', meses: 12 },
];

export type Periodo = {
  tipo: TipoPeriodo;
  /** Primer mes, "2026-10". */
  desde: string;
  /** Último mes, "2026-12". */
  hasta: string;
  /** Todos los meses del período, en orden. */
  meses: string[];
  /** "Diciembre 2026", "Oct – Dic 2026", "2026". */
  titulo: string;
};

const corto = (mes: number) => MESES[mes - 1].slice(0, 3);

export function largoPeriodo(tipo: TipoPeriodo): number {
  return TIPOS_PERIODO.find((t) => t.tipo === tipo)!.meses;
}

/** El período de tipo `tipo` que contiene al mes `mesRef` ("2026-12"). */
export function periodo(tipo: TipoPeriodo, mesRef: string = claveMes()): Periodo {
  const n = largoPeriodo(tipo);
  const [anio, mes] = mesRef.split('-').map(Number);
  const inicio = Math.floor((mes - 1) / n) * n + 1;
  const desde = `${anio}-${String(inicio).padStart(2, '0')}`;
  const meses = Array.from({ length: n }, (_, i) => moverMes(desde, i));
  const fin = inicio + n - 1;
  const titulo =
    tipo === 'mes' ? nombreMes(desde) : tipo === 'anio' ? String(anio) : `${corto(inicio)} – ${corto(fin)} ${anio}`;
  return { tipo, desde, hasta: meses[n - 1], meses, titulo };
}

/** El período anterior (delta = -1) o siguiente (delta = 1) del mismo tipo. */
export function moverPeriodo(p: Periodo, delta: number): Periodo {
  return periodo(p.tipo, moverMes(p.desde, delta * largoPeriodo(p.tipo)));
}

/**
 * Cambia el tipo de período sin perderse: se queda con el mes actual si cae dentro,
 * o con el último mes del período que estabas viendo.
 */
export function cambiarTipo(p: Periodo, tipo: TipoPeriodo, hoy: string = claveMes()): Periodo {
  const ref = p.desde <= hoy && hoy <= p.hasta ? hoy : p.hasta;
  return periodo(tipo, ref);
}

/** Meses del período que ya empezaron (para promedios: no contar meses futuros). */
export function mesesTranscurridos(p: Periodo, hoy: string = claveMes()): number {
  return Math.max(1, p.meses.filter((m) => m <= hoy).length);
}

/** Días del mes "2026-02" -> 28. */
export function diasDelMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 0).getDate();
}

/** "$1,2 M", "$350 mil", "$990": montos cortos para ejes y etiquetas chicas. */
export function clpCorto(monto: number): string {
  const signo = monto < 0 ? '-' : '';
  const n = Math.abs(monto);
  const fmt = (x: number) => (Math.round(x * 10) / 10).toString().replace('.', ',');
  if (n >= 1_000_000) return `${signo}$${fmt(n / 1_000_000)} M`;
  if (n >= 1_000) return `${signo}$${Math.round(n / 1_000)} mil`;
  return `${signo}$${Math.round(n)}`;
}

/** Tope "redondo" para un eje: 1, 2, 2,5 o 5 por potencia de 10 (87.000 -> 100.000). */
export function topeRedondo(maximo: number): number {
  if (maximo <= 0) return 1;
  const pot = 10 ** Math.floor(Math.log10(maximo));
  for (const paso of [1, 2, 2.5, 5, 10]) {
    if (paso * pot >= maximo) return paso * pot;
  }
  return 10 * pot;
}

/** Variación porcentual entre dos montos, o null si no hay base para comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}
