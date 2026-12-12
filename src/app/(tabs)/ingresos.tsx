import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Boton, BotonMas, Fila, Icono, Pantalla, SelectorMes, Separador, Tarjeta, Texto, Vacio } from '@/components/ui';
import { ingresosDelMes, TIPOS_INGRESO } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { aISO, claveMes, clp, fechaCorta } from '@/lib/formato';
import { leerConfigSueldo, proximasFechasPago } from '@/lib/recordatorios';
import { useTema } from '@/lib/tema';

export default function Ingresos() {
  const c = useTema();
  const [mes, setMes] = useState(claveMes());
  const ingresos = useConsulta(() => ingresosDelMes(mes), mes);
  const sueldo = useConsulta(leerConfigSueldo);
  const total = (ingresos ?? []).reduce((s, i) => s + i.monto, 0);
  const proximo = sueldo?.activo ? proximasFechasPago(sueldo, 1)[0] : undefined;

  return (
    <Pantalla titulo="Ingresos" derecha={<BotonMas onPress={() => router.push('/ingreso/nuevo')} />}>
      <SelectorMes mes={mes} onCambio={setMes} />

      <Tarjeta style={{ gap: 4 }}>
        <Texto tipo="secundario">Ganaste este mes</Texto>
        <Texto tipo="enorme" style={{ color: c.exito }}>
          {clp(total)}
        </Texto>
      </Tarjeta>

      {sueldo?.activo ? (
        <Tarjeta>
          <Texto style={{ fontWeight: '600' }}>💼 Sueldo mensual</Texto>
          <Texto tipo="secundario">
            Te pagan el día {sueldo.dia}
            {proximo ? ` · próximo aviso el ${fechaCorta(aISO(proximo))}` : ''}
          </Texto>
          <Boton
            titulo="Registrar sueldo"
            tipo="secundario"
            onPress={() => router.push({ pathname: '/ingreso/[id]', params: { id: 'nuevo', tipo: 'sueldo' } })}
          />
        </Tarjeta>
      ) : null}

      {ingresos && ingresos.length === 0 ? (
        <Vacio texto="Sin ingresos este mes. Toca + cuando te paguen un trabajo." />
      ) : null}

      {ingresos && ingresos.length > 0 ? (
        <Tarjeta style={{ paddingVertical: 6 }}>
          {ingresos.map((i, idx) => {
            const t = TIPOS_INGRESO[i.tipo] ?? TIPOS_INGRESO.otro;
            return (
              <View key={i.id}>
                {idx > 0 ? <Separador /> : null}
                <Fila
                  izquierda={<Icono emoji={t.emoji} color={t.color} />}
                  titulo={i.descripcion || t.nombre}
                  detalle={`${fechaCorta(i.fecha)} · ${t.nombre}`}
                  derecha={`+${clp(i.monto)}`}
                  onPress={() => router.push({ pathname: '/ingreso/[id]', params: { id: String(i.id) } })}
                />
              </View>
            );
          })}
        </Tarjeta>
      ) : null}

      {!sueldo?.activo ? (
        <Texto tipo="chico" style={{ textAlign: 'center' }}>
          ¿Empezaste a recibir sueldo? Actívalo en Ajustes y te recordaré registrarlo cada mes.
        </Texto>
      ) : null}
    </Pantalla>
  );
}
