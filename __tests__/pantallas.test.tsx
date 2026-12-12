/// <reference types="jest" />
/**
 * Pruebas de humo: cada pantalla se dibuja sin errores y la navegación principal funciona.
 * En la app instalada, un error al dibujar una pantalla la cierra sin aviso; aquí se ve el error completo.
 */
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

// ---------- Base de datos falsa en memoria (evita SQLite nativo) ----------
jest.mock('@/lib/db', () => {
  const categorias = [
    { id: 5, nombre: 'Hogar', emoji: '🏠', color: '#14B8A6', orden: 5 },
    { id: 7, nombre: 'Suscripciones', emoji: '📱', color: '#6366F1', orden: 7 },
  ];
  const recurrentes: any[] = [];
  return {
    TIPOS_INGRESO: { trabajo: { nombre: 'Trabajo', emoji: '🛠️', color: '#0E9F6E' } },
    listarCategorias: jest.fn(async () => categorias),
    mediosUsados: jest.fn(async () => ['Santander', 'Falabella', 'Efectivo', 'Otra']),
    listarMedios: jest.fn(async () => [{ id: 1, nombre: 'Santander', emoji: '💳', alias: 'santander', orden: 1, activo: 1 }]),
    listarPersonas: jest.fn(async () => []),
    recurrentesDelMes: jest.fn(async () => recurrentes),
    listarRecurrentes: jest.fn(async () => recurrentes),
    obtenerRecurrente: jest.fn(async (id: number) => recurrentes.find((r) => r.id === id) ?? null),
    guardarRecurrente: jest.fn(async (r: any) => {
      recurrentes.push({ ...r, id: recurrentes.length + 1, cat_color: null, pago_id: null, pago_monto: null, pago_fecha: null, ultimo_monto: null });
    }),
    eliminarRecurrente: jest.fn(),
    obtenerGasto: jest.fn(async () => null),
    divisionesDeGasto: jest.fn(async () => []),
    guardarGasto: jest.fn(async () => 1),
    eliminarGasto: jest.fn(),
    crearMedio: jest.fn(async (n: string) => n),
    guardarMedio: jest.fn(),
    eliminarMedio: jest.fn(),
    totalesPorMes: jest.fn(async (desde: string) => [
      { mes: desde, gastos: 120000, ingresos: 300000 },
    ]),
    estadisticas: jest.fn(async (desde: string, hasta: string) => {
      const meses = [];
      for (let m = desde; m <= hasta; ) {
        meses.push({ mes: m, gastos: 150000, ingresos: m === desde ? 400000 : 0 });
        const [a, n] = m.split('-').map(Number);
        m = n === 12 ? `${a + 1}-01` : `${a}-${String(n + 1).padStart(2, '0')}`;
      }
      return {
        porMes: meses,
        porDia: [{ dia: 3, total: 5990 }, { dia: 12, total: 144010 }],
        porCategoria: [{ id: 5, nombre: 'Hogar', emoji: '🏠', total: 100000 }, { id: null, nombre: 'Sin categoría', emoji: '❔', total: 50000 }],
        porComercio: [{ nombre: 'Lider', total: 80000, veces: 3 }],
        porMedio: [{ nombre: 'Santander', total: 150000 }],
        bruto: 160000,
        neto: 150000,
        dividido: 10000,
        ingresos: 400000,
        cantidad: 4,
        enCuentas: 30000,
      };
    }),
  };
});

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

jest.mock('@react-native-community/datetimepicker', () => () => null);

const Layout = () => <Stack />;

describe('Cuentas mensuales', () => {
  it('abre la lista vacía y luego el formulario de nueva cuenta', async () => {
    await renderRouter(
      {
        _layout: Layout,
        cuentas: require('../src/app/cuentas').default,
        'cuenta/[id]': require('../src/app/cuenta/[id]').default,
      },
      { initialUrl: '/cuentas' },
    );
    expect(await screen.findByText('Agrega tus cuentas y suscripciones')).toBeVisible();

    await fireEvent.press(screen.getByText('+ Agregar la primera'));
    expect(await screen.findByText('Elige una o crea la tuya')).toBeVisible();

    // Usar una plantilla y guardar
    await fireEvent.press(screen.getByText('⚡️ Luz'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ej: 15'), '20');
    await fireEvent.press(screen.getByText('Guardar'));
    await waitFor(() => expect(require('@/lib/db').guardarRecurrente).toHaveBeenCalled());
  });
});

describe('Tarjetas y medios de pago', () => {
  it('se dibuja la lista y el editor', async () => {
    await renderRouter({ _layout: Layout, medios: require('../src/app/medios').default }, { initialUrl: '/medios' });
    expect(await screen.findByText('Santander')).toBeVisible();
    await fireEvent.press(screen.getByText('Agregar tarjeta o medio de pago'));
    expect(await screen.findByPlaceholderText('Nombre (ej: BCI)')).toBeVisible();
  });
});

describe('Estadísticas', () => {
  it('muestra el mes y cambia a 3 meses, 6 meses y año', async () => {
    await renderRouter({ _layout: Layout, estadisticas: require('../src/app/estadisticas').default }, { initialUrl: '/estadisticas' });
    expect(await screen.findByText('Gastos por día')).toBeVisible();
    expect(screen.getAllByText('$150.000').length).toBeGreaterThan(0);
    expect(screen.getByText(/25% más que/)).toBeVisible();

    await fireEvent.press(screen.getByText('3 meses'));
    expect(await screen.findByText('Ingresos y gastos por mes')).toBeVisible();
    expect(screen.getByText('Toca un mes para ver el detalle')).toBeVisible();

    await fireEvent.press(screen.getByText('6 meses'));
    await fireEvent.press(screen.getByText('Año'));
    expect(await screen.findByText(String(new Date().getFullYear()))).toBeVisible();
    expect(screen.getByText('Lider')).toBeVisible();

    // Ir al año anterior y volver
    await fireEvent.press(screen.getByLabelText('Período anterior'));
    expect(await screen.findByText(String(new Date().getFullYear() - 1))).toBeVisible();
  });
});
