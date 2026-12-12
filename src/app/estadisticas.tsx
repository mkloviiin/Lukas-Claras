/**
 * Estadísticas por mes, trimestre, semestre o año: cuánto gastaste y ganaste, cómo va contra el período
 * anterior, en qué se fue la plata, dónde y con qué pagaste.
 */
import type { ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { BarrasH, Columnas, Leyenda, type GrupoColumnas } from '@/components/graficos';
import { estilos, Pantalla, PantallaError, Seccion, Separador, Tarjeta, Texto } from '@/components/ui';
import { estadisticas, totalesPorMes, type MesTotales } from '@/lib/db';
import { useConsulta } from '@/lib/eventos';
import { claveMes, clp, MESES, nombreMes } from '@/lib/formato';
import {
  cambiarTipo,
  diasDelMes,
  mesesTranscurridos,
  moverPeriodo,
  periodo,
  TIPOS_PERIODO,
  variacion,
  type Periodo,
} from '@/lib/periodos';
import { useTema } from '@/lib/tema';

const DIAS_CON_ETIQUETA = new Set([1, 5, 10, 15, 20, 25, 30]);

function etiquetaMes(mes: string, tipo: Periodo['tipo']) {
  const nombre = MESES[Number(mes.slice(5)) - 1];
  return tipo === 'anio' ? nombre[0] : nombre.slice(0, 3);
}

export default function Estadisticas() {
  const c = useTema();
  const hoy = claveMes();
  const [p, setP] = useState<Periodo>(() => periodo('mes', hoy));
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const anterior = moverPeriodo(p, -1);

  const datos = useConsulta(async () => {
    const [actual, previo] = await Promise.all([estadisticas(p.desde, p.hasta), totalesPorMes(anterior.desde, anterior.hasta)]);
    return {
      ...actual,
      previoGastos: previo.reduce((s, m) => s + m.gastos, 0),
      previoIngresos: previo.reduce((s, m) => s + m.ingresos, 0),
    };
  }, `${p.tipo}:${p.desde}`);

  const cambiar = (nuevo: Periodo) => {
    setP(nuevo);
    setSeleccion(null);
  };
  const siguiente = moverPeriodo(p, 1);
  const hayFuturo = siguiente.desde <= hoy;
  const enCurso = p.desde <= hoy && hoy <= p.hasta;

  const neto = datos?.neto ?? 0;
  const ingresos = datos?.ingresos ?? 0;
  const balance = ingresos - neto;
  const cambio = datos ? variacion(neto, datos.previoGastos) : null;
  const esMes = p.tipo === 'mes';
  const diasTranscurridos = esMes ? (p.desde === hoy ? new Date().getDate() : diasDelMes(p.desde)) : 0;
  const promedio = esMes ? neto / Math.max(1, diasTranscurridos) : neto / mesesTranscurridos(p, hoy);
  const vacio = datos && datos.cantidad === 0 && datos.ingresos === 0;

  return (
    <Pantalla>
      {/* Tipo de período */}
      <View style={{ flexDirection: 'row', backgroundColor: c.campo, borderRadius: 12, padding: 3 }}>
        {TIPOS_PERIODO.map((t) => {
          const activo = t.tipo === p.tipo;
          return (
            <Pressable
              key={t.tipo}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              onPress={() => cambiar(cambiarTipo(p, t.tipo, hoy))}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 8,
                borderRadius: 9,
                backgroundColor: activo ? c.tarjeta : 'transparent',
              }}>
              <Text style={{ color: c.texto, fontSize: 14, fontWeight: activo ? '700' : '500' }}>{t.etiqueta}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Navegación entre períodos */}
      <View style={[estilos.selectorMes, { backgroundColor: c.tarjeta }]}>
        <Pressable onPress={() => cambiar(anterior)} hitSlop={12} style={estilos.flecha} accessibilityLabel="Período anterior">
          <Text style={{ color: c.primario, fontSize: 22, fontWeight: '600' }}>‹</Text>
        </Pressable>
        <Text style={{ color: c.texto, fontSize: 16, fontWeight: '600' }}>{p.titulo}</Text>
        <Pressable
          onPress={() => cambiar(siguiente)}
          disabled={!hayFuturo}
          hitSlop={12}
          style={[estilos.flecha, { opacity: hayFuturo ? 1 : 0.25 }]}
          accessibilityLabel="Período siguiente">
          <Text style={{ color: c.primario, fontSize: 22, fontWeight: '600' }}>›</Text>
        </Pressable>
      </View>

      {/* Cifra principal */}
      <Tarjeta style={{ gap: 4 }}>
        <Texto tipo="secundario">Gastaste{enCurso ? ' (hasta hoy)' : ''}</Texto>
        <Texto tipo="enorme">{clp(neto)}</Texto>
        {cambio !== null ? (
          <Texto tipo="chico" style={{ color: cambio > 0 ? c.peligro : c.exito, fontWeight: '600' }}>
            {cambio > 0 ? '▲' : cambio < 0 ? '▼' : '='} {Math.abs(cambio)}% {cambio > 0 ? 'más' : cambio < 0 ? 'menos' : 'igual'} que{' '}
            {anterior.titulo} ({clp(datos!.previoGastos)})
          </Texto>
        ) : (
          <Texto tipo="chico">Sin datos de {anterior.titulo} para comparar</Texto>
        )}
        <Texto tipo="chico">
          Promedio: {clp(promedio)} {esMes ? 'al día' : 'al mes'}
          {datos && datos.dividido > 0 ? ` · ${clp(datos.dividido)} lo pusieron otros` : ''}
        </Texto>
      </Tarjeta>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Ingresos</Texto>
          <Texto tipo="grande">{clp(ingresos)}</Texto>
          {datos && datos.previoIngresos > 0 ? (
            <Texto tipo="chico">antes {clp(datos.previoIngresos)}</Texto>
          ) : null}
        </Tarjeta>
        <Tarjeta style={{ flex: 1 }}>
          <Texto tipo="secundario">Balance</Texto>
          <Texto tipo="grande" style={{ color: balance >= 0 ? c.exito : c.peligro }}>
            {balance > 0 ? '+' : ''}
            {clp(balance)}
          </Texto>
          <Texto tipo="chico">{balance >= 0 ? 'Te sobró' : 'Gastaste más de lo que entró'}</Texto>
        </Tarjeta>
      </View>

      {vacio ? (
        <Tarjeta style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
          <Texto style={{ fontSize: 36 }}>📊</Texto>
          <Texto tipo="secundario" style={{ textAlign: 'center' }}>
            No hay movimientos en {p.titulo}. Prueba con otro período.
          </Texto>
        </Tarjeta>
      ) : datos ? (
        <>
          {esMes ? (
            <GastosPorDia mes={p.desde} porDia={datos.porDia} seleccion={seleccion} onSeleccion={setSeleccion} />
          ) : (
            <IngresosVsGastos meses={datos.porMes} tipo={p.tipo} seleccion={seleccion} onSeleccion={setSeleccion} />
          )}

          {datos.porCategoria.length > 0 ? (
            <Seccion titulo="¿En qué se fue?">
              <Tarjeta>
                <BarrasH
                  color={c.serieGastos}
                  filas={datos.porCategoria.map((x) => ({
                    clave: String(x.id ?? 'sin'),
                    etiqueta: `${x.emoji} ${x.nombre}`,
                    valor: x.total,
                    detalle: `${Math.round((x.total / Math.max(1, neto)) * 100)}% del total`,
                  }))}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          {datos.porComercio.length > 0 ? (
            <Seccion titulo="Dónde más gastas">
              <Tarjeta>
                <BarrasH
                  color={c.serieGastos}
                  filas={datos.porComercio.map((x) => ({
                    clave: x.nombre,
                    etiqueta: x.nombre,
                    valor: x.total,
                    detalle: `${x.veces} ${x.veces === 1 ? 'compra' : 'compras'}`,
                  }))}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          {datos.porMedio.length > 0 ? (
            <Seccion titulo="Con qué pagas">
              <Tarjeta>
                <BarrasH
                  color={c.serieGastos}
                  filas={datos.porMedio.map((x) => ({
                    clave: x.nombre,
                    etiqueta: x.nombre,
                    valor: x.total,
                    detalle: `${Math.round((x.total / Math.max(1, neto)) * 100)}% del total`,
                  }))}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          <Seccion titulo="Datos">
            <Tarjeta style={{ gap: 10 }}>
              <Dato texto="Compras registradas" valor={String(datos.cantidad)} />
              {datos.cantidad > 0 ? <Dato texto="Gasto promedio por compra" valor={clp(neto / datos.cantidad)} /> : null}
              {datos.enCuentas > 0 ? (
                <Dato
                  texto="En cuentas y suscripciones"
                  valor={`${clp(datos.enCuentas)} (${Math.round((datos.enCuentas / Math.max(1, neto)) * 100)}%)`}
                />
              ) : null}
              {mayor(datos.porMes, esMes) ? (
                <Dato texto="Mes que más gastaste" valor={mayor(datos.porMes, esMes)!} />
              ) : null}
              {esMes && datos.porDia.length > 0 ? (
                <Dato
                  texto="Día que más gastaste"
                  valor={(() => {
                    const d = datos.porDia.reduce((a, b) => (b.total > a.total ? b : a));
                    return `${d.dia} · ${clp(d.total)}`;
                  })()}
                />
              ) : null}
            </Tarjeta>
          </Seccion>
        </>
      ) : null}
    </Pantalla>
  );
}

function mayor(meses: MesTotales[], esMes: boolean): string | null {
  if (esMes) return null;
  const m = meses.reduce((a, b) => (b.gastos > a.gastos ? b : a), meses[0]);
  return m && m.gastos > 0 ? `${MESES[Number(m.mes.slice(5)) - 1]} · ${clp(m.gastos)}` : null;
}

function Dato({ texto, valor }: { texto: string; valor: string }) {
  return (
    <View style={estilos.filaEntre}>
      <Texto tipo="secundario" style={{ flex: 1 }}>
        {texto}
      </Texto>
      <Texto style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{valor}</Texto>
    </View>
  );
}

function IngresosVsGastos({
  meses,
  tipo,
  seleccion,
  onSeleccion,
}: {
  meses: MesTotales[];
  tipo: Periodo['tipo'];
  seleccion: string | null;
  onSeleccion: (m: string | null) => void;
}) {
  const c = useTema();
  const grupos: GrupoColumnas[] = meses.map((m) => ({
    clave: m.mes,
    etiqueta: etiquetaMes(m.mes, tipo),
    valores: [m.ingresos, m.gastos],
  }));
  const elegido = meses.find((m) => m.mes === seleccion);

  return (
    <Seccion titulo="Ingresos y gastos por mes">
      <Tarjeta style={{ gap: 12 }}>
        <Leyenda
          items={[
            { color: c.serieIngresos, texto: 'Ingresos' },
            { color: c.serieGastos, texto: 'Gastos' },
          ]}
        />
        <Columnas
          grupos={grupos}
          colores={[c.serieIngresos, c.serieGastos]}
          seleccion={seleccion}
          onSeleccion={onSeleccion}
          describir={(g) => `${nombreMes(g.clave)}: ingresos ${clp(g.valores[0])}, gastos ${clp(g.valores[1])}`}
        />
        <Texto tipo="chico" style={{ textAlign: 'center' }}>
          {elegido
            ? `${nombreMes(elegido.mes)} · entró ${clp(elegido.ingresos)} · gastaste ${clp(elegido.gastos)}`
            : 'Toca un mes para ver el detalle'}
        </Texto>

        {/* Tabla con los números exactos */}
        <View style={{ gap: 8 }}>
          <Separador />
          <View style={estilos.filaEntre}>
            <Texto tipo="chico" style={{ flex: 1.2 }}>
              Mes
            </Texto>
            <Texto tipo="chico" style={{ flex: 1, textAlign: 'right' }}>
              Ingresos
            </Texto>
            <Texto tipo="chico" style={{ flex: 1, textAlign: 'right' }}>
              Gastos
            </Texto>
            <Texto tipo="chico" style={{ flex: 1, textAlign: 'right' }}>
              Balance
            </Texto>
          </View>
          {meses.map((m) => {
            const b = m.ingresos - m.gastos;
            const estilo = { flex: 1, textAlign: 'right' as const, fontSize: 14, fontVariant: ['tabular-nums' as const] };
            return (
              <Pressable key={m.mes} onPress={() => onSeleccion(seleccion === m.mes ? null : m.mes)} style={estilos.filaEntre}>
                <Texto style={{ flex: 1.2, fontSize: 14, fontWeight: seleccion === m.mes ? '700' : '400' }}>
                  {MESES[Number(m.mes.slice(5)) - 1].slice(0, 3)}
                </Texto>
                <Texto style={estilo}>{m.ingresos ? clp(m.ingresos) : '—'}</Texto>
                <Texto style={estilo}>{m.gastos ? clp(m.gastos) : '—'}</Texto>
                <Texto style={[estilo, { color: b < 0 ? c.peligro : c.texto }]}>{b ? clp(b) : '—'}</Texto>
              </Pressable>
            );
          })}
        </View>
      </Tarjeta>
    </Seccion>
  );
}

function GastosPorDia({
  mes,
  porDia,
  seleccion,
  onSeleccion,
}: {
  mes: string;
  porDia: { dia: number; total: number }[];
  seleccion: string | null;
  onSeleccion: (d: string | null) => void;
}) {
  const c = useTema();
  const grupos: GrupoColumnas[] = Array.from({ length: diasDelMes(mes) }, (_, i) => {
    const dia = i + 1;
    return {
      clave: String(dia),
      etiqueta: DIAS_CON_ETIQUETA.has(dia) ? String(dia) : '',
      valores: [porDia.find((d) => d.dia === dia)?.total ?? 0],
    };
  });
  const elegido = grupos.find((g) => g.clave === seleccion);
  const corto = MESES[Number(mes.slice(5)) - 1].slice(0, 3).toLowerCase();

  return (
    <Seccion titulo="Gastos por día">
      <Tarjeta style={{ gap: 12 }}>
        <Columnas
          grupos={grupos}
          colores={[c.serieGastos]}
          seleccion={seleccion}
          onSeleccion={onSeleccion}
          describir={(g) => `${g.clave} de ${corto}: ${clp(g.valores[0])}`}
        />
        <Texto tipo="chico" style={{ textAlign: 'center' }}>
          {elegido ? `${elegido.clave} ${corto} · ${clp(elegido.valores[0])}` : 'Toca un día para ver cuánto gastaste'}
        </Texto>
      </Tarjeta>
    </Seccion>
  );
}

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PantallaError {...props} />;
}
