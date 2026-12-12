/**
 * Base de datos local (SQLite). Todo queda en el teléfono: no hay servidor.
 *
 * Tablas:
 *  - categorias          Supermercado, Comida, Locomoción...
 *  - gastos              cada pago (desde Wallet o manual)
 *  - personas            amigos con los que divides cuentas
 *  - divisiones          cuánto te debe una persona por un gasto, y si ya te pagó
 *  - ingresos            trabajos, sueldo, otros
 *  - comercio_categoria  recuerda la categoría que usaste para cada comercio
 *  - recurrentes         cuentas mensuales: suscripciones, luz, agua, internet...
 *  - medios              tarjetas y medios de pago (y cómo se llaman en Wallet)
 *  - config              ajustes clave/valor (sueldo, etc.)
 */
import * as SQLite from 'expo-sqlite';

import { aISO, moverMes, normalizarComercio } from './formato';
import { notificarCambio } from './eventos';

export const db = SQLite.openDatabaseSync('lukasclaras.db');

// ---------- Tipos ----------

export type Categoria = { id: number; nombre: string; emoji: string; color: string; orden: number };

export type Gasto = {
  id: number;
  monto: number;
  fecha: string;
  comercio: string | null;
  comentario: string | null;
  categoria_id: number | null;
  medio: string | null;
  origen: 'wallet' | 'manual';
  creado: string;
  /** Cuenta mensual que este gasto paga (luz, Netflix...), si corresponde. */
  recurrente_id: number | null;
};

/** Gasto con su categoría y lo que otros te deben por él. */
export type GastoDetalle = Gasto & {
  cat_nombre: string | null;
  cat_emoji: string | null;
  cat_color: string | null;
  /** Total asignado a otras personas (pagado o no). */
  dividido: number;
  /** Parte de lo dividido que aún no te pagan. */
  pendiente: number;
};

export type Division = {
  id?: number;
  persona_id?: number;
  persona: string;
  monto: number;
  pagado: number; // 0 | 1
  fecha_pago: string | null;
};

export type Ingreso = {
  id: number;
  monto: number;
  fecha: string;
  descripcion: string | null;
  tipo: 'trabajo' | 'sueldo' | 'otro';
};

export const TIPOS_INGRESO = {
  trabajo: { nombre: 'Trabajo', emoji: '🛠️', color: '#0E9F6E' },
  sueldo: { nombre: 'Sueldo', emoji: '💼', color: '#3B82F6' },
  otro: { nombre: 'Otro', emoji: '💵', color: '#A855F7' },
} as const;

// ---------- Migraciones ----------
// Cada elemento es una versión del esquema. Nunca modifiques una ya publicada: agrega una nueva.

