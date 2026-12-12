/// <reference types="jest" />
/**
 * Prueba las consultas reales de src/lib/db.ts contra SQLite de verdad (node:sqlite),
 * corriendo todas las migraciones desde cero.
 */
jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  return {
    openDatabaseSync: () => {
      const d = new DatabaseSync(':memory:');
      const params = (p: unknown[]) => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p);
      return {
        execAsync: async (sql: string) => d.exec(sql),
        getFirstAsync: async (sql: string, ...p: unknown[]) => d.prepare(sql).get(...params(p)) ?? null,
        getAllAsync: async (sql: string, ...p: unknown[]) => d.prepare(sql).all(...params(p)),
        runAsync: async (sql: string, ...p: unknown[]) => {
          const r = d.prepare(sql).run(...params(p));
          return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
        },
        withTransactionAsync: async (fn: () => Promise<void>) => {
          d.exec('BEGIN');
          try {
            await fn();
            d.exec('COMMIT');
          } catch (e) {
            d.exec('ROLLBACK');
            throw e;
          }
        },
      };
    },
  };
});

import { db, estadisticas, iniciarDb, totalesPorMes } from '@/lib/db';

beforeAll(async () => {
  await iniciarDb();
  const gasto = (monto: number, fecha: string, comercio: string | null, categoria: number | null, medio: string | null, recurrente: number | null = null) =>
    db.runAsync(
      `INSERT INTO gastos (monto, fecha, comercio, categoria_id, medio, recurrente_id, creado) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      monto, fecha, comercio, categoria, medio, recurrente, fecha,
    );
  await db.runAsync(`INSERT INTO recurrentes (nombre, dia, creado) VALUES ('Luz', 20, '2026-10-01')`);
  await gasto(30000, '2026-10-05T10:00:00', 'Lider', 1, 'Santander');
  await gasto(12000, '2026-10-05T19:00:00', 'lider ', 1, 'Santander');
  await gasto(25000, '2026-11-20T10:00:00', 'Enel', 5, 'Falabella', 1);
  await gasto(40000, '2026-12-03T21:00:00', 'Bar', 4, null);
  await gasto(9999, '2027-01-02T10:00:00', 'Fuera de rango', 1, 'Santander');
  // El bar se dividió: un amigo debe 15.000
  await db.runAsync(`INSERT INTO personas (nombre) VALUES ('Pedro')`);
  await db.runAsync(`INSERT INTO divisiones (gasto_id, persona_id, monto) VALUES (4, 1, 15000)`);
  await db.runAsync(`INSERT INTO ingresos (monto, fecha, tipo) VALUES (200000, '2026-11-30T10:00:00', 'trabajo')`);
});

it('totales por mes con ceros y neto de divisiones', async () => {
  expect(await totalesPorMes('2026-09', '2026-12')).toEqual([
    { mes: '2026-09', gastos: 0, ingresos: 0 },
    { mes: '2026-10', gastos: 42000, ingresos: 0 },
    { mes: '2026-11', gastos: 25000, ingresos: 200000 },
    { mes: '2026-12', gastos: 25000, ingresos: 0 },
  ]);
});

it('estadísticas del trimestre', async () => {
  const e = await estadisticas('2026-10', '2026-12');
  expect(e).toMatchObject({ bruto: 107000, neto: 92000, dividido: 15000, ingresos: 200000, cantidad: 4, enCuentas: 25000 });
  expect(e.porComercio[0]).toEqual({ nombre: expect.stringMatching(/^lider$/i), total: 42000, veces: 2 });
  expect(e.porMedio).toEqual([
    { nombre: 'Santander', total: 42000 },
    { nombre: 'Falabella', total: 25000 },
    { nombre: 'Sin indicar', total: 25000 },
  ]);
  expect(e.porCategoria.map((c) => c.total)).toEqual([42000, 25000, 25000]);
  expect(e.porDia.find((d) => d.dia === 5)?.total).toBe(42000);
});
