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

const PASOS: { titulo: string; detalle: string }[] = [
  { titulo: 'Abre la app Atajos', detalle: 'Ve a la pestaña “Automatización” y toca “+” (Nueva automatización).' },
  {
    titulo: 'Elige “Transacción”',
    detalle: 'Selecciona tus tarjetas (Santander, Falabella). Deja todas las categorías. Marca “Ejecutar inmediatamente” y toca Siguiente.',
  },
  { titulo: 'Toca “Nueva automatización en blanco”', detalle: 'Ahora vas a agregar 3 acciones.' },
  {
    titulo: 'Acción 1: “Texto”',
    detalle:
      'Busca la acción Texto. Dentro escribe 3 líneas, insertando en cada una la variable “Entrada del atajo” y eligiendo su propiedad:\n  línea 1 → Importe\n  línea 2 → Comercio\n  línea 3 → Tarjeta o pase',
  },
  { titulo: 'Acción 2: “Codificar URL”', detalle: 'Busca “Codificar URL”. Debe recibir el Texto del paso anterior.' },
  {
    titulo: 'Acción 3: “Abrir URL”',
    detalle: 'Pega la dirección de abajo y, justo al final, inserta la variable “Texto codificado”.',
  },
  { titulo: '¡Listo!', detalle: 'La próxima vez que pagues con el iPhone se abrirá Lukas Claras con el monto y el comercio.' },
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
        Apple Pay. Configúralo una sola vez:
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