const MIGRACIONES: string[] = [
  `
  CREATE TABLE categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
    emoji TEXT NOT NULL,
    color TEXT NOT NULL,
    orden INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE gastos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    monto INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    comercio TEXT,
    comentario TEXT,
    categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
    medio TEXT,
    origen TEXT NOT NULL DEFAULT 'manual',
    creado TEXT NOT NULL
  );
  CREATE INDEX idx_gastos_fecha ON gastos(fecha);
  CREATE TABLE personas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE COLLATE NOCASE
  );
  CREATE TABLE divisiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gasto_id INTEGER NOT NULL REFERENCES gastos(id) ON DELETE CASCADE,
    persona_id INTEGER NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
    monto INTEGER NOT NULL,
    pagado INTEGER NOT NULL DEFAULT 0,
    fecha_pago TEXT
  );
  CREATE INDEX idx_divisiones_gasto ON divisiones(gasto_id);
  CREATE TABLE ingresos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    monto INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    descripcion TEXT,
    tipo TEXT NOT NULL DEFAULT 'trabajo'
  );
  CREATE TABLE comercio_categoria (
    comercio TEXT PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias(id) ON DELETE CASCADE
  );
  CREATE TABLE config (
    clave TEXT PRIMARY KEY,
    valor TEXT
  );
  INSERT INTO categorias (nombre, emoji, color, orden) VALUES
    ('Supermercado', '🛒', '#22A06B', 1),
    ('Comida', '🍔', '#F5A524', 2),
    ('Locomoción', '🚌', '#3B82F6', 3),
    ('Salidas', '🍻', '#A855F7', 4),
    ('Hogar', '🏠', '#14B8A6', 5),
    ('Salud', '💊', '#EF4444', 6),
    ('Suscripciones', '📱', '#6366F1', 7),
    ('Ropa', '👕', '#EC4899', 8),
    ('Entretención', '🎮', '#F97316', 9),
    ('Educación', '📚', '#0EA5E9', 10),
    ('Regalos', '🎁', '#D946EF', 11),
    ('Otros', '📦', '#64748B', 12);
  `,
  // v2: cuentas mensuales (suscripciones, luz, agua, internet...) y su vínculo con los gastos.
  `
  CREATE TABLE recurrentes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '🧾',
    categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
    tipo TEXT NOT NULL DEFAULT 'fijo',
    monto INTEGER,
    dia INTEGER NOT NULL DEFAULT 1,
    frecuencia TEXT NOT NULL DEFAULT 'mensual',
    mes INTEGER,
    medio TEXT,
    recordar INTEGER NOT NULL DEFAULT 1,
    activo INTEGER NOT NULL DEFAULT 1,
    creado TEXT NOT NULL
  );
  ALTER TABLE gastos ADD COLUMN recurrente_id INTEGER REFERENCES recurrentes(id) ON DELETE SET NULL;
  CREATE INDEX idx_gastos_recurrente ON gastos(recurrente_id);
  `,
  // v3: tarjetas y medios de pago editables. Los gastos siguen guardando el nombre del medio como texto.
  // "alias" son los nombres con que la tarjeta aparece en Wallet, separados por coma.
  `
  CREATE TABLE medios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
    emoji TEXT NOT NULL DEFAULT '💳',
    alias TEXT,
    orden INTEGER NOT NULL DEFAULT 0,
    activo INTEGER NOT NULL DEFAULT 1
  );
  INSERT INTO medios (nombre, emoji, alias, orden) VALUES
    ('Santander', '💳', 'santander', 1),
    ('Falabella', '💳', 'falabella, cmr', 2),
    ('Efectivo', '💵', NULL, 3),
    ('Otra', '💳', NULL, 1000);
  INSERT OR IGNORE INTO medios (nombre, emoji, alias, orden)
    SELECT medio, '💳', medio, 10 FROM gastos WHERE medio IS NOT NULL AND trim(medio) != '' GROUP BY medio;
  `,
];

export async function iniciarDb(): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const actual = fila?.user_version ?? 0;
  for (let v = actual; v < MIGRACIONES.length; v++) {
    const sql = MIGRACIONES[v];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    await db.execAsync(`PRAGMA user_version = ${v + 1}`);
  }
}

// ---------- Categorías ----------

export function listarCategorias() {
  return db.getAllAsync<Categoria>('SELECT * FROM categorias ORDER BY orden, nombre');
}

export async function guardarCategoria(c: { id?: number; nombre: string; emoji: string; color: string }) {
  if (c.id) {
    await db.runAsync('UPDATE categorias SET nombre = ?, emoji = ?, color = ? WHERE id = ?', c.nombre, c.emoji, c.color, c.id);
  } else {
    await db.runAsync(
      'INSERT INTO categorias (nombre, emoji, color, orden) VALUES (?, ?, ?, (SELECT IFNULL(MAX(orden), 0) + 1 FROM categorias))',
      c.nombre, c.emoji, c.color,
    );
  }
  notificarCambio();
}

export async function eliminarCategoria(id: number) {
  await db.runAsync('DELETE FROM categorias WHERE id = ?', id);
  notificarCambio();
}

// ---------- Gastos ----------

const SELECT_GASTO = `
  SELECT g.*, c.nombre AS cat_nombre, c.emoji AS cat_emoji, c.color AS cat_color,
    IFNULL((SELECT SUM(d.monto) FROM divisiones d WHERE d.gasto_id = g.id), 0) AS dividido,
    IFNULL((SELECT SUM(d.monto) FROM divisiones d WHERE d.gasto_id = g.id AND d.pagado = 0), 0) AS pendiente
  FROM gastos g LEFT JOIN categorias c ON c.id = g.categoria_id`;

