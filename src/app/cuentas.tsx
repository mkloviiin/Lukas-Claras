/**
 * Cuentas mensuales: suscripciones (Netflix, iCloud, IA...) y cuentas básicas (luz, agua, internet).
 * Muestra cuáles ya pagaste este mes, cuáles faltan y cuánto suman.
 */
import { router, type ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Boton, Chip, estilos, Icono, Pantalla, PantallaError, SelectorMes, Separador, Tarjeta, Texto } from '@/components/ui';
import { correspondeAlMes, costoMensual, estadoCuenta, MESES_CORTOS, montoEstimado } from '@/lib/cuentas';
import { recurrentesDelMes, type RecurrenteMes } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { claveMes, clp, fechaCorta } from '@/lib/formato';
import { useTema } from '@/lib/tema';

function FilaCuenta({ r, mes }: { r: RecurrenteMes; mes: string }) {
  const c = useTema();
  const estado = estadoCuenta(r, mes);
  const color = { pagado: c.exito, vencido: c.peligro, pronto: c.aviso, normal: c.secundario }[estado.tono];
  const monto = r.pago_id ? (r.pago_monto ?? 0) : montoEstimado(r);
  const detalle = [
    r.pago_id && r.pago_fecha ? `Pagado el ${fechaCorta(r.pago_fecha)}` : estado.texto,
    r.tipo === 'variable' ? 'Variable' : null,
    r.frecuencia === 'anual' && r.mes ? `Anual (${MESES_CORTOS[r.mes - 1]})` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={estilos.fila}>
      <Pressable
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
        onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: String(r.id) } })}>
        <Icono emoji={r.emoji} color={r.cat_color} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto style={{ fontWeight: '500' }} numberOfLines={1}>
            {r.nombre}
          </Texto>
          <Texto tipo="chico" style={{ color }} numberOfLines={1}>
            {detalle}
          </Texto>
        </View>
      </Pressable>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Texto style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>
          {monto ? `${!r.pago_id && r.tipo === 'variable' ? '~' : ''}${clp(monto)}` : '—'}
        </Texto>
        {r.pago_id ? (
          <Chip
            texto="Ver pago ✓"
            activo
            color={c.exito}
            onPress={() => router.push({ pathname: '/gasto/[id]', params: { id: String(r.pago_id) } })}
          />
        ) : (
          <Chip
            texto="Registrar pago"
            onPress={() => router.push({ pathname: '/gasto/[id]', params: { id: 'nuevo', recurrente: String(r.id) } })}
          />
        )}
      </View>
    </View>
  );
}

export default function Cuentas() {
  const c = useTema();
  const [mes, setMes] = useState(claveMes());
  const todas = useConsulta(() => recurrentesDelMes(mes), mes);

  const delMes = (todas ?? []).filter((r) => correspondeAlMes(r, mes));
  const otras = (todas ?? []).filter((r) => !correspondeAlMes(r, mes));
  const pendientes = delMes.filter((r) => !r.pago_id);
  const pagadas = delMes.filter((r) => r.pago_id);
  const pagado = pagadas.reduce((s, r) => s + (r.pago_monto ?? 0), 0);
  const falta = pendientes.reduce((s, r) => s + montoEstimado(r), 0);
  // Ojo: el "+" va dentro de la pantalla y no en el encabezado (headerRight), que cerraba la app en iOS 27.
  const nueva = () => router.push({ pathname: '/cuenta/[id]', params: { id: 'nueva' } });

  const lista = (items: RecurrenteMes[]) => (
    <Tarjeta style={{ paddingVertical: 6 }}>
      {items.map((r, i) => (
        <View key={r.id}>
          {i > 0 ? <Separador /> : null}
          <FilaCuenta r={r} mes={mes} />
        </View>
      ))}
    </Tarjeta>
  );

  return (
    <Pantalla>
      <SelectorMes mes={mes} onCambio={setMes} />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Pagado</Texto>
          <Texto tipo="grande" style={{ color: c.exito }}>
            {clp(pagado)}
          </Texto>
          <Texto tipo="chico">
            {pagadas.length} de {delMes.length} cuentas
          </Texto>
        </Tarjeta>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Falta</Texto>
          <Texto tipo="grande" style={{ color: falta > 0 ? c.texto : c.exito }}>
            {falta > 0 ? `~${clp(falta)}` : '¡Nada! 🎉'}
          </Texto>
          <Texto tipo="chico">{pendientes.length} pendientes</Texto>
        </Tarjeta>
      </View>

      {todas && todas.length === 0 ? (
        <Tarjeta style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <Texto style={{ fontSize: 40 }}>🧾</Texto>
          <Texto style={{ fontWeight: '600', textAlign: 'center' }}>Agrega tus cuentas y suscripciones</Texto>
          <Texto tipo="secundario" style={{ textAlign: 'center' }}>
            Luz, agua, internet, Netflix, iCloud, IA… Te aviso cuando venzan y ves cuánto se te va al mes.
          </Texto>
          <Chip texto="+ Agregar la primera" onPress={nueva} />
        </Tarjeta>
      ) : null}

      {pendientes.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto tipo="subtitulo">Por pagar</Texto>
          {lista(pendientes)}
        </View>
      ) : null}

      {pagadas.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto tipo="subtitulo">Pagadas</Texto>
          {lista(pagadas)}
        </View>
      ) : null}

      {otras.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto tipo="subtitulo">No tocan este mes</Texto>
          <Tarjeta style={{ paddingVertical: 6 }}>
            {otras.map((r, i) => (
              <View key={r.id}>
                {i > 0 ? <Separador /> : null}
                <Pressable
                  style={estilos.fila}
                  onPress={() => router.push({ pathname: '/cuenta/[id]', params: { id: String(r.id) } })}>
                  <Icono emoji={r.emoji} color={r.cat_color} />
                  <View style={{ flex: 1 }}>
                    <Texto numberOfLines={1}>{r.nombre}</Texto>
                    <Texto tipo="chico">
                      {!r.activo ? 'Pausada' : r.mes ? `Anual · se cobra en ${MESES_CORTOS[r.mes - 1]}` : ''}
                    </Texto>
                  </View>
                  <Texto tipo="secundario">{clp(montoEstimado(r))}</Texto>
                </Pressable>
              </View>
            ))}
          </Tarjeta>
        </View>
      ) : null}

      {todas && todas.length > 0 ? (
        <Texto tipo="chico" style={{ textAlign: 'center' }}>
          En total tus cuentas suman ~{clp(costoMensual(todas))} al mes. Toca una cuenta para editarla.
        </Texto>
      ) : null}
      {todas && todas.length > 0 ? <Boton titulo="+ Agregar cuenta o suscripción" tipo="secundario" onPress={nueva} /> : null}
    </Pantalla>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PantallaError {...props} />;
}
