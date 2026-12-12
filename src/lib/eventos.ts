/**
 * Aviso simple de "los datos cambiaron": cada vez que se guarda algo en la base de datos
 * se llama a notificarCambio() y todas las pantallas abiertas vuelven a consultar.
 */
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

let version = 0;
const suscriptores = new Set<() => void>();

export function notificarCambio() {
  version++;
  suscriptores.forEach((f) => f());
}

function suscribir(f: () => void) {
  suscriptores.add(f);
  return () => {
    suscriptores.delete(f);
  };
}

export function useVersionDatos() {
  return useSyncExternalStore(suscribir, () => version);
}

/**
 * Ejecuta una consulta y la repite cuando cambian los datos o la `clave`
 * (por ejemplo, el mes seleccionado). Devuelve undefined mientras carga.
 */
export function useConsulta<T>(consulta: () => Promise<T>, clave = ''): T | undefined {
  const v = useVersionDatos();
  const [datos, setDatos] = useState<T>();
  const ejecutar = useEffectEvent(() => consulta());

  useEffect(() => {
    let vigente = true;
    ejecutar()
      .then((r) => {
        if (vigente) setDatos(r);
      })
      .catch((e) => console.error('Error en consulta', e));
    return () => {
      vigente = false;
    };
  }, [v, clave]);

  return datos;
}