export function gastosDelMes(mes: string) {
  return db.getAllAsync<GastoDetalle>(`${SELECT_GASTO} WHERE substr(g.fecha, 1, 7) = ? ORDER BY g.fecha DESC, g.id DESC`, mes);
}

export function gastosSinCategoria() {
  return db.getAllAsync<GastoDetalle>(`${SELECT_GASTO} WHERE g.categoria_id IS NULL ORDER BY g.fecha DESC, g.id DESC`);
}

export function obtenerGasto(id: number) {
  return db.getFirstAsync<GastoDetalle>(`${SELECT_GASTO} WHERE g.id = ?`, id);
}

export function divisionesDeGasto(gastoId: number) {
  return db.getAllAsync<Division>(
    `SELECT d.id, d.persona_id, p.nombre AS persona, d.monto, d.pagado, d.fecha_pago
     FROM divisiones d JOIN personas p ON p.id = d.persona_id WHERE d.gasto_id = ? ORDER BY d.id`,
    gastoId,
  );
}

export type GastoEntrada = Omit<Gasto, 'id' | 'creado' | 'origen'> & { id?: number; origen?: Gasto['origen'] };

/** Crea o actualiza un gasto junto con su división de cuenta. Devuelve el id. */
export async function guardarGasto(g: GastoEntrada, divisiones: Division[]): Promise<number> {
  let id = g.id ?? 0;
  await db.withTransactionAsync(async () => {
    if (id) {
      await db.runAsync(
        'UPDATE gastos SET monto = ?, fecha = ?, comercio = ?, comentario = ?, categoria_id = ?, medio = ?, recurrente_id = ? WHERE id = ?',
        g.monto, g.fecha, g.comercio, g.comentario, g.categoria_id, g.medio, g.recurrente_id, id,
      );
    } else {
      const r = await db.runAsync(
        `INSERT INTO gastos (monto, fecha, comercio, comentario, categoria_id, medio, origen, creado, recurrente_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        g.monto, g.fecha, g.comercio, g.comentario, g.categoria_id, g.medio, g.origen ?? 'manual', aISO(new Date()), g.recurrente_id,
      );
      id = r.lastInsertRowId;
    }

    await db.runAsync('DELETE FROM divisiones WHERE gasto_id = ?', id);
    for (const d of divisiones) {
      const nombre = d.persona.trim();
      if (!nombre || d.monto <= 0) continue;
      await db.runAsync('INSERT OR IGNORE INTO personas (nombre) VALUES (?)', nombre);
      const p = await db.getFirstAsync<{ id: number }>('SELECT id FROM personas WHERE nombre = ?', nombre);
      await db.runAsync(
        'INSERT INTO divisiones (gasto_id, persona_id, monto, pagado, fecha_pago) VALUES (?, ?, ?, ?, ?)',
        id, p!.id, d.monto, d.pagado ? 1 : 0, d.pagado ? (d.fecha_pago ?? aISO(new Date())) : null,
      );
    }

    // Recordar la categoría de este comercio para la próxima vez.
    if (g.comercio?.trim() && g.categoria_id) {
      await db.runAsync(
        'INSERT OR REPLACE INTO comercio_categoria (comercio, categoria_id) VALUES (?, ?)',
        normalizarComercio(g.comercio), g.categoria_id,
      );
    }
  });
  notificarCambio();
  return id;
}

export async function eliminarGasto(id: number) {
  await db.runAsync('DELETE FROM gastos WHERE id = ?', id);
  notificarCambio();
}

export async function categoriaSugerida(comercio: string | null): Promise<number | null> {
  if (!comercio?.trim()) return null;
  const r = await db.getFirstAsync<{ categoria_id: number }>(
    'SELECT categoria_id FROM comercio_categoria WHERE comercio = ?',
    normalizarComercio(comercio),
  );
  return r?.categoria_id ?? null;
}

/**
 * Registra un pago que llegó desde el Atajo de Wallet. Se guarda de inmediato (aunque
 * después no lo categorices) y se evita duplicarlo si el Atajo abre la app dos veces.
 */
export async function registrarDesdeWallet(monto: number, comercio: string | null, medio: string | null): Promise<number> {
  const ahora = new Date();
  const hace2min = aISO(new Date(ahora.getTime() - 2 * 60 * 1000));
  const repetido = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM gastos WHERE origen = 'wallet' AND monto = ? AND IFNULL(comercio, '') = ? AND creado >= ?`,
    monto, comercio ?? '', hace2min,
  );
  if (repetido) return repetido.id;

  const categoria = await categoriaSugerida(comercio);
  const r = await db.runAsync(
    `INSERT INTO gastos (monto, fecha, comercio, comentario, categoria_id, medio, origen, creado)
     VALUES (?, ?, ?, NULL, ?, ?, 'wallet', ?)`,
    monto, aISO(ahora), comercio, categoria, medio, aISO(ahora),
  );
  notificarCambio();
  return r.lastInsertRowId;
}

// ---------- Tarjetas y medios de pago ----------

export type Medio = { id: number; nombre: string; emoji: string; alias: string | null; orden: number; activo: number };

/** Los "Otra" y similares van al final (orden >= 1000); las tarjetas nuevas se agregan antes. */
const ORDEN_NUEVO = '(SELECT IFNULL(MAX(orden), 0) + 1 FROM medios WHERE orden < 1000)';

export function listarMedios() {
  return db.getAllAsync<Medio>('SELECT * FROM medios ORDER BY activo DESC, orden, nombre');
}

/** Nombres de los medios activos, para ofrecerlos como opciones en los formularios. */
export async function mediosUsados(): Promise<string[]> {
  const filas = await db.getAllAsync<{ nombre: string }>('SELECT nombre FROM medios WHERE activo = 1 ORDER BY orden, nombre');
  return filas.map((f) => f.nombre);
}

/** Crea un medio de pago rápido (desde el formulario de gasto). Devuelve el nombre guardado. */
export async function crearMedio(nombre: string): Promise<string> {
  const n = nombre.trim();
  await db.runAsync(`INSERT OR IGNORE INTO medios (nombre, emoji, alias, orden) VALUES (?, '💳', NULL, ${ORDEN_NUEVO})`, n);
  await db.runAsync('UPDATE medios SET activo = 1 WHERE nombre = ?', n);
  notificarCambio();
  return n;
}

/** Crea o edita un medio. Si cambia el nombre, se actualizan los gastos y cuentas que lo usaban. */
export async function guardarMedio(m: { id?: number; nombre: string; emoji: string; alias: string | null; activo: number }) {
  await db.withTransactionAsync(async () => {
    if (m.id) {
      const anterior = await db.getFirstAsync<{ nombre: string }>('SELECT nombre FROM medios WHERE id = ?', m.id);
      await db.runAsync('UPDATE medios SET nombre = ?, emoji = ?, alias = ?, activo = ? WHERE id = ?', m.nombre, m.emoji, m.alias, m.activo, m.id);
      if (anterior && anterior.nombre !== m.nombre) {
        await db.runAsync('UPDATE gastos SET medio = ? WHERE medio = ?', m.nombre, anterior.nombre);
        await db.runAsync('UPDATE recurrentes SET medio = ? WHERE medio = ?', m.nombre, anterior.nombre);
      }
    } else {
      await db.runAsync(
        `INSERT INTO medios (nombre, emoji, alias, orden, activo) VALUES (?, ?, ?, ${ORDEN_NUEVO}, ?)`,
        m.nombre, m.emoji, m.alias, m.activo,
      );
    }
  });
  notificarCambio();
}

/** Borra el medio de la lista. Los gastos antiguos conservan el nombre como texto. */
export async function eliminarMedio(id: number) {
  await db.runAsync('DELETE FROM medios WHERE id = ?', id);
  notificarCambio();
}

/**
 * Traduce el nombre de la tarjeta que entrega Wallet ("Santander LATAM Visa", "CMR Mastercard")
 * a uno de tus medios de pago, buscando su nombre o sus alias dentro del texto.
 * Si la tarjeta es nueva, se agrega a la lista con su nombre de Wallet (luego puedes renombrarla).
 */
export async function medioParaTarjeta(tarjeta: string | null | undefined): Promise<string | null> {
  const original = tarjeta?.trim();
  if (!original) return null;
  const texto = normalizarComercio(original);
  const medios = await db.getAllAsync<Medio>('SELECT * FROM medios ORDER BY orden');
  for (const m of medios) {
    const claves = [m.nombre, ...(m.alias ?? '').split(',')].map(normalizarComercio).filter((k) => k.length >= 2);
    if (claves.some((k) => texto.includes(k))) return m.nombre;
  }
  await db.runAsync(`INSERT OR IGNORE INTO medios (nombre, emoji, alias, orden) VALUES (?, '💳', ?, ${ORDEN_NUEVO})`, original, original);
  notificarCambio();
  return original;
}

// ---------- Resumen ----------

export type ResumenMes = {
  bruto: number;
  dividido: number;
  neto: number;
  ingresos: number;
  cantidad: number;
  porCategoria: { id: number | null; nombre: string; emoji: string; color: string; total: number }[];
};

export async function resumenDelMes(mes: string): Promise<ResumenMes> {
  const t = await db.getFirstAsync<{ bruto: number; dividido: number; cantidad: number }>(
    `SELECT IFNULL(SUM(g.monto), 0) AS bruto, COUNT(*) AS cantidad,
       IFNULL(SUM((SELECT IFNULL(SUM(d.monto), 0) FROM divisiones d WHERE d.gasto_id = g.id)), 0) AS dividido
     FROM gastos g WHERE substr(g.fecha, 1, 7) = ?`,
    mes,
  );
  const i = await db.getFirstAsync<{ total: number }>(
    'SELECT IFNULL(SUM(monto), 0) AS total FROM ingresos WHERE substr(fecha, 1, 7) = ?',
    mes,
  );
  const porCategoria = await db.getAllAsync<ResumenMes['porCategoria'][number]>(
    `SELECT c.id, IFNULL(c.nombre, 'Sin categoría') AS nombre, IFNULL(c.emoji, '❔') AS emoji, IFNULL(c.color, '#9CA3AF') AS color,
       SUM(g.monto - IFNULL((SELECT SUM(d.monto) FROM divisiones d WHERE d.gasto_id = g.id), 0)) AS total
     FROM gastos g LEFT JOIN categorias c ON c.id = g.categoria_id
     WHERE substr(g.fecha, 1, 7) = ?
     GROUP BY c.id HAVING total > 0 ORDER BY total DESC`,
    mes,
  );
  const bruto = t?.bruto ?? 0;
  const dividido = t?.dividido ?? 0;
  return { bruto, dividido, neto: bruto - dividido, ingresos: i?.total ?? 0, cantidad: t?.cantidad ?? 0, porCategoria };
}

// ---------- Estadísticas (rango de meses) ----------

/** Gastos del rango con su monto neto (lo que pagaste menos lo que te deben otros). */
const GASTOS_RANGO = `WITH g AS (
  SELECT x.*, x.monto - IFNULL((SELECT SUM(d.monto) FROM divisiones d WHERE d.gasto_id = x.id), 0) AS neto
  FROM gastos x WHERE substr(x.fecha, 1, 7) BETWEEN ? AND ?
)`;

export type MesTotales = { mes: string; gastos: number; ingresos: number };

/** Gastos netos e ingresos de cada mes entre `desde` y `hasta` ("2026-01".."2026-12"), con ceros donde no hay nada. */
export async function totalesPorMes(desde: string, hasta: string): Promise<MesTotales[]> {
  const gastos = await db.getAllAsync<{ mes: string; total: number }>(
    `${GASTOS_RANGO} SELECT substr(fecha, 1, 7) AS mes, SUM(neto) AS total FROM g GROUP BY mes`,
    desde,
    hasta,
  );
  const ingresos = await db.getAllAsync<{ mes: string; total: number }>(
    `SELECT substr(fecha, 1, 7) AS mes, SUM(monto) AS total FROM ingresos
     WHERE substr(fecha, 1, 7) BETWEEN ? AND ? GROUP BY mes`,
    desde,
    hasta,
  );
  const meses: string[] = [];
  for (let m = desde; m <= hasta; m = moverMes(m, 1)) meses.push(m);
  return meses.map((mes) => ({
    mes,
    gastos: gastos.find((x) => x.mes === mes)?.total ?? 0,
    ingresos: ingresos.find((x) => x.mes === mes)?.total ?? 0,
  }));
}

export type Estadisticas = {
  porMes: MesTotales[];
  /** Gasto neto por día del mes (útil cuando el período es un solo mes). */
  porDia: { dia: number; total: number }[];
  porCategoria: { id: number | null; nombre: string; emoji: string; total: number }[];
  porComercio: { nombre: string; total: number; veces: number }[];
  porMedio: { nombre: string; total: number }[];
  bruto: number;
  dividido: number;
  neto: number;
  ingresos: number;
  cantidad: number;
  /** Lo que se fue en cuentas mensuales y suscripciones registradas como tales. */
  enCuentas: number;
};

export async function estadisticas(desde: string, hasta: string): Promise<Estadisticas> {
  const rango = [desde, hasta] as const;
  const porMes = await totalesPorMes(desde, hasta);
  const t = await db.getFirstAsync<{ bruto: number; neto: number; cantidad: number; cuentas: number }>(
    `${GASTOS_RANGO} SELECT IFNULL(SUM(monto), 0) AS bruto, IFNULL(SUM(neto), 0) AS neto, COUNT(*) AS cantidad,
       IFNULL(SUM(CASE WHEN recurrente_id IS NOT NULL THEN neto END), 0) AS cuentas FROM g`,
    ...rango,
  );
  const porDia = await db.getAllAsync<Estadisticas['porDia'][number]>(
    `${GASTOS_RANGO} SELECT CAST(substr(fecha, 9, 2) AS INTEGER) AS dia, SUM(neto) AS total FROM g GROUP BY dia ORDER BY dia`,
    ...rango,
  );
  const porCategoria = await db.getAllAsync<Estadisticas['porCategoria'][number]>(
    `${GASTOS_RANGO} SELECT c.id, IFNULL(c.nombre, 'Sin categoría') AS nombre, IFNULL(c.emoji, '❔') AS emoji, SUM(g.neto) AS total
     FROM g LEFT JOIN categorias c ON c.id = g.categoria_id
     GROUP BY c.id HAVING total > 0 ORDER BY total DESC, nombre`,
    ...rango,
  );
  const porComercio = await db.getAllAsync<Estadisticas['porComercio'][number]>(
    `${GASTOS_RANGO} SELECT MAX(TRIM(comercio)) AS nombre, SUM(neto) AS total, COUNT(*) AS veces
     FROM g WHERE comercio IS NOT NULL AND TRIM(comercio) <> ''
     GROUP BY LOWER(TRIM(comercio)) HAVING total > 0 ORDER BY total DESC, nombre LIMIT 5`,
    ...rango,
  );
  const porMedio = await db.getAllAsync<Estadisticas['porMedio'][number]>(
    `${GASTOS_RANGO} SELECT IFNULL(NULLIF(TRIM(medio), ''), 'Sin indicar') AS nombre, SUM(neto) AS total
     FROM g GROUP BY nombre HAVING total > 0 ORDER BY total DESC, nombre`,
    ...rango,
  );
  const bruto = t?.bruto ?? 0;
  const neto = t?.neto ?? 0;
  return {
    porMes,
    porDia,
    porCategoria,
    porComercio,
    porMedio,
    bruto,
    neto,
    dividido: bruto - neto,
    ingresos: porMes.reduce((s, m) => s + m.ingresos, 0),
    cantidad: t?.cantidad ?? 0,
    enCuentas: t?.cuentas ?? 0,
  };
}

// ---------- Deudas (lo que te deben) ----------

export type DeudaPersona = { id: number; nombre: string; pendiente: number; total: number; items: number };

export function deudasPorPersona() {
  return db.getAllAsync<DeudaPersona>(
    `SELECT p.id, p.nombre,
       IFNULL(SUM(CASE WHEN d.pagado = 0 THEN d.monto END), 0) AS pendiente,
       IFNULL(SUM(d.monto), 0) AS total, COUNT(CASE WHEN d.pagado = 0 THEN 1 END) AS items
     FROM personas p JOIN divisiones d ON d.persona_id = p.id
     GROUP BY p.id ORDER BY pendiente DESC, p.nombre`,
  );
}

export type DeudaItem = {
  id: number;
  monto: number;
  pagado: number;
  fecha_pago: string | null;
  gasto_id: number;
  fecha: string;
  comercio: string | null;
  comentario: string | null;
  cat_emoji: string | null;
};

export function deudasDePersona(personaId: number) {
  return db.getAllAsync<DeudaItem>(
    `SELECT d.id, d.monto, d.pagado, d.fecha_pago, g.id AS gasto_id, g.fecha, g.comercio, g.comentario, c.emoji AS cat_emoji
     FROM divisiones d JOIN gastos g ON g.id = d.gasto_id LEFT JOIN categorias c ON c.id = g.categoria_id
     WHERE d.persona_id = ? ORDER BY d.pagado, g.fecha DESC`,
    personaId,
  );
}

export async function totalPorCobrar(): Promise<number> {
  const r = await db.getFirstAsync<{ total: number }>('SELECT IFNULL(SUM(monto), 0) AS total FROM divisiones WHERE pagado = 0');
  return r?.total ?? 0;
}

export async function marcarPagado(divisionId: number, pagado: boolean) {
  await db.runAsync(
    'UPDATE divisiones SET pagado = ?, fecha_pago = ? WHERE id = ?',
    pagado ? 1 : 0, pagado ? aISO(new Date()) : null, divisionId,
  );
  notificarCambio();
}

export async function marcarTodoPagado(personaId: number) {
  await db.runAsync(
    'UPDATE divisiones SET pagado = 1, fecha_pago = ? WHERE persona_id = ? AND pagado = 0',
    aISO(new Date()), personaId,
  );
  notificarCambio();
}

export async function listarPersonas(): Promise<string[]> {
  const filas = await db.getAllAsync<{ nombre: string }>(
    `SELECT p.nombre FROM personas p LEFT JOIN divisiones d ON d.persona_id = p.id
     GROUP BY p.id ORDER BY COUNT(d.id) DESC, p.nombre`,
  );
  return filas.map((f) => f.nombre);
}

// ---------- Ingresos ----------

export function ingresosDelMes(mes: string) {
  return db.getAllAsync<Ingreso>('SELECT * FROM ingresos WHERE substr(fecha, 1, 7) = ? ORDER BY fecha DESC, id DESC', mes);
}

export function obtenerIngreso(id: number) {
  return db.getFirstAsync<Ingreso>('SELECT * FROM ingresos WHERE id = ?', id);
}

export async function guardarIngreso(i: Omit<Ingreso, 'id'> & { id?: number }) {
  if (i.id) {
    await db.runAsync('UPDATE ingresos SET monto = ?, fecha = ?, descripcion = ?, tipo = ? WHERE id = ?', i.monto, i.fecha, i.descripcion, i.tipo, i.id);
  } else {
    await db.runAsync('INSERT INTO ingresos (monto, fecha, descripcion, tipo) VALUES (?, ?, ?, ?)', i.monto, i.fecha, i.descripcion, i.tipo);
  }
  notificarCambio();
}

export async function eliminarIngreso(id: number) {
  await db.runAsync('DELETE FROM ingresos WHERE id = ?', id);
  notificarCambio();
}

// ---------- Configuración ----------

export async function leerConfig(clave: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ valor: string | null }>('SELECT valor FROM config WHERE clave = ?', clave);
  return r?.valor ?? null;
}

export async function guardarConfig(clave: string, valor: string | null) {
  await db.runAsync('INSERT OR REPLACE INTO config (clave, valor) VALUES (?, ?)', clave, valor);
  notificarCambio();
}

// ---------- Cuentas mensuales (recurrentes) ----------

export type Recurrente = {
  id: number;
  nombre: string;
  emoji: string;
  categoria_id: number | null;
  /** fijo: siempre el mismo monto (Netflix). variable: cambia cada mes (luz). */
  tipo: 'fijo' | 'variable';
  /** Monto estimado. En las variables se usa el último pago si existe. */
  monto: number | null;
  /** Día del mes en que vence o se cobra. */
  dia: number;
  frecuencia: 'mensual' | 'anual';
  /** Mes (1-12) en que se cobra, solo si es anual. */
  mes: number | null;
  medio: string | null;
  recordar: number;
  activo: number;
  creado: string;
};

/** Estado de una cuenta en un mes: si ya se pagó y cuánto. */
export type RecurrenteMes = Recurrente & {
  cat_color: string | null;
  pago_id: number | null;
  pago_monto: number | null;
  pago_fecha: string | null;
  ultimo_monto: number | null;
};

export function listarRecurrentes(soloActivas = false) {
  return db.getAllAsync<Recurrente>(
    `SELECT * FROM recurrentes ${soloActivas ? 'WHERE activo = 1' : ''} ORDER BY activo DESC, dia, nombre`,
  );
}

export function obtenerRecurrente(id: number) {
  return db.getFirstAsync<Recurrente>('SELECT * FROM recurrentes WHERE id = ?', id);
}

/** Todas las cuentas con su estado para el mes "2026-12". */
export function recurrentesDelMes(mes: string) {
  return db.getAllAsync<RecurrenteMes>(
    `SELECT r.*, c.color AS cat_color,
       (SELECT g.id FROM gastos g WHERE g.recurrente_id = r.id AND substr(g.fecha, 1, 7) = ?1 ORDER BY g.fecha DESC LIMIT 1) AS pago_id,
       (SELECT SUM(g.monto) FROM gastos g WHERE g.recurrente_id = r.id AND substr(g.fecha, 1, 7) = ?1) AS pago_monto,
       (SELECT MAX(g.fecha) FROM gastos g WHERE g.recurrente_id = r.id AND substr(g.fecha, 1, 7) = ?1) AS pago_fecha,
       (SELECT g.monto FROM gastos g WHERE g.recurrente_id = r.id ORDER BY g.fecha DESC LIMIT 1) AS ultimo_monto
     FROM recurrentes r LEFT JOIN categorias c ON c.id = r.categoria_id
     ORDER BY r.activo DESC, r.dia, r.nombre`,
    mes,
  );
}

export async function guardarRecurrente(r: Omit<Recurrente, 'id' | 'creado'> & { id?: number }) {
  if (r.id) {
    await db.runAsync(
      `UPDATE recurrentes SET nombre = ?, emoji = ?, categoria_id = ?, tipo = ?, monto = ?, dia = ?, frecuencia = ?, mes = ?,
         medio = ?, recordar = ?, activo = ? WHERE id = ?`,
      r.nombre, r.emoji, r.categoria_id, r.tipo, r.monto, r.dia, r.frecuencia, r.mes, r.medio, r.recordar, r.activo, r.id,
    );
  } else {
    await db.runAsync(
      `INSERT INTO recurrentes (nombre, emoji, categoria_id, tipo, monto, dia, frecuencia, mes, medio, recordar, activo, creado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      r.nombre, r.emoji, r.categoria_id, r.tipo, r.monto, r.dia, r.frecuencia, r.mes, r.medio, r.recordar, r.activo, aISO(new Date()),
    );
  }
  notificarCambio();
}

/** Borra la cuenta. Los gastos que la pagaron se conservan (solo pierden el vínculo). */
export async function eliminarRecurrente(id: number) {
  await db.runAsync('DELETE FROM recurrentes WHERE id = ?', id);
  notificarCambio();
}

// ---------- Respaldo ----------

const TABLAS = [
  'categorias',
  'personas',
  'recurrentes',
  'gastos',
  'divisiones',
  'ingresos',
  'comercio_categoria',
  'medios',
  'config',
] as const;

export async function exportarTodo() {
  const tablas: Record<string, unknown[]> = {};
  for (const t of TABLAS) tablas[t] = await db.getAllAsync(`SELECT * FROM ${t}`);
  return { app: 'lukas-claras', version: MIGRACIONES.length, exportado: aISO(new Date()), tablas };
}

/** Reemplaza TODOS los datos por los del respaldo. */
export async function importarTodo(respaldo: unknown) {
  const r = respaldo as { app?: string; tablas?: Record<string, Record<string, unknown>[]> };
  if (r?.app !== 'lukas-claras' || !r.tablas) throw new Error('El archivo no es un respaldo de Lukas Claras.');
  await db.withTransactionAsync(async () => {
    for (const t of [...TABLAS].reverse()) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of TABLAS) {
      for (const fila of r.tablas![t] ?? []) {
        const columnas = Object.keys(fila).filter((c) => /^[a-z_]+$/.test(c));
        if (!columnas.length) continue;
        await db.runAsync(
          `INSERT INTO ${t} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
          columnas.map((c) => fila[c] as SQLite.SQLiteBindValue),
        );
      }
    }
  });
  notificarCambio();
}

export function gastosParaCsv() {
  return db.getAllAsync<GastoDetalle>(`${SELECT_GASTO} ORDER BY g.fecha`);
}
