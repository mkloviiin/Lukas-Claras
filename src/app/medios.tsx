/**
 * Tarjetas y medios de pago: agregar, renombrar, ocultar o borrar.
 * Cada uno guarda "alias": cómo aparece la tarjeta en Wallet, para reconocerla en el atajo.
 */
import type { ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { Boton, Campo, estilos, Fila, Icono, Pantalla, PantallaError, Separador, Tarjeta, Texto } from '@/components/ui';
import { eliminarMedio, guardarMedio, listarMedios, type Medio } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { useTema } from '@/lib/tema';

const EMOJIS = ['💳', '🏦', '💵', '📱', '🪙', '🛍️', '✈️', '⛽️', '🟥', '🟩', '🟦', '🟨'];

export default function Medios() {
  const medios = useConsulta(listarMedios);
  const [editando, setEditando] = useState<Partial<Medio> | null>(null);

  return (
    <Pantalla>
      {editando ? (
        <Editor key={editando.id ?? 'nuevo'} inicial={editando} onListo={() => setEditando(null)} />
      ) : (
        <Boton titulo="Agregar tarjeta o medio de pago" tipo="secundario" onPress={() => setEditando({})} />
      )}

      <Tarjeta style={{ paddingVertical: 6 }}>
        {(medios ?? []).map((m, i) => (
          <View key={m.id} style={{ opacity: m.activo ? 1 : 0.45 }}>
            {i > 0 ? <Separador /> : null}
            <Fila
              izquierda={<Icono emoji={m.emoji} />}
              titulo={m.nombre}
              detalle={!m.activo ? 'Oculta' : m.alias ? `En Wallet: ${m.alias}` : null}
              derecha="Editar"
              onPress={() => setEditando(m)}
            />
          </View>
        ))}
      </Tarjeta>

      <Texto tipo="chico" style={{ textAlign: 'center' }}>
        Si pagas con Wallet usando una tarjeta que no está en la lista, se agrega sola con el nombre que trae Wallet. Después
        puedes renombrarla (por ejemplo, de “BCI Mastercard Débito” a “BCI”).
      </Texto>
    </Pantalla>
  );
}

function Editor({ inicial, onListo }: { inicial: Partial<Medio>; onListo: () => void }) {
  const c = useTema();
  const [nombre, setNombre] = useState(inicial.nombre ?? '');
  const [emoji, setEmoji] = useState(inicial.emoji ?? '💳');
  const [alias, setAlias] = useState(inicial.alias ?? '');
  const [activo, setActivo] = useState(inicial.activo == null ? true : !!inicial.activo);

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Ej: BCI, Mach, Tenpo, Ripley.');
    try {
      await guardarMedio({ id: inicial.id, nombre: nombre.trim(), emoji, alias: alias.trim() || null, activo: activo ? 1 : 0 });
      onListo();
    } catch {
      Alert.alert('No se pudo guardar', 'Quizás ya existe una tarjeta con ese nombre.');
    }
  };

  const borrar = () =>
    Alert.alert(
      `¿Borrar “${inicial.nombre}”?`,
      'Tus gastos antiguos conservan el nombre. Si solo no quieres verla en las opciones, mejor ocúltala.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await eliminarMedio(inicial.id!);
            onListo();
          },
        },
      ],
    );

  return (
    <Tarjeta style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icono emoji={emoji} />
        <View style={{ flex: 1 }}>
          <Campo placeholder="Nombre (ej: BCI)" value={nombre} onChangeText={setNombre} maxLength={24} autoFocus={!inicial.id} />
        </View>
      </View>
      <View style={estilos.chips}>
        {EMOJIS.map((e) => (
          <Pressable
            key={e}
            onPress={() => setEmoji(e)}
            style={{ padding: 6, borderRadius: 10, backgroundColor: emoji === e ? c.primarioSuave : 'transparent' }}>
            <Texto style={{ fontSize: 22 }}>{e}</Texto>
          </Pressable>
        ))}
      </View>
      <Campo
        etiqueta="Cómo aparece en Wallet (opcional)"
        placeholder="Ej: bci, mastercard débito"
        value={alias}
        onChangeText={setAlias}
        autoCapitalize="none"
      />
      <Texto tipo="chico">
        Palabras separadas por coma. Si el nombre de la tarjeta en Wallet contiene alguna, el pago se asigna a este medio.
      </Texto>
      {inicial.id ? (
        <View style={estilos.filaEntre}>
          <View style={{ flex: 1 }}>
            <Texto style={{ fontWeight: '600' }}>Mostrar en las opciones</Texto>
            <Texto tipo="chico">Ocúltala si ya no la usas.</Texto>
          </View>
          <Switch value={activo} onValueChange={setActivo} trackColor={{ true: c.primario }} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton titulo="Cancelar" tipo="secundario" onPress={onListo} style={{ flex: 1 }} />
        <Boton titulo="Guardar" onPress={guardar} style={{ flex: 1 }} />
      </View>
      {inicial.id ? <Boton titulo="Borrar" tipo="peligro" onPress={borrar} /> : null}
    </Tarjeta>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PantallaError {...props} />;
}
