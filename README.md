# Seguimiento de carrera · Medicina (Universidad Austral)

Página para que cada alumno cargue sus notas, con un panel de administrador aparte que ve a todos.

## Qué hay en la carpeta

- `public/index.html`: la página de los alumnos.
- `public/plan.js`: el plan de estudios (materias, años, colores y optativas).
- `public/panel-medicina-7k2q/index.html`: el panel de administrador. No aparece en la página de alumnos.
- `public/logo-austral.png`: el logo.
- `src/worker.js`: el servidor (Cloudflare Worker) que guarda las notas.
- `wrangler.toml`: la configuración.

## Cómo cargar la clave del administrador

La clave no está en ningún archivo. La elegís vos y la cargás en Cloudflare así:

```
npx wrangler secret put ADMIN_CLAVE
```

Cuando lo pida, escribí la clave que elijas. Si preferís no usar la terminal, también se puede cargar en el panel de Cloudflare: Worker → **Settings → Variables and Secrets → Add**, tipo **Secret**, nombre `ADMIN_CLAVE`.

## Cómo entra cada alumno

- Escribe nombre, apellido y un PIN de 4 números.
- La primera vez, el PIN queda guardado con esa persona. Después, para volver a entrar hace falta el mismo PIN.
- Cada alumno ve solo sus notas.

## Cómo entra el administrador

- Entrá al link del panel de administrador (no figura en la página de alumnos) y escribí la clave.
- Ve a todos los alumnos: cuándo cargaron por última vez, cuántas materias aprobaron, sus promedios y sus notas.

## Para tener en cuenta

- El PIN tiene 4 números. Sirve para que los alumnos no vean las notas de otros por casualidad, pero alguien decidido puede probar combinaciones.
- El link del panel no es secreto de verdad: quien lo tenga puede ver la pantalla de entrada. Lo que protege los datos es la clave del administrador.
- Si cambiás la clave del administrador, ejecutá de nuevo `npx wrangler secret put ADMIN_CLAVE`.
