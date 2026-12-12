/**
 * Punto de entrada del Atajo de Wallet.
 *
 * El atajo abre:  lukasclaras://wallet?d=<texto codificado>
 * donde el texto tiene 3 líneas: Importe, Comercio y Tarjeta.
 * También acepta ?monto=...&comercio=...&tarjeta=... por separado.
 *
 * El gasto se guarda de inmediato (para no perderlo aunque cierres la app)
 * y luego se abre el formulario para elegir la categoría.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Boton, Texto } from '@/components/ui';
import { medioParaTarjeta, registrarDesdeWallet } from '@/lib/db';
import { leerPagoWallet } from '@/lib/formato';
import { useTema } from '@/lib/tema';

type Params = { d?: string; monto?: string; comercio?: string; tarjeta?: string };

export default function Wallet() {
  const c = useTema();
  const params = useLocalSearchParams<Params>();
  const procesado = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (procesado.current) return;
    procesado.current = true;
    const { monto, comercio, tarjeta } = leerPagoWallet(params);
    if (!monto) {
      // Sin monto legible: abrir el formulario vacío con lo que se pudo leer.
      router.replace({ pathname: '/gasto/[id]', params: { id: 'nuevo' } });
      return;
    }
    medioParaTarjeta(tarjeta)
      .then((medio) => registrarDesdeWallet(monto, comercio, medio))
      .then((id) => router.replace({ pathname: '/gasto/[id]', params: { id: String(id), wallet: '1' } }))
      .catch((e) => setError(String(e)));
  }, [params]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: c.fondo }}>
      {error ? (
        <>
          <Texto tipo="grande">No se pudo registrar el pago</Texto>
          <Texto tipo="secundario">{error}</Texto>
          <Boton titulo="Ir al inicio" onPress={() => router.replace('/')} />
        </>
      ) : (
        <>
          <ActivityIndicator color={c.primario} />
          <Texto tipo="secundario">Registrando pago…</Texto>
        </>
      )}
    </View>
  );
}
