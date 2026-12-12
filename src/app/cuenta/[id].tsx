/**
 * Crear (id = "nueva") o editar una cuenta mensual: suscripción o cuenta básica.
 */
import { router, Stack, useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { Boton, Campo, CampoMonto, Chip, estilos, Pantalla, PantallaError, Seccion, Tarjeta, Texto } from '@/components/ui';
import { MESES_CORTOS, PLANTILLAS } from '@/lib/cuentas';
import {
  eliminarRecurrente,
  guardarRecurrente,
  listarCategorias,
  mediosUsados,
  obtenerRecurrente,
  type Categoria,
  type Recurrente,
} from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { pedirPermiso } from '@/lib/recordatorios';
import { useTema } from '@/lib/tema';

type Datos = { categorias: Categoria[]; medios: string[]; cuenta: Recurrente | null };

const EMOJIS = ['🧾', '⚡️', '💧', '🔥', '🌐', '📱', '🎬', '🎵', '☁️', '🤖', '🏰', '🎮', '🏋️', '🏠', '🚗', '📚', '💳', '🐶'];

export default function PantallaCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const esNueva = id === 'nueva';
  const datos = useConsulta<Datos>(async () => {
    const [categorias, medios] = await Promise.all([listarCategorias(), mediosUsados()]);
    return { categorias, medios, cuenta: esNueva ? null : await obtenerRecurrente(Number(id)) };
  }, id);

  return (
    <>
      <Stack.Screen options={{ title: esNueva ? 'Nueva cuenta' : 'Editar cuenta' }} />
      {!datos ? null : !esNueva && !datos.cuenta ? (
        <Pantalla>
          <Texto tipo="secundario">Esta cuenta ya no existe.</Texto>
        </Pantalla>
      ) : (
        <FormCuenta datos={datos} />
      )}
    </>
  );
}

function cerrar() {
  if (router.canGoBack()) router.back();
  else router.replace('/cuentas');
}

