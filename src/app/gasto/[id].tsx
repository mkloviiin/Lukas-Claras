/**
 * Formulario de gasto: sirve para crear (id = "nuevo") y para editar.
 * Cuando viene desde el atajo de Wallet el gasto ya está guardado y aquí solo se completa.
 */
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { Boton, Campo, CampoMonto, Chip, estilos, Pantalla, Seccion, Tarjeta, Texto } from '@/components/ui';
import {
  divisionesDeGasto,
  eliminarGasto,
  guardarGasto,
  listarCategorias,
  listarPersonas,
  mediosUsados,
  obtenerGasto,
  type Categoria,
  type Division,
  type GastoDetalle,
} from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { aISO, clp, deISO, miles } from '@/lib/formato';
import { useTema } from '@/lib/tema';

type Datos = {
  categorias: Categoria[];
  medios: string[];
  personas: string[];
  gasto: GastoDetalle | null;
  divisiones: Division[];
};

export default function PantallaGasto() {
  const { id, wallet } = useLocalSearchParams<{ id: string; wallet?: string }>();
  const esNuevo = id === 'nuevo';

  const datos = useConsulta<Datos>(async () => {
    const [categorias, medios, personas] = await Promise.all([listarCategorias(), mediosUsados(), listarPersonas()]);
    if (esNuevo) return { categorias, medios, personas, gasto: null, divisiones: [] };
    const [gasto, divisiones] = await Promise.all([obtenerGasto(Number(id)), divisionesDeGasto(Number(id))]);
    return { categorias, medios, personas, gasto, divisiones };
  }, id);

  const titulo = esNuevo ? 'Nuevo gasto' : wallet ? '💳 Nuevo pago' : 'Editar gasto';
  return (
    <>
      <Stack.Screen options={{ title: titulo }} />
      {!datos ? null : !esNuevo && !datos.gasto ? (
        <Pantalla>
          <Texto tipo="secundario">Este gasto ya no existe.</Texto>
        </Pantalla>
      ) : (
        <FormGasto datos={datos} desdeWallet={!!wallet} />
      )}
    </>
  );
}

