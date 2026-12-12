import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BotonMas, Fila, Icono, Pantalla, SelectorMes, Separador, Tarjeta, Texto, Vacio } from '@/components/ui';
import { gastosDelMes, gastosSinCategoria, type GastoDetalle } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { claveMes, clp, fechaCorta, hora, tituloDia } from '@/lib/formato';
import { useTema } from '@/lib/tema';

function FilaGasto({ g, conFecha }: { g: GastoDetalle; conFecha?: boolean }) {
  const titulo = g.comercio || g.cat_nombre || 'Gasto';
  const detalle = [conFecha ? fechaCorta(g.fecha) : hora(g.fecha), g.comentario, g.medio].filter(Boolean).join(' · ');
  return (
    <Fila
      izquierda={<Icono emoji={g.cat_emoji ?? '❔'} color={g.cat_color} />}
      titulo={titulo}
      detalle={detalle}
      derecha={clp(g.monto)}
      derechaDetalle={g.dividido > 0 ? `Tu parte ${clp(g.monto - g.dividido)}` : undefined}
      onPress={() => router.push({ pathname: '/gasto/[id]', params: { id: String(g.id) } })}
    />
  );
}

export default function Gastos() {
  const c = useTema();
  const [mes, setMes] = useState(claveMes());
  const gastos = useConsulta(() => gastosDelMes(mes), mes);
  const sinCategoria = useConsulta(gastosSinCategoria) ?? [];

  // Agrupar por día
  const dias: { dia: string; total: number; items: GastoDetalle[] }[] = [];
  for (const g of gastos ?? []) {
    const dia = g.fecha.slice(0, 10);
    let grupo = dias.at(-1);
    if (!grupo || grupo.dia !== dia) {
      grupo = { dia, total: 0, items: [] };
      dias.push(grupo);
    }
    grupo.items.push(g);
    grupo.total += g.monto - g.dividido;
  }

  return (
    <Pantalla titulo="Gastos" derecha={<BotonMas onPress={() => router.push('/gasto/nuevo')} />}>
      {sinCategoria.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto tipo="subtitulo" style={{ color: c.aviso }}>
            Por categorizar ({sinCategoria.length})
          </Texto>
          <Tarjeta style={{ paddingVertical: 6, borderWidth: 1, borderColor: c.aviso }}>
            {sinCategoria.map((g, i) => (
              <View key={g.id}>
                {i > 0 ? <Separador /> : null}
                <FilaGasto g={g} conFecha />
              </View>
            ))}
          </Tarjeta>
        </View>
      ) : null}

      <SelectorMes mes={mes} onCambio={setMes} />

      {gastos && dias.length === 0 ? <Vacio texto="No hay gastos en este mes. Toca + para agregar uno." /> : null}

      {dias.map((d) => (
        <View key={d.dia} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Texto tipo="subtitulo">{tituloDia(d.dia)}</Texto>
            <Texto tipo="chico" style={{ fontVariant: ['tabular-nums'] }}>
              {clp(d.total)}
            </Texto>
          </View>
          <Tarjeta style={{ paddingVertical: 6 }}>
            {d.items.map((g, i) => (
              <View key={g.id}>
                {i > 0 ? <Separador /> : null}
                <FilaGasto g={g} />
              </View>
            ))}
          </Tarjeta>
        </View>
      ))}
    </Pantalla>
  );
}
