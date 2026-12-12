/**
 * Lógica de las cuentas mensuales (suscripciones y cuentas básicas):
 * si corresponde pagarlas en un mes, cuánto se estima, si están vencidas
 * y los recordatorios del día de vencimiento.
 */
import * as Notifications from 'expo-notifications';

import { listarRecurrentes, recurrentesDelMes, type Recurrente, type RecurrenteMes } from './db';
import { claveMes, clp } from './formato';

export const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** Plantillas para crear cuentas comunes con un toque. `categoria` es el nombre de la categoría. */
export const PLANTILLAS: { nombre: string; emoji: string; tipo: Recurrente['tipo']; categoria: string }[] = [
  { nombre: 'Luz', emoji: '⚡️', tipo: 'variable', categoria: 'Hogar' },
  { nombre: 'Agua', emoji: '💧', tipo: 'variable', categoria: 'Hogar' },
  { nombre: 'Gas', emoji: '🔥', tipo: 'variable', categoria: 'Hogar' },
  { nombre: 'Internet', emoji: '🌐', tipo: 'fijo', categoria: 'Hogar' },
  { nombre: 'Plan celular', emoji: '📱', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'Netflix', emoji: '🎬', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'Spotify', emoji: '🎵', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'iCloud', emoji: '☁️', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'IA', emoji: '🤖', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'Disney+', emoji: '🏰', tipo: 'fijo', categoria: 'Suscripciones' },
  { nombre: 'Gimnasio', emoji: '🏋️', tipo: 'fijo', categoria: 'Salud' },
];

/** ¿Esta cuenta se paga en el mes "2026-12"? */
export function correspondeAlMes(r: Pick<Recurrente, 'activo' | 'frecuencia' | 'mes'>, mes: string): boolean {
  if (!r.activo) return false;
  if (r.frecuencia === 'mensual') return true;
  return r.mes === Number(mes.slice(5, 7));
}

/** Monto esperado: en las variables se usa el último pago real si existe. */
export function montoEstimado(r: Pick<RecurrenteMes, 'tipo' | 'monto' | 'ultimo_monto'>): number {
  if (r.tipo === 'variable') return r.ultimo_monto ?? r.monto ?? 0;
  return r.monto ?? r.ultimo_monto ?? 0;
}

/** Día de vencimiento real en ese mes (si vence el 31 y el mes tiene 30, es el 30). */
export function diaReal(dia: number, mes: string): number {
  const [a, m] = mes.split('-').map(Number);
  return Math.min(dia, new Date(a, m, 0).getDate());
}

export type Estado = { texto: string; tono: 'pagado' | 'vencido' | 'pronto' | 'normal' };

export function estadoCuenta(r: RecurrenteMes, mes: string, hoy = new Date()): Estado {
  if (r.pago_id) return { texto: 'Pagado', tono: 'pagado' };
  const dia = diaReal(r.dia, mes);
  const actual = claveMes(hoy);
  if (mes < actual) return { texto: `Venció el ${dia}`, tono: 'vencido' };
  if (mes > actual) return { texto: `Vence el ${dia}`, tono: 'normal' };
  const faltan = dia - hoy.getDate();
  if (faltan < 0) return { texto: `Venció el ${dia}`, tono: 'vencido' };
  if (faltan === 0) return { texto: 'Vence hoy', tono: 'pronto' };
  if (faltan <= 3) return { texto: `Vence en ${faltan} ${faltan === 1 ? 'día' : 'días'}`, tono: 'pronto' };
  return { texto: `Vence el ${dia}`, tono: 'normal' };
}

/** Costo mensual aproximado de todas tus cuentas activas (las anuales se dividen en 12). */
export function costoMensual(cuentas: RecurrenteMes[]): number {
  return cuentas
    .filter((r) => r.activo)
    .reduce((s, r) => s + (r.frecuencia === 'anual' ? montoEstimado(r) / 12 : montoEstimado(r)), 0);
}

export type ResumenCuentas = {
  delMes: RecurrenteMes[];
  pagadas: number;
  total: number;
  pagado: number;
  falta: number;
  proxima: RecurrenteMes | null;
};

export async function resumenCuentas(mes: string): Promise<ResumenCuentas> {
  const delMes = (await recurrentesDelMes(mes)).filter((r) => correspondeAlMes(r, mes));
  const pendientes = delMes.filter((r) => !r.pago_id);
  const pagado = delMes.reduce((s, r) => s + (r.pago_monto ?? 0), 0);
  const falta = pendientes.reduce((s, r) => s + montoEstimado(r), 0);
  return {
    delMes,
    pagadas: delMes.length - pendientes.length,
    total: pagado + falta,
    pagado,
    falta,
    proxima: pendientes.sort((a, b) => a.dia - b.dia)[0] ?? null,
  };
}

// ---------- Recordatorios ----------

const MAX_AVISOS = 40; // iOS permite 64 notificaciones programadas en total; el resto queda para el sueldo.

/**
 * Programa un aviso a las 10:00 del día de vencimiento de cada cuenta pendiente,
 * para este mes y los 2 siguientes. Se vuelve a calcular cada vez que cambian los datos,
 * así que al registrar el pago el aviso de ese mes desaparece.
 */
export async function reprogramarCuentas(): Promise<void> {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    programadas
      .filter((n) => n.content.data?.tipo === 'cuenta')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  const permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted) return;

  const ahora = new Date();
  const avisos: { fecha: Date; r: RecurrenteMes }[] = [];
  const conAviso = (await listarRecurrentes(true)).filter((r) => r.recordar);
  if (!conAviso.length) return;

  for (let i = 0; i < 3; i++) {
    const mes = claveMes(new Date(ahora.getFullYear(), ahora.getMonth() + i, 1));
    for (const r of await recurrentesDelMes(mes)) {
      if (!r.recordar || r.pago_id || !correspondeAlMes(r, mes)) continue;
      const [a, m] = mes.split('-').map(Number);
      const fecha = new Date(a, m - 1, diaReal(r.dia, mes), 10, 0);
      if (fecha > ahora) avisos.push({ fecha, r });
    }
  }

  avisos.sort((x, y) => x.fecha.getTime() - y.fecha.getTime());
  for (const { fecha, r } of avisos.slice(0, MAX_AVISOS)) {
    const monto = montoEstimado(r);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${r.emoji} Hoy vence: ${r.nombre}`,
        body: monto ? `${r.tipo === 'variable' ? 'Aprox. ' : ''}${clp(monto)}. Toca para registrar el pago.` : 'Toca para registrar el pago.',
        data: { tipo: 'cuenta', url: `/gasto/nuevo?recurrente=${r.id}` },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fecha },
    });
  }
}
