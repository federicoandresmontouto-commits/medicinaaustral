# Seguimiento de carrera · Medicina (Universidad Austral)

Página para que cada alumno cargue sus notas, con un panel de administrador que ve a todos.

## Qué hay en la carpeta

- `public/index.html`: la página.
- `public/logo-austral.png`: el logo.
- `src/worker.js`: el servidor (Cloudflare Worker) que guarda las notas.
- `wrangler.toml`: la configuración.

## Cómo subirlo

1. Creá un repositorio en GitHub y subí todos estos archivos (la carpeta `medicina-austral` completa).
2. Instalá Node.js si no lo tenés. Después, desde la carpeta del proyecto, ejecutá:

   ```
   npx wrangler login
   npx wrangler kv namespace create ALUMNOS
   ```

   El segundo comando devuelve un `id`. Pegalo en `wrangler.toml`, en el lugar de `REEMPLAZAR-CON-EL-ID-DEL-KV`.

3. Cargá la clave del administrador (no queda escrita en ningún archivo):

   ```
   npx wrangler secret put ADMIN_CLAVE
   ```

   Cuando lo pida, escribí `123456`.

4. Publicá:

   ```
   npx wrangler deploy
   ```

   Esto crea un Worker llamado `medicina-austral`. Si querés que quede en la misma dirección que la página anterior, cambiá el `name` en `wrangler.toml` por `carrera` y volvé a publicar. Eso reemplaza la página vieja.

## Cómo entra cada alumno

- Escribe nombre, apellido y un PIN de 4 números.
- La primera vez, el PIN queda guardado con esa persona. Después, para volver a entrar hace falta el mismo PIN.
- Nombre y apellido no se pueden repetir: si ya existe alguien con ese nombre, la página pide el PIN de esa persona.

## Cómo entra el administrador

- Abrí la página con `#admin` al final de la dirección, o usá el botón "Panel de administrador".
- Clave: la que cargaste con `wrangler secret put ADMIN_CLAVE`.
- Ve a todos los alumnos, cuándo cargaron por última vez, sus promedios y sus notas.

## Para tener en cuenta

- El PIN tiene 4 números. Es suficiente para que los alumnos no vean las notas de otros por casualidad, pero no es una protección fuerte: alguien decidido puede probar combinaciones.
- Si un alumno cambia de navegador, tiene que volver a poner su nombre, apellido y PIN. Sus notas se recuperan desde la base.
- Si querés cambiar la clave del administrador, ejecutá de nuevo `npx wrangler secret put ADMIN_CLAVE` y cargá la nueva.
