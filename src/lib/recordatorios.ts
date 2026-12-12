/**
 * Recordatorio de sueldo con notificaciones locales (no necesitan servidor ni cuenta de pago).
 *
 * iOS no tiene un "repetir el día X de cada mes" que maneje bien los meses cortos,
 * así que se programan las próximas 12 fechas una por una. Si te pagan el 31,
 * en febrero se avisa el 28 (o el 29).
 */
import * as Notifications from 'expo-notifications';

import { leerConfig } from './db';

export type ConfigSueldo = { activo: boolean; dia: number; monto: number | null; hora: number; minuto: number };

export async function leerConfigSueldo(): Promise<ConfigSueldo> {
  const [activo, dia, monto, hora] = await Promise.all([
    leerConfig('sueldo_activo'),
    leerConfig('sueldo_dia'),
    leerConfig('sueldo_monto'),
    leerConfig('sueldo_hora'),
  ]);
  const [h, m] = (hora ?? '10:00').split(':').map(Number);
  return {
    activo: activo === '1',
    dia: Number(dia) || 30,
    monto: monto ? Number(monto) : null,
    hora: h || 0,
    minuto: m || 0,
  };
}

/** Próximas `n` fechas de pago a partir de `desde`. */
export function proximasFechasPago(cfg: ConfigSueldo, n: number, desde = new Date()): Date[] {
  const fechas: Date[] = [];
  for (let i = 0; fechas.length < n && i < n + 2; i++) {
    const a = desde.getFullYear();
    const mes = desde.getMonth() + i;
    const ultimoDia = new Date(a, mes + 1, 0).getDate();
    const f = new Date(a, mes, Math.min(cfg.dia, ultimoDia), cfg.hora, cfg.minuto);
    if (f > desde) fechas.push(f);
  }
  return fechas;
}

export async function pedirPermiso(): Promise<boolean> {
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

/** Borra los recordatorios de sueldo programados y, si está activo, programa los próximos 12. */
export async function reprogramarSueldo(): Promise<void> {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    programadas
      .filter((n) => n.content.data?.tipo === 'sueldo')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  const cfg = await leerConfigSueldo();
  if (!cfg.activo) return;
  const permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted) return;

  for (const fecha of proximasFechasPago(cfg, 12)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '💰 ¿Te llegó el sueldo?',
        body: 'Toca aquí para registrarlo en Lukas Claras.',
        data: { tipo: 'sueldo', url: '/ingreso/nuevo?tipo=sueldo' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fecha },
    });
  }
}