function FormCuenta({ datos }: { datos: Datos }) {
  // React Compiler convertía `r?.mes` en `r.mes` al memorizar, y con una cuenta nueva (r = null)
  // la pantalla fallaba con "Cannot read property 'mes' of null". Se excluye este componente.
  'use no memo';
  const c = useTema();
  const r = datos.cuenta;
  const [nombre, setNombre] = useState(r?.nombre ?? '');
  const [emoji, setEmoji] = useState(r?.emoji ?? '🧾');
  const [categoriaId, setCategoriaId] = useState<number | null>(r?.categoria_id ?? null);
  const [tipo, setTipo] = useState<Recurrente['tipo']>(r?.tipo ?? 'fijo');
  const [monto, setMonto] = useState<number | null>(r?.monto ?? null);
  const [dia, setDia] = useState(r ? String(r.dia) : '');
  const [frecuencia, setFrecuencia] = useState<Recurrente['frecuencia']>(r?.frecuencia ?? 'mensual');
  const [mes, setMes] = useState<number>(r?.mes ?? new Date().getMonth() + 1);
  const [medio, setMedio] = useState<string | null>(r?.medio ?? null);
  const [recordar, setRecordar] = useState(r ? !!r.recordar : true);
  const [activo, setActivo] = useState(r ? !!r.activo : true);

  const usarPlantilla = (p: (typeof PLANTILLAS)[number]) => {
    setNombre(p.nombre);
    setEmoji(p.emoji);
    setTipo(p.tipo);
    const cat = datos.categorias.find((x) => x.nombre.toLowerCase() === p.categoria.toLowerCase());
    if (cat) setCategoriaId(cat.id);
  };

  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta el nombre', 'Ej: Luz, Netflix, Internet.');
    const d = Number(dia);
    if (!Number.isInteger(d) || d < 1 || d > 31) return Alert.alert('Falta el día', '¿Qué día del mes vence o te la cobran? (1 a 31)');
    if (tipo === 'fijo' && !monto) return Alert.alert('Falta el monto', 'Escribe cuánto te cobran cada vez.');
    if (recordar && !(await pedirPermiso())) {
      Alert.alert('Sin permiso de notificaciones', 'Actívalas para Lukas Claras en Ajustes de iOS si quieres los avisos.');
    }
    await guardarRecurrente({
      id: r?.id,
      nombre: nombre.trim(),
      emoji,
      categoria_id: categoriaId,
      tipo,
      monto,
      dia: d,
      frecuencia,
      mes: frecuencia === 'anual' ? mes : null,
      medio,
      recordar: recordar ? 1 : 0,
      activo: activo ? 1 : 0,
    });
    cerrar();
  };

  const borrar = () =>
    Alert.alert(`¿Borrar “${r!.nombre}”?`, 'Los pagos que ya registraste se mantienen como gastos normales. Si solo la cancelaste por un tiempo, mejor desactívala.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarRecurrente(r!.id);
          cerrar();
        },
      },
    ]);

  return (
    <Pantalla>
      {!r ? (
        <Seccion titulo="Elige una o crea la tuya">
          <View style={estilos.chips}>
            {PLANTILLAS.map((p) => (
              <Chip key={p.nombre} texto={`${p.emoji} ${p.nombre}`} activo={nombre === p.nombre} onPress={() => usarPlantilla(p)} />
            ))}
          </View>
        </Seccion>
      ) : null}

      <Campo etiqueta="Nombre" placeholder="Ej: Luz, Netflix, ChatGPT" value={nombre} onChangeText={setNombre} maxLength={30} />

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

      <Seccion titulo="¿El monto cambia?">
        <View style={estilos.chips}>
          <Chip texto="Fijo · siempre igual" activo={tipo === 'fijo'} onPress={() => setTipo('fijo')} />
          <Chip texto="Variable · cambia cada mes" activo={tipo === 'variable'} onPress={() => setTipo('variable')} />
        </View>
        <Texto tipo="chico">
          {tipo === 'fijo'
            ? 'Como Netflix o el plan del celular.'
            : 'Como la luz o el agua: el estimado se actualiza con lo que pagaste la última vez.'}
        </Texto>
      </Seccion>

      <View style={{ gap: 6 }}>
        <Texto tipo="subtitulo">{tipo === 'fijo' ? 'Monto' : 'Monto aproximado (opcional)'}</Texto>
        <CampoMonto valor={monto} onCambio={setMonto} />
      </View>

      <Seccion titulo="¿Cada cuánto?">
        <View style={estilos.chips}>
          <Chip texto="Mensual" activo={frecuencia === 'mensual'} onPress={() => setFrecuencia('mensual')} />
          <Chip texto="Anual" activo={frecuencia === 'anual'} onPress={() => setFrecuencia('anual')} />
        </View>
        {frecuencia === 'anual' ? (
          <View style={estilos.chips}>
            {MESES_CORTOS.map((m, i) => (
              <Chip key={m} texto={m} activo={mes === i + 1} onPress={() => setMes(i + 1)} />
            ))}
          </View>
        ) : null}
      </Seccion>

      <Campo
        etiqueta="Día de vencimiento o cobro"
        placeholder="Ej: 15"
        value={dia}
        onChangeText={setDia}
        keyboardType="number-pad"
        maxLength={2}
      />

      <Seccion titulo="Categoría">
        <View style={estilos.chips}>
          {datos.categorias.map((cat) => (
            <Chip
              key={cat.id}
              texto={`${cat.emoji} ${cat.nombre}`}
              activo={categoriaId === cat.id}
              color={cat.color}
              onPress={() => setCategoriaId(categoriaId === cat.id ? null : cat.id)}
            />
          ))}
        </View>
      </Seccion>

      <Seccion titulo="Se paga con (opcional)">
        <View style={estilos.chips}>
          {(medio && !datos.medios.includes(medio) ? [...datos.medios, medio] : datos.medios).map((m) => (
            <Chip key={m} texto={m} activo={medio === m} onPress={() => setMedio(medio === m ? null : m)} />
          ))}
        </View>
      </Seccion>

      <Tarjeta style={{ gap: 14 }}>
        <View style={estilos.filaEntre}>
          <View style={{ flex: 1 }}>
            <Texto style={{ fontWeight: '600' }}>Avisarme el día que vence</Texto>
            <Texto tipo="chico">Notificación a las 10:00 si aún no la pagas.</Texto>
          </View>
          <Switch value={recordar} onValueChange={setRecordar} trackColor={{ true: c.primario }} />
        </View>
        {r ? (
          <View style={estilos.filaEntre}>
            <View style={{ flex: 1 }}>
              <Texto style={{ fontWeight: '600' }}>Activa</Texto>
              <Texto tipo="chico">Desactívala si la cancelaste o la pausaste.</Texto>
            </View>
            <Switch value={activo} onValueChange={setActivo} trackColor={{ true: c.primario }} />
          </View>
        ) : null}
      </Tarjeta>

      <Boton titulo="Guardar" onPress={guardar} />
      {r ? <Boton titulo="Borrar cuenta" tipo="peligro" onPress={borrar} /> : null}
    </Pantalla>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PantallaError {...props} />;
}
