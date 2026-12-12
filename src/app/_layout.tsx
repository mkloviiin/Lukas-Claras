import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Text, useColorScheme, View } from 'react-native';

import { PantallaError } from '@/components/ui';
import { reprogramarCuentas } from '@/lib/cuentas';
import { iniciarDb } from '@/lib/db';
import { useVersionDatos } from '@/lib/eventos';
import { reprogramarSueldo } from '@/lib/recordatorios';
import { useTema } from '@/lib/tema';

// Si la app se abre directo en un formulario (desde el atajo o una notificación),
// dejar las pestañas detrás para que al cerrar se vuelva a ellas.
export const unstable_settings = { anchor: '(tabs)' };

/** Si algo falla al dibujar una pantalla, mostrar el error en vez de cerrar la app. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PantallaError {...props} />;
}

SplashScreen.preventAutoHideAsync();

// Mostrar las notificaciones aunque la app esté abierta.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Al tocar una notificación que trae `url` (p. ej. el recordatorio de sueldo), abrir esa pantalla. */
function useAbrirDesdeNotificacion(listo: boolean) {
  useEffect(() => {
    if (!listo) return;
    const abrir = (n: Notifications.Notification) => {
      const url = n.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    };
    const inicial = Notifications.getLastNotificationResponse();
    if (inicial) abrir(inicial.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => abrir(r.notification));
    return () => sub.remove();
  }, [listo]);
}

/**
 * Recalcula los avisos de vencimiento de las cuentas mensuales cada vez que cambian los datos
 * (por ejemplo, al registrar un pago se cancela el aviso de ese mes). Espera 2 s para agrupar cambios.
 */
function useAvisosDeCuentas(listo: boolean) {
  const version = useVersionDatos();
  useEffect(() => {
    if (!listo) return;
    const t = setTimeout(() => {
      reprogramarCuentas().catch((e) => console.warn('No se pudieron programar los avisos de cuentas', e));
    }, 2000);
    return () => clearTimeout(t);
  }, [listo, version]);
}

export default function RootLayout() {
  const esquema = useColorScheme();
  const c = useTema();
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    iniciarDb()
      .then(() => {
        setListo(true);
        reprogramarSueldo().catch((e) => console.warn('No se pudo programar el recordatorio', e));
      })
      .catch((e) => setError(String(e)))
      .finally(() => SplashScreen.hideAsync());
  }, []);

  useAbrirDesdeNotificacion(listo);
  useAvisosDeCuentas(listo);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: c.fondo }}>
        <Text style={{ color: c.texto, fontSize: 18, fontWeight: '700' }}>No se pudo abrir la base de datos</Text>
        <Text style={{ color: c.secundario, marginTop: 8 }}>{error}</Text>
      </View>
    );
  }
  if (!listo) return null;

  const tema = esquema === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...tema, colors: { ...tema.colors, primary: c.primario, background: c.fondo } }}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerTintColor: c.primario }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="gasto/[id]" options={{ presentation: 'modal', title: 'Gasto' }} />
        <Stack.Screen name="ingreso/[id]" options={{ presentation: 'modal', title: 'Ingreso' }} />
        <Stack.Screen name="cuenta/[id]" options={{ presentation: 'modal', title: 'Cuenta mensual' }} />
        <Stack.Screen name="cuentas" options={{ title: 'Cuentas mensuales' }} />
        <Stack.Screen name="estadisticas" options={{ title: 'Estadísticas' }} />
        <Stack.Screen name="wallet" options={{ headerShown: false }} />
        <Stack.Screen name="categorias" options={{ title: 'Categorías' }} />
        <Stack.Screen name="medios" options={{ title: 'Tarjetas y medios de pago' }} />
        <Stack.Screen name="atajo" options={{ title: 'Atajo de Wallet' }} />
      </Stack>
    </ThemeProvider>
  );
}
