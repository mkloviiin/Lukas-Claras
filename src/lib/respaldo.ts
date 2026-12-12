/**
 * Exportar / importar datos. Importante porque la app se instala fuera de la App Store:
 * si algún día hay que reinstalarla desde cero, con el respaldo no se pierde nada.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { exportarTodo, gastosParaCsv, importarTodo } from './db';
import { claveMes } from './formato';
import { reprogramarSueldo } from './recordatorios';

async function compartir(nombre: string, contenido: string, mimeType: string, UTI: string) {
  const archivo = new File(Paths.cache, nombre);
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(contenido);
  await Sharing.shareAsync(archivo.uri, { mimeType, UTI, dialogTitle: nombre });
}

export async function exportarRespaldo() {
  const datos = await exportarTodo();
  const hoy = new Date().toISOString().slice(0, 10);
  await compartir(`lucas-claras-respaldo-${hoy}.json`, JSON.stringify(datos, null, 1), 'application/json', 'public.json');
}

/** CSV separado por ";" para que Excel en español lo abra bien. */
export async function exportarCsv() {
  const gastos = await gastosParaCsv();
  const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const filas = [
    ['fecha', 'monto', 'categoria', 'comercio', 'comentario', 'medio', 'te_deben', 'mi_parte', 'origen'],
    ...gastos.map((g) => [
      g.fecha.replace('T', ' '),
      g.monto,
      g.cat_nombre ?? '',
      g.comercio ?? '',
      g.comentario ?? '',
      g.medio ?? '',
      g.dividido,
      g.monto - g.dividido,
      g.origen,
    ]),
  ];
  const csv = '﻿' + filas.map((f) => f.map(celda).join(';')).join('\n');
  await compartir(`lucas-claras-${claveMes()}.csv`, csv, 'text/csv', 'public.comma-separated-values-text');
}

/** Devuelve false si el usuario canceló la selección del archivo. */
export async function importarRespaldo(): Promise<boolean> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return false;
  const texto = await new File(r.assets[0].uri).text();
  await importarTodo(JSON.parse(texto));
  await reprogramarSueldo();
  return true;
}
