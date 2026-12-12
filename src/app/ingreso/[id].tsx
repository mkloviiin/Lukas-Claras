import DateTimePicker from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Boton, Campo, CampoMonto, Chip, estilos, Pantalla, Seccion, Texto } from '@/components/ui';
import { eliminarIngreso, guardarIngreso, obtenerIngreso, TIPOS_INGRESO, type Ingreso } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { aISO, deISO } from '@/lib/formato';
import { leerConfigSueldo } from '@/lib/recordatorios';
import { useTema } from '@/lib/tema';

type Datos = { ingreso: Ingreso | null; montoSueldo: number | null };

export default function PantallaIngreso() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: Ingreso['tipo'] }>();
  const esNuevo = id === 'nuevo';
  const datos = useConsulta<Datos>(async () => {
    const cfg = await leerConfigSueldo();
    return { ingreso: esNuevo ? null : await obtenerIngreso(Number(id)), montoSueldo: cfg.monto };
  }, id);

  return (
    <>
      <Stack.Screen options={{ title: esNuevo ? 'Nuevo ingreso' : 'Editar ingreso' }} />
      {!datos ? null : !esNuevo && !datos.ingreso ? (
        <Pantalla>
          <Texto tipo="secundario">Este ingreso ya no existe.</Texto>
        </Pantalla>
      ) : (
        <FormIngreso datos={datos} tipoInicial={tipo && tipo in TIPOS_INGRESO ? tipo : 'trabajo'} />
      )}
    </>
  );
}

function cerrar() {
  if (router.canGoBack()) router.back();
  else router.replace('/ingresos');
}

function FormIngreso({ datos, tipoInicial }: { datos: Datos; tipoInicial: Ingreso['tipo'] }) {
  const c = useTema();
  const i = datos.ingreso;
  const [tipo, setTipo] = useState<Ingreso['tipo']>(i?.tipo ?? tipoInicial);
  const [monto, setMonto] = useState<number | null>(i?.monto ?? (tipoInicial === 'sueldo' ? datos.montoSueldo : null));
  const [descripcion, setDescripcion] = useState(i?.descripcion ?? '');
  const [fecha, setFecha] = useState(i ? deISO(i.fecha) : new Date());

  const guardar = async () => {
    if (!monto || monto <= 0) return Alert.alert('Falta el monto', 'Escribe cuánto recibiste.');
    await guardarIngreso({ id: i?.id, monto, tipo, descripcion: descripcion.trim() || null, fecha: aISO(fecha) });
    cerrar();
  };

  const borrar = () =>
    Alert.alert('¿Borrar este ingreso?', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await eliminarIngreso(i!.id);
          cerrar();
        },
      },
    ]);

  return (
    <Pantalla>
      <CampoMonto valor={monto} onCambio={setMonto} autoFocus={!i} />

      <Seccion titulo="Tipo">
        <View style={estilos.chips}>
          {(Object.keys(TIPOS_INGRESO) as Ingreso['tipo'][]).map((t) => (
            <Chip
              key={t}
              texto={`${TIPOS_INGRESO[t].emoji} ${TIPOS_INGRESO[t].nombre}`}
              activo={tipo === t}
              color={TIPOS_INGRESO[t].color}
              onPress={() => setTipo(t)}
            />
          ))}
        </View>
      </Seccion>

      <Campo
        etiqueta="Descripción"
        placeholder={tipo === 'trabajo' ? 'Ej: arreglo de PC a vecino' : 'Opcional'}
        value={descripcion}
        onChangeText={setDescripcion}
        maxLength={80}
      />

      <View style={[estilos.filaEntre, { gap: 12 }]}>
        <Texto tipo="subtitulo">Fecha</Texto>
        <DateTimePicker
          value={fecha}
          mode="date"
          display="compact"
          locale="es-CL"
          accentColor={c.primario}
          onValueChange={(_, d) => setFecha(d)}
        />
      </View>

      <Boton titulo="Guardar" onPress={guardar} />
      {i ? <Boton titulo="Borrar ingreso" tipo="peligro" onPress={borrar} /> : null}
    </Pantalla>
  );
}
