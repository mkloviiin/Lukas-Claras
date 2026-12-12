import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { estilos, Pantalla, Separador, Tarjeta, Texto, Vacio } from '@/components/ui';
import { deudasDePersona, deudasPorPersona, marcarPagado, marcarTodoPagado, type DeudaPersona } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { clp, fechaCorta } from '@/lib/formato';
import { useTema } from '@/lib/tema';

function Persona({ p }: { p: DeudaPersona }) {
  const c = useTema();
  const [abierto, setAbierto] = useState(false);
  const items = useConsulta(() => (abierto ? deudasDePersona(p.id) : Promise.resolve([])), `${p.id}-${abierto}`);

  const todoPagado = () =>
    Alert.alert(`¿${p.nombre} te pagó todo?`, `Se marcarán como pagados ${clp(p.pendiente)}.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sí, me pagó', onPress: () => marcarTodoPagado(p.id) },
    ]);

  return (
    <Tarjeta style={{ gap: 0 }}>
      <Pressable onPress={() => setAbierto(!abierto)} style={[estilos.filaEntre, { paddingVertical: 4 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View style={[estilos.icono, { backgroundColor: c.primarioSuave }]}>
            <Texto style={{ color: c.primario, fontWeight: '700' }}>{p.nombre.slice(0, 1).toUpperCase()}</Texto>
          </View>
          <View style={{ flex: 1 }}>
            <Texto style={{ fontWeight: '600' }}>{p.nombre}</Texto>
            <Texto tipo="chico">
              {p.pendiente > 0 ? `${p.items} ${p.items === 1 ? 'cuenta' : 'cuentas'}` : 'Al día ✓'}
            </Texto>
          </View>
        </View>
        <Texto style={{ fontWeight: '700', color: p.pendiente > 0 ? c.texto : c.exito, fontVariant: ['tabular-nums'] }}>
          {clp(p.pendiente)} {abierto ? '▾' : '▸'}
        </Texto>
      </Pressable>

      {abierto ? (
        <View style={{ marginTop: 8 }}>
          {(items ?? []).map((it, i) => (
            <View key={it.id}>
              {i > 0 ? <Separador /> : null}
              <View style={[estilos.fila, { opacity: it.pagado ? 0.5 : 1 }]}>
                <Pressable onPress={() => marcarPagado(it.id, !it.pagado)} hitSlop={10}>
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      borderWidth: 2,
                      borderColor: it.pagado ? c.exito : c.borde,
                      backgroundColor: it.pagado ? c.exito : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginHorizontal: 7,
                    }}>
                    {it.pagado ? <Texto style={{ color: '#FFF', fontSize: 14, fontWeight: '800' }}>✓</Texto> : null}
                  </View>
                </Pressable>
                <Pressable
                  style={{ flex: 1 }}
                  onPress={() => router.push({ pathname: '/gasto/[id]', params: { id: String(it.gasto_id) } })}>
                  <Texto numberOfLines={1}>
                    {it.cat_emoji ?? ''} {it.comentario || it.comercio || 'Gasto'}
                  </Texto>
                  <Texto tipo="chico">
                    {fechaCorta(it.fecha)}
                    {it.pagado && it.fecha_pago ? ` · pagó el ${fechaCorta(it.fecha_pago)}` : ''}
                  </Texto>
                </Pressable>
                <Texto
                  style={{
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                    textDecorationLine: it.pagado ? 'line-through' : 'none',
                  }}>
                  {clp(it.monto)}
                </Texto>
              </View>
            </View>
          ))}
          {p.pendiente > 0 ? (
            <Pressable onPress={todoPagado} style={{ paddingTop: 10, alignItems: 'center' }}>
              <Texto style={{ color: c.primario, fontWeight: '600' }}>Me pagó todo</Texto>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Tarjeta>
  );
}

export default function Deudas() {
  const c = useTema();
  const personas = useConsulta(deudasPorPersona);
  const total = (personas ?? []).reduce((s, p) => s + p.pendiente, 0);
  const conDeuda = (personas ?? []).filter((p) => p.pendiente > 0);
  const alDia = (personas ?? []).filter((p) => p.pendiente === 0);

  return (
    <Pantalla titulo="Me deben">
      <Tarjeta style={{ gap: 4 }}>
        <Texto tipo="secundario">Total por cobrar</Texto>
        <Texto tipo="enorme" style={{ color: total > 0 ? c.texto : c.exito }}>
          {clp(total)}
        </Texto>
        <Texto tipo="chico">
          Para dividir una cuenta, abre un gasto y usa “Dividir cuenta”. Lo que te deben no cuenta como gasto tuyo.
        </Texto>
      </Tarjeta>

      {personas && personas.length === 0 ? <Vacio texto="Nadie te debe nada 🎉" /> : null}

      {conDeuda.length > 0 ? (
        <View style={{ gap: 10 }}>
          <Texto tipo="subtitulo">Pendientes</Texto>
          {conDeuda.map((p) => (
            <Persona key={p.id} p={p} />
          ))}
        </View>
      ) : null}

      {alDia.length > 0 ? (
        <View style={{ gap: 10 }}>
          <Texto tipo="subtitulo">Al día</Texto>
          {alDia.map((p) => (
            <Persona key={p.id} p={p} />
          ))}
        </View>
      ) : null}
    </Pantalla>
  );
}
