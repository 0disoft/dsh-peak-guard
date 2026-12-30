# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [**Español**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

Plugin de DeepSeek Harness (`@0disoft/dsh-peak-guard`) que calcula localmente las horas punta de la API oficial de DeepSeek y bloquea opcionalmente las nuevas llamadas al modelo durante las franjas con tarifa 2×. De forma predeterminada (`observe`), muestra avisos y permite las llamadas.

## Instalación

Selecciona **0disoft/dsh-peak-guard** en el mercado de plugins o instala mediante CLI:

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Antes de usar la CLI para Desktop, abre Harness Desktop una vez para inicializar el perfil y ciérralo por completo. Sustituye `web` por `desktop` para el perfil de escritorio. Reinicia Harness y recarga las pestañas abiertas. Incluye paquetes precompilados, por lo que no requiere aprobar scripts de compilación.

Si el perfil incluye un ajuste heredado `protectCalls`, [migra ese ajuste](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) antes de instalar.

Para desinstalar:

```sh
dsh plugin --profile web remove @0disoft/dsh-peak-guard
```

Reinicia Harness después de desinstalar.

## Horario punta y alcance

- **Horas punta:** Lunes a viernes, **09:00–12:00** y **14:00–18:00**, hora de Pekín (`UTC+8`).
- **DeepSeek API · Horas valle:** Fines de semana (incluidos los laborables) y festivos oficiales de China listados en `data/holidays/`.
- **DeepSeek API · Cobertura del calendario:** `2026` y `2027`. Fuera de esos años, los avisos y el bloqueo se desactivan y las llamadas continúan.
- **Referencia:** [Tarifas de la API de DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/).
- **Rutas controladas:** `deepseek-official` y `deepseek-account` dirigidas a `https://api.deepseek.com/anthropic`.
- **[Command Code · DeepSeek V4.1 Flash 1214](https://commandcode.ai/models/deepseek-v4-1-flash-1214)** — `commandcode` / `deepseek/deepseek-v4.1-flash`. Solo se protege esta combinación de proveedor y modelo. Rige el mismo horario de lunes a viernes, incluidos los festivos chinos entre semana porque no se publica ninguna excepción. El cupo se comparte con las rutas oficiales.
- **[Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)** — Identificadores protegidos · `alibaba`, `alibaba-cn` / `deepseek-v4.1-flash`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. Los modelos Flash compatibles de Alibaba Cloud Model Studio siguen este horario. La tarifa se fija al terminar la respuesta y puede subir durante una llamada. Los fines de semana y festivos chinos quedan excluidos, igual que en DeepSeek.

### Avisos opcionales · DeepSeek V4.1 Flash

Desactivados por defecto. Activa cada proveedor en Ajustes → Peak Guard. Se usan los identificadores exactos, no los nombres visibles. No se ha confirmado un recargo común para estos proveedores. Se muestra el horario oficial de DeepSeek como referencia, sin bloquear la escritura ni las llamadas.

- [OpenCode Zen](https://opencode.ai/console/models) (`opencode`) · [Go](https://opencode.ai/docs/console/go/) (`opencode-go`)
- [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) (`openrouter`)
- [Vercel AI Gateway](https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214) (`vercel`)
- [DeepInfra](https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214) (`deepinfra`)

[Identificadores protegidos](https://github.com/0disoft/dsh-peak-guard/blob/main/src/shared/catalog.ts)

El límite compartido se renueva en cada franja de mañana y tarde de lunes a viernes, en hora de Pekín. Solo cuentan las llamadas autorizadas en hora punta según el proveedor. La compilación indica las fechas de revisión del calendario y los años que faltan.

## Ajustes

Abre **Ajustes → Peak Guard**.

Selecciona el estado junto al cuadro de texto (o **Peak Guard** si no aparece ningún estado) para consultar el proveedor, el modelo, la decisión del servidor y tus preferencias. La consulta no envía mensajes ni autoriza llamadas. Los ajustes agrupan rutas con la misma tarifa y hora de cambio. La vista previa local no confirma la protección.
Sin conexión puedes comparar el horario de Command Code con el calendario de festivos chinos. No se puede confirmar el bloqueo de llamadas.

| Ajuste | Opciones | Predeterminado | Alcance |
| --- | --- | --- | --- |
| **Idioma** | `Automático`, `한국어`, `EN`, `简体中文`, `हिन्दी`, `Español`, `Français` | `Automático` | Origen del navegador |
| **Protección del chat** | `Avisar`, `Bloquear la escritura al denegar llamadas`, `Silenciar recordatorios` | `Avisar` | Origen del navegador |
| **Aviso previo** | `Desactivado`, `5`, `10`, `30` min antes | `Desactivado` | Origen del navegador |
| **Bloquear llamadas al modelo en horas punta** | Activo (`enforce`) / Inactivo (`observe`) | Inactivo (`observe`) | Perfil del servidor |

- **Bloquear llamadas al modelo en horas punta** detiene las nuevas llamadas a los modelos protegidos en todo el perfil, incluidas subtareas y automatizaciones. Las llamadas en curso continúan; reanuda las tareas manualmente al terminar la franja. Los errores de rechazo (`PEAK_GUARD_BLOCKED`) usan el idioma del entorno del servidor y la hora de fin en UTC.
- **Bloquear la escritura al denegar llamadas** bloquea el cuadro de texto de la ventana actual solo cuando el servidor confirma la denegación. Al desbloquearse nunca se envía el borrador automáticamente. Las preferencias del navegador nunca activan el bloqueo global del perfil.
- **Silenciar recordatorios** oculta los distintivos de aviso sin suprimir las denegaciones confirmadas por el servidor.
- **Automático** sigue el idioma de Harness; si Harness usa inglés por falta de paquete de idioma coincidente, recurre al idioma del navegador y, en otro caso, al inglés.

## Planificar una tarea

En Ajustes → Peak Guard, elige el proveedor, el inicio local y una duración de 1 a 1440 minutos. La vista previa indica la primera coincidencia, los minutos en hora punta y el primer intervalo continuo disponible fuera de hora punta en los próximos 14 días. El cálculo local no programa tareas, consume cuota ni modifica permisos.

La duración del solapamiento no determina el coste. Alibaba Cloud aplica la tarifa punta si la respuesta termina justo al comenzar la hora punta, incluso con cero minutos de coincidencia. Para proveedores con solo avisos se usa el horario de DeepSeek como referencia.

## Excepciones por sesión

Disponibles en modo `enforce` durante horas punta para el propietario autenticado del perfil en un servidor con permisos de escritura.

- **Permitir esta sesión** — Autoriza la sesión activa, proveedor y modelo seleccionados para **Solo la próxima llamada al modelo** (`once`), `5`, `15` o `30` minutos, o hasta el final de la franja actual.
  - Las llamadas autorizadas pueden tener tarifa 2×. Un mensaje puede generar varias llamadas.
  - Las sesiones secundarias y las solicitudes con propósito auxiliar siguen bloqueadas.
  - Un permiso de un solo uso se consume al entregar el flujo aunque la solicitud falle, y se suprime el reintento automático para ese fallo.
  - Los permisos residen en la memoria del servidor y se borran al cerrar la sesión, cambiar de modelo, actualizar ajustes relevantes de política o proveedor, o reiniciar el servidor.
- **Permisos por sesión** — Muestra los permisos activos entre ventanas y permite revocarlos de forma individual o mediante **Revocar todos**.
- **Límite compartido desde la próxima hora punta** — Define un tope global del perfil para entregas de flujo excepcionales por cada periodo punta de mañana o tarde en Pekín (`0` = sin límite, predeterminado). Cuenta llamadas, no tokens ni gasto. Los cambios se aplican en la siguiente franja. Una vez configurado, el estado se guarda con suma de verificación en `<profile>/peak-guard/quota.json` (sin IDs de sesión ni prompts); ante errores de almacenamiento o retroceso del reloj, las excepciones se pausan manteniendo el bloqueo base.

Si se pierde la respuesta, se consulta el estado sin repetir la solicitud. Una autorización de una llamada que desaparece podría haberse usado. Si el vencimiento no coincide, el permiso temporal queda sin confirmar. Comprueba el modelo y el vencimiento antes de volver a autorizar.

## Configuración

Sobrescribe la política del servidor en el `cordis.patch.yml` del perfil:

```yaml
- id: peak-guard
  name: '@0disoft/dsh-peak-guard'
  config:
    policy: { schema: 1, mode: observe } # observe | enforce
```

El esquema rechaza las entradas heredadas `protectCalls`. Consulta la [guía de migración](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) para convertir o revertir la configuración.

## Desarrollo

```sh
npm run check   # Comprobación de tipos TypeScript
npm run build   # Validar calendarios de festivos y compilar dist/
npm test        # Ejecutar check, build y pruebas con Node
```

Los paquetes precompilados de `dist/` se confirman junto con los cambios de código. Los calendarios de festivos están en `data/holidays/<year>.json` y se validan en `npm run build` (`scripts/calendar.mjs`).

## Licencia

`UNLICENSED`
