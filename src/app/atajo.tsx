/**
 * Instrucciones para crear la automatización de Atajos que registra cada pago con Wallet.
 * La URL base cambia según dónde corre la app:
 *  - Expo Go (desarrollo):  exp://192.168.x.x:8081/--/wallet
 *  - App instalada:         lukasclaras://wallet
 */
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Boton, Pantalla, Tarjeta, Texto } from '@/components/ui';
import { useTema } from '@/lib/tema';

// Pasos probados en iOS 27. Entre paréntesis, los nombres que usan versiones anteriores (iOS 17/18).
const PASOS: { titulo: string; detalle: string }[] = [
  {
    titulo: 'Crea la automatización',
    detalle: 'Abre Atajos → pestaña “Automatización” → “+” → elige “Transacción” (la del ícono de Wallet).',
  },
  {
    titulo: 'Configura cuándo se ejecuta',
    detalle:
      'En “Cuando se use” deja “Cualquier tarjeta” o elige las tuyas. Categorías y Comercios: “Cualquier…”.\nDeja “Automatización” activado y DESACTIVA “Confirmar antes de ejecutar” (si no, te pregunta cada vez). “Notificar” es opcional.',
  },
  {
    titulo: 'Acción 1: “Texto”',
    detalle:
      'En “Buscar” abajo, agrega la acción Texto. Toca dentro y, sobre el teclado, inserta las burbujas del pago, una por línea (Enter entre cada una):\n  línea 1 → Cantidad  (o “Importe”)\n  línea 2 → Comercio\n  línea 3 → Tarjeta  (o “Tarjeta o pase”)\nSi no ves las burbujas, toca “Seleccionar variable”.',
  },
  {
    titulo: 'Acción 2: “Codificar URL”',
    detalle: 'Agrégala debajo. Debe decir “Codificar Texto”; si no, toca la palabra azul y elige Texto.',
  },
  {
    titulo: 'Acción 3: “Abrir URL”',
    detalle: 'Pega la dirección de abajo y, justo al final y sin espacios, inserta la burbuja “Texto codificado” (o “URL codificada”).',
  },
  {
    titulo: 'Ponle nombre y guarda',
    detalle: 'Arriba, toca el título (dice “Texto ⌄”) → cambia el nombre a “Lukas Claras”.',
  },
  {
    titulo: 'Prueba',
    detalle:
      'Sin pagar: en Safari escribe lukasclaras://wallet?d=5990 y toca Ir; debe abrirse la app con $5.990.\nCon un pago real: paga algo chico con Apple Pay. La primera vez, iOS puede preguntar si Atajos puede abrir la app: toca Permitir.',
  },
];

export default function Atajo() {
  const c = useTema();
  const base = `${Linking.createURL('wallet')}?d=`;
  const [copiado, setCopiado] = useState(false);
  const esExpoGo = base.startsWith('exp');

  const copiar = async () => {
    await Clipboard.setStringAsync(base);
    setCopiado(true);
  };

  const probar = () =>
    router.push({ pathname: '/wallet', params: { d: '$5.990\nLIDER EXPRESS\nSantander Visa' } });

  return (
    <Pantalla>
      <Texto tipo="secundario">
        iOS no deja que una app lea las notificaciones del banco, pero sí permite que la app Atajos reaccione cuando pagas con
        Apple Pay. Configúralo una sola vez (iOS no permite instalar automatizaciones desde un enlace, así que hay que
        armarla a mano):
      </Texto>

      <Tarjeta style={{ gap: 16 }}>
        {PASOS.map((p, i) => (
          <View key={p.titulo} style={{ flexDirection: 'row', gap: 12 }}>
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: c.primarioSuave,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Texto style={{ color: c.primario, fontWeight: '700', fontSize: 14 }}>{i + 1}</Texto>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Texto style={{ fontWeight: '600' }}>{p.titulo}</Texto>
              <Texto tipo="secundario">{p.detalle}</Texto>
            </View>
          </View>
        ))}
      </Tarjeta>

      <Tarjeta style={{ gap: 10 }}>
        <Texto tipo="subtitulo">Dirección para “Abrir URL”</Texto>
        <Texto style={{ fontFamily: 'Menlo', fontSize: 14 }} numberOfLines={2}>
          {base}
        </Texto>
        <Boton titulo={copiado ? 'Copiado ✓' : 'Copiar dirección'} tipo="secundario" onPress={copiar} />
        {esExpoGo ? (
          <Texto tipo="chico" style={{ color: c.aviso }}>
            Estás en Expo Go: esta dirección solo sirve mientras el PC tenga el servidor encendido. Cuando instales la app de
            verdad, cambia la dirección del atajo por lukasclaras://wallet?d=
          </Texto>
        ) : null}
      </Tarjeta>

      <Boton titulo="Simular un pago de prueba" tipo="secundario" onPress={probar} />
      <Texto tipo="chico" style={{ textAlign: 'center' }}>
        Crea un gasto de $5.990 en “LIDER EXPRESS”. Puedes borrarlo después.
      </Texto>
    </Pantalla>
  );
}
