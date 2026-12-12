/**
 * Gráficos simples hechos con Views (sin librerías nativas extra).
 * Reglas: un solo eje, barras delgadas con punta redondeada y base recta, 2 px de aire entre barras,
 * líneas de guía finas y discretas, y los textos siempre en colores de texto (el color identifica la barra).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/ui';
import { clp } from '@/lib/formato';
import { clpCorto, topeRedondo } from '@/lib/periodos';
import { useTema } from '@/lib/tema';

export type GrupoColumnas = { clave: string; etiqueta: string; valores: number[] };

const ANCHO_EJE = 50;

/**
 * Columnas verticales agrupadas (una o más series por grupo). Tocar un grupo lo selecciona,
 * para mostrar sus valores exactos afuera del gráfico.
 */
export function Columnas({
  grupos,
  colores,
  alto = 150,
  seleccion,
  onSeleccion,
  describir,
  sinEje,
}: {
  grupos: GrupoColumnas[];
  colores: string[];
  alto?: number;
  seleccion?: string | null;
  onSeleccion?: (clave: string | null) => void;
  /** Texto para VoiceOver de cada grupo. */
  describir?: (g: GrupoColumnas) => string;
  /** Versión mini, sin eje ni guías (para tarjetas). */
  sinEje?: boolean;
}) {
  const c = useTema();
  const maximo = Math.max(0, ...grupos.flatMap((g) => g.valores));
  const tope = topeRedondo(maximo);
  const guias = sinEje ? [] : [0, 0.5, 1];
  const denso = grupos.length > 15;

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {sinEje ? null : (
          <View style={{ width: ANCHO_EJE, height: alto }}>
            {guias.map((f) => (
              <Texto
                key={f}
                tipo="chico"
                style={{ position: 'absolute', right: 6, top: alto - f * alto - 8, fontSize: 11, fontVariant: ['tabular-nums'] }}>
                {clpCorto(f * tope)}
              </Texto>
            ))}
          </View>
        )}
        <View style={{ flex: 1, height: alto }}>
          {guias.map((f) => (
            <View
              key={f}
              style={{ position: 'absolute', left: 0, right: 0, top: alto - f * alto, height: 1, backgroundColor: c.borde }}
            />
          ))}
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'flex-end' }]}>
            {grupos.map((g) => {
              const activo = seleccion === g.clave;
              return (
                <Pressable
                  key={g.clave}
                  accessibilityRole="button"
                  accessibilityLabel={describir?.(g) ?? g.etiqueta}
                  disabled={!onSeleccion}
                  onPress={() => onSeleccion?.(activo ? null : g.clave)}
                  style={{
                    flex: 1,
                    height: '100%',
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    gap: 2,
                    paddingHorizontal: denso ? 1 : 4,
                    borderRadius: 6,
                    backgroundColor: activo ? c.campo : 'transparent',
                  }}>
                  {g.valores.map((v, i) => (
                    <View
                      key={i}
                      style={{
                        flex: 1,
                        maxWidth: 24,
                        height: v > 0 ? Math.max(2, (v / tope) * alto) : 0,
                        backgroundColor: colores[i],
                        borderTopLeftRadius: denso ? 2 : 4,
                        borderTopRightRadius: denso ? 2 : 4,
                      }}
                    />
                  ))}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 4, paddingLeft: sinEje ? 0 : ANCHO_EJE }}>
        {grupos.map((g) => (
          <Texto
            key={g.clave}
            tipo="chico"
            numberOfLines={1}
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: 11,
              color: seleccion === g.clave ? c.texto : c.secundario,
              fontWeight: seleccion === g.clave ? '700' : '400',
            }}>
            {g.etiqueta}
          </Texto>
        ))}
      </View>
    </View>
  );
}

/** Cuadrito de color + nombre, para identificar cada serie. */
export function Leyenda({ items }: { items: { color: string; texto: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {items.map((it) => (
        <View key={it.texto} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: it.color }} />
          <Texto tipo="secundario">{it.texto}</Texto>
        </View>
      ))}
    </View>
  );
}

export type FilaBarra = { clave: string; etiqueta: string; valor: number; detalle?: string };

/** Barras horizontales con el nombre arriba y el monto en la punta. Una sola serie, un solo color. */
export function BarrasH({ filas, color }: { filas: FilaBarra[]; color: string }) {
  const maximo = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <View style={{ gap: 14 }}>
      {filas.map((f) => (
        <View key={f.clave} style={{ gap: 6 }} accessible accessibilityLabel={`${f.etiqueta}: ${clp(f.valor)}${f.detalle ? `, ${f.detalle}` : ''}`}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Texto numberOfLines={1} style={{ flex: 1 }}>
              {f.etiqueta}
            </Texto>
            <Texto style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{clp(f.valor)}</Texto>
          </View>
          <View
            style={{
              width: `${Math.max(1, (f.valor / maximo) * 100)}%`,
              height: 8,
              backgroundColor: color,
              borderTopRightRadius: 4,
              borderBottomRightRadius: 4,
            }}
          />
          {f.detalle ? <Texto tipo="chico">{f.detalle}</Texto> : null}
        </View>
      ))}
    </View>
  );
}
