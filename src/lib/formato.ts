/**
 * Utilidades de formato: pesos chilenos, fechas y lectura de montos.
 * Las fechas se guardan como texto ISO en hora local: "2026-12-12T18:30:00".
 */

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const dos = (n: number) => String(n).padStart(2, '0');

/** 5990 -> "$5.990" ; -1200 -> "-$1.200" */
export function clp(monto: number): string {
  const signo = monto < 0 ? '-' : '';
  const entero = Math.round(Math.abs(monto)).toString();
  return `${signo}$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** Formatea lo que el usuario va escribiendo: "5990" -> "5.990" */
export function miles(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Convierte el monto que entrega Wallet/Atajos a un entero en pesos.
 * Acepta: "$5.990", "CLP 5.990", "5990", "$5,990.00", "5.990,00".
 * Regla: si el último separador va seguido de 1 o 2 dígitos es decimal; si no, es de miles.
 */
export function leerMonto(texto: string | null | undefined): number | null {
  if (!texto) return null;
  const limpio = String(texto).replace(/[^\d.,]/g, '');
  if (!/\d/.test(limpio)) return null;
  const ultimo = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','));
  let valor: number;
  if (ultimo >= 0 && /^\d{1,2}$/.test(limpio.slice(ultimo + 1))) {
    const entero = limpio.slice(0, ultimo).replace(/[.,]/g, '');
    valor = Number(`${entero || '0'}.${limpio.slice(ultimo + 1)}`);
  } else {
    valor = Number(limpio.replace(/[.,]/g, ''));
  }
  return Number.isFinite(valor) ? Math.round(valor) : null;
}

export function aISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}:${dos(fecha.getSeconds())}`;
}

export function deISO(iso: string): Date {
  const [f, h = '00:00:00'] = iso.split('T');
  const [a, m, d] = f.split('-').map(Number);
  const [hh, mm, ss] = h.split(':').map(Number);
  return new Date(a, m - 1, d, hh || 0, mm || 0, ss || 0);
}

/** "2026-12" */
export function claveMes(fecha: Date = new Date()): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}`;
}

export function moverMes(clave: string, delta: number): string {
  const [a, m] = clave.split('-').map(Number);
  return claveMes(new Date(a, m - 1 + delta, 1));
}

/** "2026-12" -> "Diciembre 2026" */
export function nombreMes(clave: string): string {
  const [a, m] = clave.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
}

/** "12 dic" */
export function fechaCorta(iso: string): string {
  const d = deISO(iso);
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

export function hora(iso: string): string {
  const d = deISO(iso);
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** "Hoy", "Ayer" o "viernes 12 dic" */
export function tituloDia(iso: string): string {
  const d = deISO(iso);
  const hoy = new Date();
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
  const mismoDia = (x: Date, y: Date) =>
    x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  if (mismoDia(d, hoy)) return 'Hoy';
  if (mismoDia(d, ayer)) return 'Ayer';
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

/** Normaliza el nombre de un comercio para recordar su categoría: " Lider  Express " -> "LIDER EXPRESS" */
export function normalizarComercio(comercio: string): string {
  return comercio.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
}

/** Convierte el nombre de la tarjeta de Wallet en un medio de pago corto. */
export function medioDesdeTarjeta(tarjeta: string | null | undefined): string | null {
  if (!tarjeta?.trim()) return null;
  if (/santander/i.test(tarjeta)) return 'Santander';
  if (/falabella|cmr/i.test(tarjeta)) return 'Falabella';
  return tarjeta.trim();
}

/**
 * Lee los parámetros que envía el Atajo de Wallet.
 * Formato principal: ?d=<Importe>\n<Comercio>\n<Tarjeta> (un solo texto codificado).
 * También acepta ?monto=...&comercio=...&tarjeta=...
 */
export function leerPagoWallet(p: { d?: string; monto?: string; comercio?: string; tarjeta?: string }) {
  if (p.d) {
    const [monto, comercio, tarjeta] = p.d.split(/\r?\n|\|/).map((s) => s.trim());
    return { monto: leerMonto(monto), comercio: comercio || null, medio: medioDesdeTarjeta(tarjeta) };
  }
  return { monto: leerMonto(p.monto), comercio: p.comercio?.trim() || null, medio: medioDesdeTarjeta(p.tarjeta) };
}
