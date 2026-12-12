import { useColorScheme } from 'react-native';

const claro = {
  fondo: '#F2F2F7',
  tarjeta: '#FFFFFF',
  texto: '#111114',
  secundario: '#6B6B76',
  borde: '#E3E3E8',
  campo: '#F2F2F7',
  primario: '#0E9F6E',
  primarioSuave: '#DDF5EC',
  peligro: '#E5484D',
  exito: '#12A150',
  aviso: '#D97706',
  avisoSuave: '#FEF3C7',
  // Series de los gráficos (paleta validada para daltonismo sobre la tarjeta clara y la oscura).
  serieIngresos: '#00B894',
  serieGastos: '#F47230',
};

const oscuro: typeof claro = {
  fondo: '#000000',
  tarjeta: '#1C1C1E',
  texto: '#F5F5F7',
  secundario: '#9A9AA3',
  borde: '#2C2C30',
  campo: '#2C2C30',
  primario: '#2BC48A',
  primarioSuave: '#0F3A2B',
  peligro: '#FF6369',
  exito: '#3DD68C',
  aviso: '#F5B83D',
  avisoSuave: '#3A2E10',
  serieIngresos: '#00A888',
  serieGastos: '#E76624',
};

export type Colores = typeof claro;

export function useTema(): Colores {
  return useColorScheme() === 'dark' ? oscuro : claro;
}

export const PALETA = [
  '#22A06B', '#F5A524', '#3B82F6', '#A855F7', '#14B8A6', '#EF4444',
  '#6366F1', '#EC4899', '#F97316', '#0EA5E9', '#D946EF', '#64748B',
];
