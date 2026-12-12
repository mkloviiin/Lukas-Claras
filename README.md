# Lukas Claras

> *Lukas claras, amistades largas.* 🇨🇱

App para iPhone que **registra automáticamente cada pago con Apple Pay** y te deja categorizarlo con un toque. También lleva tus ingresos y lo que te deben tus amigos cuando divides una cuenta.

## Funcionalidades

- **Registro automático con Wallet:** una automatización de Atajos de iOS abre la app cada vez que pagas con Apple Pay, con el monto, el comercio y la tarjeta. El gasto se guarda de inmediato.
- **Categorización rápida:** se elige la categoría con un toque. La app **recuerda la categoría de cada comercio** y la sugiere la próxima vez.
- **Comentario por gasto** para saber en qué fue, por ejemplo "$5.990 · Supermercado · Lider · comida para la fiesta".
- **Dividir cuentas:** agregas amigos a un gasto, lo repartes en partes iguales y marcas quién ya te pagó. Lo que te deben **no cuenta como gasto tuyo**.
- **Ingresos:** trabajos esporádicos, sueldo u otros. Si recibes sueldo, la app **te recuerda registrarlo** el día de pago con una notificación local.
- **Cuentas mensuales:** suscripciones (Netflix, iCloud, IA…) y cuentas básicas (luz, agua, internet), fijas o variables, mensuales o anuales. Muestra cuáles pagaste y cuánto falta, **avisa el día que vencen** y el pago se registra con un toque. En las cuentas variables, el monto estimado es el del último pago.
- **Tarjetas y medios de pago editables:** se pueden agregar, renombrar u ocultar. Cada tarjeta recuerda cómo se llama en Wallet; si pagas con una tarjeta nueva, se agrega sola.
- **Resumen mensual:** gasto real, ingresos, balance y gráfico por categoría.
- **Estadísticas por mes, trimestre, semestre o año:** ingresos contra gastos mes a mes, gasto por día, comparación con el período anterior, promedios, en qué categorías, en qué comercios y con qué tarjeta se va la plata. Los gráficos están hechos con Views y usan una paleta validada para daltonismo, en modo claro y oscuro.
- **Respaldo:** exporta e importa todos los datos en JSON, y los gastos a CSV para Excel.
- **Privacidad:** todo se guarda en SQLite dentro del teléfono. Sin servidor, sin cuentas y sin claves del banco.
- Modo claro y oscuro.

## Stack

| | |
|---|---|
| Framework | [Expo](https://expo.dev) SDK 58 · React Native · TypeScript |
| Navegación | Expo Router, con pestañas nativas de iOS |
| Datos | `expo-sqlite`, con migraciones versionadas (`PRAGMA user_version`) |
| Notificaciones | `expo-notifications` (locales, sin push) |
| Pruebas | Jest + `jest-expo` + `expo-router/testing-library`; las consultas SQL se prueban contra SQLite real (`node:sqlite`) |
| Build | GitHub Actions en macOS: genera un `.ipa` sin firmar |
| Instalación | AltStore / SideStore con Apple ID gratuito (sin App Store) |

## Estructura

```
__tests__/                  # Pruebas de pantallas, períodos y consultas SQL
src/
├── app/                    # Pantallas (Expo Router: cada archivo es una ruta)
│   ├── (tabs)/             # Resumen · Gastos · Me deben · Ingresos · Ajustes
│   ├── gasto/[id].tsx      # Crear / editar gasto + dividir cuenta
│   ├── ingreso/[id].tsx    # Crear / editar ingreso
│   ├── cuentas.tsx         # Cuentas mensuales del mes: pagadas / por pagar
│   ├── cuenta/[id].tsx     # Crear / editar cuenta mensual
│   ├── estadisticas.tsx    # Gráficos por mes, trimestre, semestre o año
│   ├── wallet.tsx          # Entrada del atajo: lukasclaras://wallet?d=...
│   ├── atajo.tsx           # Instrucciones para configurar el atajo
│   ├── medios.tsx          # Tarjetas y medios de pago
│   └── categorias.tsx
├── components/
│   ├── ui.tsx              # Componentes visuales reutilizables
│   └── graficos.tsx        # Columnas, barras y leyendas (sin librerías nativas)
└── lib/
    ├── db.ts               # Esquema, migraciones y consultas SQL
    ├── cuentas.ts          # Vencimientos, estimados y avisos de cuentas mensuales
    ├── eventos.ts          # Refresco reactivo de pantallas al cambiar datos
    ├── formato.ts          # Pesos chilenos, fechas, lectura de montos de Wallet
    ├── periodos.ts         # Mes / trimestre / semestre / año para las estadísticas
    ├── recordatorios.ts    # Recordatorio mensual de sueldo
    └── respaldo.ts         # Exportar / importar
```

## ¿Cómo funciona la captura automática?

iOS **no permite** que una app lea las notificaciones de otras apps, como las del banco. Lo que sí permite es una automatización de **Atajos** que se dispara con cada **transacción de Wallet** (iOS 17 o superior):

```
Transacción (Wallet) → Texto [Cantidad ⏎ Comercio ⏎ Tarjeta] → Codificar URL → Abrir lukasclaras://wallet?d=…
```

Las automatizaciones no se pueden compartir ni instalar desde un enlace, así que se arman a mano una vez. En iOS 27 la variable del monto se llama *Cantidad* (en iOS 17/18, *Importe*), y hay que desactivar "Confirmar antes de ejecutar".

La app lee el monto en cualquier formato (`$5.990`, `CLP 5.990`, `5,990.00`), guarda el gasto, evita duplicados si el atajo se ejecuta dos veces y abre el formulario para categorizarlo. Las instrucciones paso a paso están dentro de la app, en **Ajustes → Configurar atajo de Wallet**.

## Desarrollo

Requisitos: Node.js LTS y la app **Expo Go** en el iPhone. No se necesita Mac.

```bash
npm install
npx expo start        # escanea el QR con la cámara del iPhone
npm run lint
npm run typecheck
npm test
```

## Instalación en el iPhone sin App Store

1. Ejecuta el workflow **Compilar IPA (iOS)**: pestaña *Actions → Run workflow*, o crea un tag `v*` para que se publique en *Releases*.
2. Descarga `LukasClaras.ipa` en el iPhone.
3. Ábrelo con **AltStore** o **SideStore**, que firman la app con tu Apple ID gratuito.
4. La firma gratuita dura 7 días. AltStore la renueva sola si el PC con AltServer está en la misma red Wi-Fi. **Los datos no se pierden al renovar.**

## 📄 Licencia

MIT
