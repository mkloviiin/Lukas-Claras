import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { Boton, Campo, CampoMonto, Fila, Pantalla, Separador, Seccion, Tarjeta, Texto } from '@/components/ui';
import { guardarConfig } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import {
  leerConfigSueldo,
  pedirPermiso,
  reprogramarSueldo,
  type ConfigSueldo as ConfigSueldoGuardada,
} from '@/lib/recordatorios';
import { exportarCsv, exportarRespaldo, importarRespaldo } from '@/lib/respaldo';
import { useTema } from '@/lib/tema';

function ConfigSueldo() {
  const guardada = useConsulta(leerConfigSueldo);
  // Esperar a que cargue la configuración para usarla como valor inicial del formulario.
  return guardada ? <FormSueldo inicial={guardada} /> : null;
}

function FormSueldo({ inicial }: { inicial: ConfigSueldoGuardada }) {
  const c = useTema();
  const [activo, setActivo] = useState(inicial.activo);
  const [dia, setDia] = useState(String(inicial.dia));
  const [hora, setHora] = useState(`${inicial.hora}:${String(inicial.minuto).padStart(2, '0')}`);
  const [monto, setMonto] = useState<number | null>(inicial.monto);

  const guardar = async () => {
    const d = Number(dia);
    if (!Number.isInteger(d) || d < 1 || d > 31) return Alert.alert('Día inválido', 'Escribe un día entre 1 y 31.');
    const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return Alert.alert('Hora inválida', 'Usa el formato 10:00.');
    if (activo && !(await pedirPermiso())) {
      Alert.alert('Sin permiso', 'Activa las notificaciones para Lukas Claras en Ajustes de iOS para recibir el recordatorio.');
    }
    await guardarConfig('sueldo_activo', activo ? '1' : '0');
    await guardarConfig('sueldo_dia', String(d));
    await guardarConfig('sueldo_hora', `${m[1]}:${m[2]}`);
    await guardarConfig('sueldo_monto', monto ? String(monto) : null);
    await reprogramarSueldo();
    Alert.alert('Listo', activo ? `Te avisaré el día ${d} de cada mes a las ${m[1]}:${m[2]}.` : 'Recordatorio desactivado.');
  };

  return (
    <Tarjeta style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Texto style={{ fontWeight: '600' }}>Recibo sueldo mensual</Texto>
          <Texto tipo="chico">Te aviso el día de pago para que lo registres.</Texto>
        </View>
        <Switch value={activo} onValueChange={setActivo} trackColor={{ true: c.primario }} />
      </View>
      {activo ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Día de pago" value={dia} onChangeText={setDia} keyboardType="number-pad" maxLength={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Hora aviso" value={hora} onChangeText={setHora} keyboardType="numbers-and-punctuation" maxLength={5} />
            </View>
          </View>
          <Texto tipo="subtitulo">Monto aproximado (opcional)</Texto>
          <CampoMonto valor={monto} onCambio={setMonto} />
        </>
      ) : null}
      <Boton titulo="Guardar" onPress={guardar} />
    </Tarjeta>
  );
}

export default function Ajustes() {
  const c = useTema();
  const [ocupado, setOcupado] = useState(false);

  const ejecutar = async (tarea: () => Promise<unknown>) => {
    setOcupado(true);
    try {
      await tarea();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  const importar = () =>
    Alert.alert('Importar respaldo', 'Esto REEMPLAZA todos tus datos actuales por los del archivo. ¿Continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Importar',
        style: 'destructive',
        onPress: () =>
          ejecutar(async () => {
            if (await importarRespaldo()) Alert.alert('Listo', 'Datos restaurados.');
          }),
      },
    ]);

  return (
    <Pantalla titulo="Ajustes">
      <Seccion titulo="Registro automático">
        <Tarjeta style={{ paddingVertical: 6 }}>
          <Fila titulo="⚡️ Configurar atajo de Wallet" detalle="Registra cada pago con Apple Pay" onPress={() => router.push('/atajo')} derecha="›" />
          <Separador />
          <Fila titulo="🏷️ Categorías" detalle="Crear, editar o borrar" onPress={() => router.push('/categorias')} derecha="›" />
          <Separador />
          <Fila titulo="💳 Tarjetas y medios de pago" detalle="Agregar, renombrar u ocultar" onPress={() => router.push('/medios')} derecha="›" />
          <Separador />
          <Fila titulo="🧾 Cuentas mensuales" detalle="Suscripciones, luz, agua, internet…" onPress={() => router.push('/cuentas')} derecha="›" />
        </Tarjeta>
      </Seccion>

      <Seccion titulo="Sueldo">
        <ConfigSueldo />
      </Seccion>

      <Seccion titulo="Respaldo">
        <Tarjeta style={{ gap: 10 }}>
          <Texto tipo="chico">
            Guarda un respaldo en Archivos o iCloud de vez en cuando. Si tienes que reinstalar la app, lo importas y no pierdes nada.
          </Texto>
          <Boton titulo="Exportar respaldo" tipo="secundario" deshabilitado={ocupado} onPress={() => ejecutar(exportarRespaldo)} />
          <Boton titulo="Exportar gastos a Excel (CSV)" tipo="secundario" deshabilitado={ocupado} onPress={() => ejecutar(exportarCsv)} />
          <Boton titulo="Importar respaldo" tipo="peligro" deshabilitado={ocupado} onPress={importar} />
        </Tarjeta>
      </Seccion>

      <Texto tipo="chico" style={{ textAlign: 'center', color: c.secundario }}>
        Lukas Claras v{Constants.expoConfig?.version ?? '1.0.0'} · tus datos solo viven en este teléfono
      </Texto>
    </Pantalla>
  );
}
