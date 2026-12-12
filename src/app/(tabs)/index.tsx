import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Columnas } from '@/components/graficos';
import { BotonMas, estilos, Pantalla, SelectorMes, Tarjeta, Texto } from '@/components/ui';
import { estadoCuenta, resumenCuentas } from '@/lib/cuentas';
import { gastosSinCategoria, resumenDelMes, totalesPorMes, totalPorCobrar } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { aISO, claveMes, clp, fechaCorta, MESES, moverMes } from '@/lib/formato';
import { leerConfigSueldo, proximasFechasPago } from '@/lib/recordatorios';
import { useTema } from '@/lib/tema';

export default function Resumen() {
  const c = useTema();
  const [mes, setMes] = useState(claveMes());
  const r = useConsulta(() => resumenDelMes(mes), mes);
  const pendientes = useConsulta(gastosSinCategoria)?.length ?? 0;
  const porCobrar = useConsulta(totalPorCobrar) ?? 0;
  const sueldo = useConsulta(leerConfigSueldo);
  const proximoSueldo = sueldo?.activo ? proximasFechasPago(sueldo, 1)[0] : undefined;
  const cuentas = useConsulta(() => resumenCuentas(mes), mes);
  const seisMeses = useConsulta(() => totalesPorMes(moverMes(mes, -5), mes), mes);

  const balance = (r?.ingresos ?? 0) - (r?.neto ?? 0);
  const maximo = Math.max(1, ...(r?.porCategoria.map((x) => x.total) ?? [1]));

  return (
    <Pantalla titulo="Resumen" derecha={<BotonMas onPress={() => router.push('/gasto/nuevo')} />}>
      <SelectorMes mes={mes} onCambio={setMes} />

      <Tarjeta style={{ gap: 4 }}>
        <Texto tipo="secundario">Gastaste este mes</Texto>
        <Texto tipo="enorme">{clp(r?.neto ?? 0)}</Texto>
        {r && r.dividido > 0 ? (
          <Texto tipo="chico">
            Pagaste {clp(r.bruto)} · {clp(r.dividido)} corresponde a otros
          </Texto>
        ) : (
          <Texto tipo="chico">{r?.cantidad ?? 0} movimientos</Texto>
        )}
      </Tarjeta>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Ingresos</Texto>
          <Texto tipo="grande" style={{ color: c.exito }}>
            {clp(r?.ingresos ?? 0)}
          </Texto>
        </Tarjeta>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Balance</Texto>
          <Texto tipo="grande" style={{ color: balance >= 0 ? c.exito : c.peligro }}>
            {clp(balance)}
          </Texto>
        </Tarjeta>
      </View>

      {pendientes > 0 ? (
        <Pressable onPress={() => router.push('/gastos')}>
          <Tarjeta style={{ backgroundColor: c.avisoSuave, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Texto style={{ fontSize: 24 }}>🏷️</Texto>
            <View style={{ flex: 1 }}>
              <Texto style={{ fontWeight: '600' }}>
                {pendientes} {pendientes === 1 ? 'gasto sin categoría' : 'gastos sin categoría'}
              </Texto>
              <Texto tipo="secundario">Toca para ordenarlos</Texto>
            </View>
            <Texto style={{ color: c.aviso, fontSize: 22 }}>›</Texto>
          </Tarjeta>
        </Pressable>
      ) : null}

      <Pressable onPress={() => router.push('/cuentas')}>
        <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Texto style={{ fontSize: 24 }}>🧾</Texto>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto style={{ fontWeight: '600' }}>Cuentas del mes</Texto>
            {!cuentas || cuentas.delMes.length === 0 ? (
              <Texto tipo="secundario">Agrega luz, internet, suscripciones…</Texto>
            ) : cuentas.falta === 0 && cuentas.pagadas === cuentas.delMes.length ? (
              <Texto tipo="secundario" style={{ color: c.exito }}>
                ¡Todas pagadas! ({clp(cuentas.pagado)})
              </Texto>
            ) : (
              <>
                <Texto tipo="secundario">
                  {cuentas.pagadas} de {cuentas.delMes.length} pagadas · faltan ~{clp(cuentas.falta)}
                </Texto>
                {cuentas.proxima ? (
                  <Texto
                    tipo="chico"
                    style={{
                      color: { vencido: c.peligro, pronto: c.aviso, pagado: c.exito, normal: c.secundario }[
                        estadoCuenta(cuentas.proxima, mes).tono
                      ],
                    }}>
                    {cuentas.proxima.emoji} {cuentas.proxima.nombre}: {estadoCuenta(cuentas.proxima, mes).texto.toLowerCase()}
                  </Texto>
                ) : null}
              </>
            )}
          </View>
          <Texto style={{ color: c.secundario, fontSize: 22 }}>›</Texto>
        </Tarjeta>
      </Pressable>

      <Pressable onPress={() => router.push('/estadisticas')} accessibilityLabel="Ver estadísticas">
        <Tarjeta style={{ gap: 10 }}>
          <View style={estilos.filaEntre}>
            <Texto style={{ fontWeight: '600' }}>📊 Estadísticas</Texto>
            <Texto tipo="secundario">Mes, 3, 6 meses o año ›</Texto>
          </View>
          {seisMeses ? (
            <Columnas
              sinEje
              alto={56}
              colores={[c.serieGastos]}
              grupos={seisMeses.map((m) => ({
                clave: m.mes,
                etiqueta: MESES[Number(m.mes.slice(5)) - 1].slice(0, 3),
                valores: [m.gastos],
              }))}
            />
          ) : null}
          <Texto tipo="chico">Tus gastos de los últimos 6 meses</Texto>
        </Tarjeta>
      </Pressable>

      {porCobrar > 0 || proximoSueldo ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {porCobrar > 0 ? (
            <Pressable style={{ flex: 1 }} onPress={() => router.push('/deudas')}>
              <Tarjeta>
                <Texto tipo="secundario">Te deben</Texto>
                <Texto tipo="grande">{clp(porCobrar)}</Texto>
              </Tarjeta>
            </Pressable>
          ) : null}
          {proximoSueldo ? (
            <Tarjeta style={{ flex: 1 }}>
              <Texto tipo="secundario">Próximo sueldo</Texto>
              <Texto tipo="grande">{fechaCorta(aISO(proximoSueldo))}</Texto>
            </Tarjeta>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Texto tipo="subtitulo">Por categoría</Texto>
        <Tarjeta style={{ gap: 14 }}>
          {!r?.porCategoria.length ? (
            <Texto tipo="secundario" style={{ textAlign: 'center', paddingVertical: 8 }}>
              Aún no hay gastos este mes
            </Texto>
          ) : (
            r.porCategoria.map((cat) => (
              <View key={cat.id ?? 'sin'} style={{ gap: 6 }}>
                <View style={estilos.filaEntre}>
                  <Texto>
                    {cat.emoji} {cat.nombre}
                  </Texto>
                  <Texto style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{clp(cat.total)}</Texto>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: c.campo, overflow: 'hidden' }}>
                  <View
                    style={{
                      width: `${(cat.total / maximo) * 100}%`,
                      height: '100%',
                      borderRadius: 4,
                      backgroundColor: cat.color,
                    }}
                  />
                </View>
                <Texto tipo="chico">{Math.round((cat.total / Math.max(1, r.neto)) * 100)}% del mes</Texto>
              </View>
            ))
          )}
        </Tarjeta>
      </View>
    </Pantalla>
  );
}