function cerrar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function FormGasto({ datos, desdeWallet }: { datos: Datos; desdeWallet: boolean }) {
  const c = useTema();
  const g = datos.gasto;

  const [monto, setMonto] = useState<number | null>(g?.monto ?? null);
  const [categoriaId, setCategoriaId] = useState<number | null>(g?.categoria_id ?? null);
  const [comercio, setComercio] = useState(g?.comercio ?? '');
  const [comentario, setComentario] = useState(g?.comentario ?? '');
  const [medio, setMedio] = useState<string | null>(g?.medio ?? 'Santander');
  const [fecha, setFecha] = useState(g ? deISO(g.fecha) : new Date());
  const [divisiones, setDivisiones] = useState<Division[]>(datos.divisiones);
  const [dividir, setDividir] = useState(datos.divisiones.length > 0);
  const [nuevaPersona, setNuevaPersona] = useState('');
  const [guardando, setGuardando] = useState(false);

  const totalOtros = divisiones.reduce((s, d) => s + (d.monto || 0), 0);
  const miParte = (monto ?? 0) - totalOtros;
  const sugeridas = datos.personas
    .filter((p) => !divisiones.some((d) => d.persona.toLowerCase() === p.toLowerCase()))
    .slice(0, 8);

  const agregarPersona = (nombre: string) => {
    const n = nombre.trim();
    if (!n || divisiones.some((d) => d.persona.toLowerCase() === n.toLowerCase())) return;
    // Por defecto, dividir en partes iguales contándote a ti.
    const nuevas = [...divisiones, { persona: n, monto: 0, pagado: 0, fecha_pago: null }];
    setDivisiones(repartir(nuevas, monto ?? 0));
    setNuevaPersona('');
  };

  const cambiarDivision = (i: number, cambios: Partial<Division>) =>
    setDivisiones(divisiones.map((d, j) => (j === i ? { ...d, ...cambios } : d)));

  const guardar = async () => {
    if (!monto || monto <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto pagaste.');
    if (dividir && totalOtros > monto) {
      return Alert.alert('Revisa la división', 'Lo que te deben suma más que el total del gasto.');
    }
    setGuardando(true);
    try {
      await guardarGasto(
        {
          id: g?.id,
          monto,
          fecha: aISO(fecha),
          comercio: comercio.trim() || null,
          comentario: comentario.trim() || null,
          categoria_id: categoriaId,
          medio,
        },
        dividir ? divisiones : [],
      );
      cerrar();
    } catch (e) {
      setGuardando(false);
      Alert.alert('No se pudo guardar', String(e));
    }
  };

  const borrar = () =>
    Alert.alert('¿Borrar este gasto?', 'También se borra lo que te debían por él.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarGasto(g!.id);
          cerrar();
        },
      },
    ]);

  return (
    <Pantalla>
      {desdeWallet ? (
        <Texto tipo="secundario" style={{ textAlign: 'center' }}>
          Ya quedó guardado. Elige la categoría y, si quieres, anota en qué fue.
        </Texto>
      ) : null}

      <View style={{ gap: 4 }}>
        <CampoMonto valor={monto} onCambio={setMonto} autoFocus={!g} />
        {comercio ? (
          <Texto tipo="secundario" style={{ textAlign: 'center' }}>
            {comercio}
          </Texto>
        ) : null}
      </View>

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

      <Campo
        etiqueta="Comentario"
        placeholder="¿En qué fue? Ej: comida para la fiesta"
        value={comentario}
        onChangeText={setComentario}
        maxLength={80}
        returnKeyType="done"
      />

      <Campo etiqueta="Comercio" placeholder="Ej: Lider" value={comercio} onChangeText={setComercio} maxLength={60} />

      <Seccion titulo="Pagado con">
        <View style={estilos.chips}>
          {datos.medios.map((m) => (
            <Chip key={m} texto={m} activo={medio === m} onPress={() => setMedio(m)} />
          ))}
        </View>
      </Seccion>

      <View style={[estilos.filaEntre, { gap: 12 }]}>
        <Texto tipo="subtitulo">Fecha</Texto>
        <DateTimePicker
          value={fecha}
          mode="datetime"
          display="compact"
          locale="es-CL"
          accentColor={c.primario}
          onValueChange={(_, d) => setFecha(d)}
        />
      </View>

      <Tarjeta style={{ gap: 12 }}>
        <Pressable onPress={() => setDividir(!dividir)} style={estilos.filaEntre}>
          <View style={{ flex: 1 }}>
            <Texto style={{ fontWeight: '600' }}>👥 Dividir cuenta</Texto>
            <Texto tipo="chico">¿Pagaste por otros? Anota cuánto te debe cada uno.</Texto>
          </View>
          <Texto style={{ color: c.primario, fontWeight: '600' }}>{dividir ? 'Quitar' : 'Agregar'}</Texto>
        </Pressable>

        {dividir ? (
          <>
            {divisiones.map((d, i) => (
              <View key={d.persona} style={[estilos.filaEntre, { gap: 8 }]}>
                <Pressable onPress={() => setDivisiones(divisiones.filter((_, j) => j !== i))} hitSlop={8}>
                  <Texto style={{ color: c.peligro, fontSize: 18 }}>⊖</Texto>
                </Pressable>
                <Texto style={{ flex: 1 }} numberOfLines={1}>
                  {d.persona}
                </Texto>
                <Chip
                  texto={d.pagado ? 'Pagó ✓' : 'Debe'}
                  activo={!!d.pagado}
                  color={c.exito}
                  onPress={() => cambiarDivision(i, { pagado: d.pagado ? 0 : 1, fecha_pago: d.pagado ? null : aISO(new Date()) })}
                />
                <View style={[estilos.campo, { borderColor: c.borde, backgroundColor: c.campo, flexDirection: 'row', paddingVertical: 8, minWidth: 100 }]}>
                  <Texto tipo="secundario">$</Texto>
                  <TextInput
                    value={d.monto ? miles(String(d.monto)) : ''}
                    onChangeText={(t) => cambiarDivision(i, { monto: Number(t.replace(/\D/g, '')) || 0 })}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={c.secundario}
                    style={{ color: c.texto, fontSize: 16, flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }}
                  />
                </View>
              </View>
            ))}

            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Campo
                  placeholder="Nombre del amigo"
                  value={nuevaPersona}
                  onChangeText={setNuevaPersona}
                  onSubmitEditing={() => agregarPersona(nuevaPersona)}
                  returnKeyType="done"
                  autoCapitalize="words"
                />
              </View>
              <Chip texto="Agregar" onPress={() => agregarPersona(nuevaPersona)} />
            </View>

            {sugeridas.length > 0 ? (
              <View style={estilos.chips}>
                {sugeridas.map((p) => (
                  <Chip key={p} texto={`+ ${p}`} onPress={() => agregarPersona(p)} />
                ))}
              </View>
            ) : null}

            {divisiones.length > 0 ? (
              <View style={[estilos.filaEntre, { borderTopWidth: 1, borderTopColor: c.borde, paddingTop: 10 }]}>
                <View>
                  <Texto tipo="chico">Te deben {clp(totalOtros)}</Texto>
                  <Texto style={{ fontWeight: '700', color: miParte < 0 ? c.peligro : c.texto }}>Tu parte: {clp(miParte)}</Texto>
                </View>
                <Chip texto="Partes iguales" onPress={() => setDivisiones(repartir(divisiones, monto ?? 0))} />
              </View>
            ) : null}
          </>
        ) : null}
      </Tarjeta>

      <Boton titulo={guardando ? 'Guardando…' : 'Guardar'} onPress={guardar} deshabilitado={guardando} />
      {g ? <Boton titulo="Borrar gasto" tipo="peligro" onPress={borrar} /> : null}
    </Pantalla>
  );
}

/** Reparte el monto en partes iguales entre tú y las personas de la lista. */
function repartir(divisiones: Division[], monto: number): Division[] {
  const parte = Math.round(monto / (divisiones.length + 1));
  return divisiones.map((d) => ({ ...d, monto: parte }));
}
