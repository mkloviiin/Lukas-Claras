import { NativeTabs } from 'expo-router/native-tabs';

import { gastosSinCategoria } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { useTema } from '@/lib/tema';

export default function TabsLayout() {
  const c = useTema();
  const pendientes = useConsulta(gastosSinCategoria)?.length ?? 0;

  return (
    <NativeTabs tintColor={c.primario}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Resumen</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.pie.fill" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="gastos">
        <NativeTabs.Trigger.Label>Gastos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="creditcard.fill" />
        {pendientes > 0 ? <NativeTabs.Trigger.Badge>{String(pendientes)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="deudas">
        <NativeTabs.Trigger.Label>Me deben</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="ingresos">
        <NativeTabs.Trigger.Label>Ingresos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="banknote.fill" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="ajustes">
        <NativeTabs.Trigger.Label>Ajustes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape.fill" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
