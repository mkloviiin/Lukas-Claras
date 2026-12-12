/**
 * Componentes visuales reutilizables. Todos usan los colores de useTema()
 * para verse bien en modo claro y oscuro.
 */
import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { miles, nombreMes, moverMes } from '@/lib/formato';
import { useTema } from '@/lib/tema';

export function Pantalla({ titulo, children, derecha }: { titulo?: string; children: ReactNode; derecha?: ReactNode }) {
  const c = useTema();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.fondo }}
      contentContainerStyle={estilos.pantalla}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled">
      {titulo ? (
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, { color: c.texto }]}>{titulo}</Text>
          {derecha}
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export function Tarjeta({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTema();
  return <View style={[estilos.tarjeta, { backgroundColor: c.tarjeta }, style]}>{children}</View>;
}

export function Texto({
  children,
  tipo = 'normal',
  style,
  numberOfLines,
}: {
  children: ReactNode;
  tipo?: 'normal' | 'secundario' | 'chico' | 'subtitulo' | 'grande' | 'enorme';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const c = useTema();
  const base: TextStyle = {
    normal: { fontSize: 16, color: c.texto },
    secundario: { fontSize: 14, color: c.secundario },
    chico: { fontSize: 12, color: c.secundario },
    subtitulo: { fontSize: 13, color: c.secundario, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    grande: { fontSize: 22, color: c.texto, fontWeight: '700' },
    enorme: { fontSize: 38, color: c.texto, fontWeight: '800', fontVariant: ['tabular-nums'] },
  }[tipo] as TextStyle;
  return (
    <Text style={[base, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

export function Seccion({ titulo, children, derecha }: { titulo: string; children: ReactNode; derecha?: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={estilos.filaEntre}>
        <Texto tipo="subtitulo">{titulo}</Texto>
        {derecha}
      </View>
      {children}
    </View>
  );
}

export function Boton({
  titulo,
  onPress,
  tipo = 'primario',
  deshabilitado,
  style,
}: {
  titulo: string;
  onPress: () => void;
  tipo?: 'primario' | 'secundario' | 'peligro';
  deshabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTema();
  const fondo = { primario: c.primario, secundario: c.primarioSuave, peligro: 'transparent' }[tipo];
  const color = { primario: '#FFFFFF', secundario: c.primario, peligro: c.peligro }[tipo];
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado}
      style={({ pressed }) => [
        estilos.boton,
        { backgroundColor: fondo, opacity: deshabilitado ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Text style={{ color, fontSize: 17, fontWeight: '600' }}>{titulo}</Text>
    </Pressable>
  );
}

export function Chip({
  texto,
  activo,
  onPress,
  color,
}: {
  texto: string;
  activo?: boolean;
  onPress?: () => void;
  color?: string;
}) {
  const c = useTema();
  const acento = color ?? c.primario;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        estilos.chip,
        {
          backgroundColor: activo ? acento : c.tarjeta,
          borderColor: activo ? acento : c.borde,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Text style={{ color: activo ? '#FFFFFF' : c.texto, fontSize: 15, fontWeight: activo ? '600' : '400' }}>{texto}</Text>
    </Pressable>
  );
}

export function Campo(props: TextInputProps & { etiqueta?: string }) {
  const c = useTema();
  const { etiqueta, style, ...resto } = props;
  return (
    <View style={{ gap: 6 }}>
      {etiqueta ? <Texto tipo="subtitulo">{etiqueta}</Texto> : null}
      <TextInput
        placeholderTextColor={c.secundario}
        style={[estilos.campo, { backgroundColor: c.tarjeta, color: c.texto, borderColor: c.borde }, style]}
        {...resto}
      />
    </View>
  );
}

/** Campo grande para montos en pesos. `valor` es el número; el texto se formatea con puntos. */
export function CampoMonto({
  valor,
  onCambio,
  autoFocus,
}: {
  valor: number | null;
  onCambio: (n: number | null) => void;
  autoFocus?: boolean;
}) {
  const c = useTema();
  return (
    <View style={estilos.montoFila}>
      <Text style={[estilos.montoTexto, { color: c.secundario }]}>$</Text>
      <TextInput
        value={valor == null ? '' : miles(String(valor))}
        onChangeText={(t) => {
          const limpio = t.replace(/\D/g, '');
          onCambio(limpio ? Number(limpio) : null);
        }}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={c.secundario}
        autoFocus={autoFocus}
        style={[estilos.montoTexto, { color: c.texto, minWidth: 80 }]}
      />
    </View>
  );
}

export function SelectorMes({ mes, onCambio }: { mes: string; onCambio: (m: string) => void }) {
  const c = useTema();
  const flecha = (texto: string, delta: number) => (
    <Pressable onPress={() => onCambio(moverMes(mes, delta))} hitSlop={12} style={estilos.flecha}>
      <Text style={{ color: c.primario, fontSize: 22, fontWeight: '600' }}>{texto}</Text>
    </Pressable>
  );
  return (
    <View style={[estilos.selectorMes, { backgroundColor: c.tarjeta }]}>
      {flecha('‹', -1)}
      <Text style={{ color: c.texto, fontSize: 16, fontWeight: '600' }}>{nombreMes(mes)}</Text>
      {flecha('›', 1)}
    </View>
  );
}

export function Fila({
  izquierda,
  titulo,
  detalle,
  derecha,
  derechaDetalle,
  onPress,
}: {
  izquierda?: ReactNode;
  titulo: string;
  detalle?: string | null;
  derecha?: string;
  derechaDetalle?: string;
  onPress?: () => void;
}) {
  const c = useTema();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [estilos.fila, { opacity: pressed && onPress ? 0.6 : 1 }]}>
      {izquierda}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.texto, fontSize: 16, fontWeight: '500' }} numberOfLines={1}>
          {titulo}
        </Text>
        {detalle ? (
          <Text style={{ color: c.secundario, fontSize: 13 }} numberOfLines={1}>
            {detalle}
          </Text>
        ) : null}
      </View>
      {derecha ? (
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: c.texto, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{derecha}</Text>
          {derechaDetalle ? <Text style={{ color: c.secundario, fontSize: 12 }}>{derechaDetalle}</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export function Icono({ emoji, color }: { emoji: string; color?: string | null }) {
  return (
    <View style={[estilos.icono, { backgroundColor: (color ?? '#9CA3AF') + '26' }]}>
      <Text style={{ fontSize: 20 }}>{emoji}</Text>
    </View>
  );
}

export function Separador() {
  const c = useTema();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.borde, marginLeft: 52 }} />;
}

export function Vacio({ texto }: { texto: string }) {
  return (
    <Texto tipo="secundario" style={{ textAlign: 'center', paddingVertical: 16 }}>
      {texto}
    </Texto>
  );
}

/**
 * Lo que se ve cuando una pantalla falla (se exporta como `ErrorBoundary` en las rutas):
 * en vez de cerrarse la app, muestra el error para poder reportarlo y deja reintentar.
 */
export function PantallaError({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const c = useTema();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fondo }} contentContainerStyle={{ padding: 24, paddingTop: 80, gap: 14 }}>
      <Text style={{ fontSize: 40 }}>😵</Text>
      <Text style={{ color: c.texto, fontSize: 20, fontWeight: '700' }}>Algo falló en esta pantalla</Text>
      <Text style={{ color: c.secundario, fontSize: 15 }}>
        Tus datos están bien. Saca un pantallazo de este mensaje para poder arreglarlo:
      </Text>
      <Text selectable style={{ color: c.peligro, fontSize: 13, fontFamily: 'Menlo' }}>
        {error?.message ?? String(error)}
      </Text>
      <Boton titulo="Reintentar" onPress={() => void retry()} />
    </ScrollView>
  );
}

/** Botón "+" redondo para el encabezado de las pestañas. */
export function BotonMas({ onPress }: { onPress: () => void }) {
  const c = useTema();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [estilos.mas, { backgroundColor: c.primario, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={{ color: '#FFFFFF', fontSize: 26, lineHeight: 28, fontWeight: '500' }}>+</Text>
    </Pressable>
  );
}

export const estilos = StyleSheet.create({
  pantalla: { padding: 16, gap: 20, paddingBottom: 48 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  titulo: { fontSize: 32, fontWeight: '800' },
  tarjeta: { borderRadius: 16, padding: 16, gap: 8, borderCurve: 'continuous' },
  boton: { borderRadius: 14, paddingVertical: 15, alignItems: 'center', borderCurve: 'continuous' },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  campo: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  montoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  montoTexto: { fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  selectorMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  flecha: { paddingHorizontal: 14, paddingVertical: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icono: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mas: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
