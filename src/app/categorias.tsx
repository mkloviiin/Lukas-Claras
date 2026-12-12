import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Boton, Campo, estilos, Fila, Icono, Pantalla, Separador, Tarjeta, Texto } from '@/components/ui';
import { eliminarCategoria, guardarCategoria, listarCategorias, type Categoria } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { PALETA, useTema } from '@/lib/tema';

const EMOJIS = ['🛒', '🍔', '☕️', '🚌', '🚕', '⛽️', '🍻', '🏠', '💡', '💊', '📱', '👕', '🎮', '📚', '🎁', '✈️', '🐶', '💇', '🏋️', '🎬', '🧾', '💳', '🧹', '📦'];

export default function Categorias() {
  const categorias = useConsulta(listarCategorias);
  const [editando, setEditando] = useState<Partial<Categoria> | null>(null);

  return (
    <Pantalla>
      {editando ? (
        <Editor key={editando.id ?? 'nueva'} inicial={editando} onListo={() => setEditando(null)} />
      ) : (
        <Boton titulo="Nueva categoría" tipo="secundario" onPress={() => setEditando({})} />
      )}

      <Tarjeta style={{ paddingVertical: 6 }}>
        {(categorias ?? []).map((cat, i) => (
          <View key={cat.id}>
            {i > 0 ? <Separador /> : null}
            <Fila
              izquierda={<Icono emoji={cat.emoji} color={cat.color} />}
              titulo={cat.nombre}
              derecha="Editar"
              onPress={() => setEditando(cat)}
            />
          </View>
        ))}
      </Tarjeta>
      <Texto tipo="chico" style={{ textAlign: 'center' }}>
        Si borras una categoría, sus gastos quedan “sin categoría”.
      </Texto>
    </Pantalla>
  );
}

function Editor({ inicial, onListo }: { inicial: Partial<Categoria>; onListo: () => void }) {
  const c = useTema();
  const [nombre, setNombre] = useState(inicial.nombre ?? '');
  const [emoji, setEmoji] = useState(inicial.emoji ?? '📦');
  const [color, setColor] = useState(inicial.color ?? PALETA[0]);

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre');
    try {
      await guardarCategoria({ id: inicial.id, nombre: nombre.trim(), emoji, color });
      onListo();
    } catch {
      Alert.alert('No se pudo guardar', 'Quizás ya existe una categoría con ese nombre.');
    }
  };

  const borrar = () =>
    Alert.alert(`¿Borrar “${inicial.nombre}”?`, 'Sus gastos quedarán sin categoría.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarCategoria(inicial.id!);
          onListo();
        },
      },
    ]);

  return (
    <Tarjeta style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icono emoji={emoji} color={color} />
        <View style={{ flex: 1 }}>
          <Campo placeholder="Nombre" value={nombre} onChangeText={setNombre} maxLength={24} autoFocus={!inicial.id} />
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
      <View style={estilos.chips}>
        {PALETA.map((p) => (
          <Pressable
            key={p}
            onPress={() => setColor(p)}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: p,
              borderWidth: 3,
              borderColor: color === p ? c.texto : 'transparent',
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton titulo="Cancelar" tipo="secundario" onPress={onListo} style={{ flex: 1 }} />
        <Boton titulo="Guardar" onPress={guardar} style={{ flex: 1 }} />
      </View>
      {inicial.id ? <Boton titulo="Borrar categoría" tipo="peligro" onPress={borrar} /> : null}
    </Tarjeta>
  );
}
