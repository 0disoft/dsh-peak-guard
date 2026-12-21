# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [**Español**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [Français](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

Peak Guard te avisa cuando la tarifa de la API oficial de DeepSeek se duplica. De forma predeterminada, muestra un aviso y permite las llamadas.

## Instalación

Elige **0disoft/dsh-peak-guard** en el mercado de plugins o ejecuta este comando para el perfil web. Si tu configuración incluye `protectCalls`, [migra ese ajuste](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) antes de instalar.

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Para la aplicación de escritorio, cambia `web` por `desktop`. Reinicia Harness y recarga las pestañas abiertas.

## Horas punta

En todos los países se aplica el **horario de Pekín (UTC+8), de lunes a viernes de 09:00 a 12:00 y de 14:00 a 18:00**. Se excluyen los fines de semana, incluso los laborables, y los festivos chinos del calendario. El calendario cubre 2026 y 2027. En otros años se permiten las llamadas.

[Tarifas de la API de DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/)

## Ajustes → Peak Guard

Elige un idioma o activa la detección automática al principio de la página. Puedes recibir un aviso 5, 10 o 30 minutos antes de cada franja.

- **Bloquear llamadas al modelo en horas punta** — Impide nuevas llamadas a modelos oficiales en todo el perfil del servidor. Las llamadas en curso continúan. Reanuda la tarea manualmente al acabar la franja.
- **Bloquear la escritura al denegar llamadas** — Bloquea el cuadro de texto de esta ventana solo cuando el servidor confirma el bloqueo. El borrador nunca se envía al desbloquearse.

## Excepciones por sesión

- **Permitir esta sesión** — Autoriza una llamada, 5, 15 o 30 minutos, o el resto de la franja para la sesión, el proveedor y el modelo elegidos. **Un mensaje puede generar varias llamadas.** La tarifa sigue siendo el doble.
- **Permisos por sesión** — Revisa o revoca los permisos de todas las ventanas.
- **Límite compartido desde la próxima hora punta** — Todas las sesiones comparten un límite de llamadas autorizadas. No limita los tokens ni el gasto. **0 significa sin límite**. Los cambios se aplican a partir de la siguiente franja. La mañana y la tarde tienen contadores independientes.
