/// <reference types="jest" />
import { cambiarTipo, clpCorto, diasDelMes, mesesTranscurridos, moverPeriodo, periodo, topeRedondo, variacion } from '@/lib/periodos';

describe('periodos', () => {
  it('alinea al calendario', () => {
    expect(periodo('mes', '2026-12')).toMatchObject({ desde: '2026-12', hasta: '2026-12', titulo: 'Diciembre 2026' });
    expect(periodo('trimestre', '2026-11')).toMatchObject({ desde: '2026-10', hasta: '2026-12', titulo: 'Oct – Dic 2026' });
    expect(periodo('semestre', '2026-03')).toMatchObject({ desde: '2026-01', hasta: '2026-06', titulo: 'Ene – Jun 2026' });
    expect(periodo('anio', '2026-07').meses).toHaveLength(12);
    expect(periodo('anio', '2026-07').titulo).toBe('2026');
  });

  it('se mueve entre períodos cruzando el año', () => {
    expect(moverPeriodo(periodo('trimestre', '2026-02'), -1)).toMatchObject({ desde: '2025-10', hasta: '2025-12' });
    expect(moverPeriodo(periodo('semestre', '2026-08'), 1)).toMatchObject({ desde: '2027-01', hasta: '2027-06' });
    expect(moverPeriodo(periodo('mes', '2026-12'), 1).desde).toBe('2027-01');
  });

  it('al cambiar de tipo se queda en el mes actual o en el último visto', () => {
    expect(cambiarTipo(periodo('anio', '2026-01'), 'mes', '2026-12').desde).toBe('2026-12');
    expect(cambiarTipo(periodo('anio', '2025-01'), 'trimestre', '2026-12').desde).toBe('2025-10');
  });

  it('cuenta solo meses que ya empezaron', () => {
    expect(mesesTranscurridos(periodo('semestre', '2026-12'), '2026-08')).toBe(2);
    expect(mesesTranscurridos(periodo('anio', '2027-01'), '2026-12')).toBe(1);
  });

  it('formatea y redondea para los ejes', () => {
    expect(diasDelMes('2028-02')).toBe(29);
    expect(clpCorto(1_250_000)).toBe('$1,3 M');
    expect(clpCorto(350_400)).toBe('$350 mil');
    expect(clpCorto(990)).toBe('$990');
    expect(topeRedondo(87_000)).toBe(100_000);
    expect(topeRedondo(180_000)).toBe(200_000);
    expect(topeRedondo(2_100)).toBe(2_500);
    expect(variacion(150, 120)).toBe(25);
    expect(variacion(100, 0)).toBeNull();
  });
});
