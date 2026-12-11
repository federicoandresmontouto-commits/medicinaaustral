# Plan de estudios · Medicina

Seguimiento de las materias del plan de Medicina (6 años). La página (`index.html`) es un único archivo HTML. Cada persona crea su cuenta con usuario y contraseña, y los datos se guardan en un backend de Cloudflare Workers con base D1. El administrador ve todos los usuarios y sus promedios desde su panel.

## Uso

- **Crear cuenta:** usuario, contraseña (mínimo 6 caracteres), nombre y año de ingreso.
- **Entrar:** usuario y contraseña. La sesión queda guardada en el navegador, así que al volver a abrir la página se entra sola. "Cerrar sesión" la borra.
- **Ficha:** un bloque por año, con las materias en orden del plan. Tocá una materia para cambiar su estado (pendiente, cursando, regularizada, aprobada) y cargar la nota de cierre (de 4 a 10).
- Las aprobadas aparecen tachadas. El promedio general es el promedio simple de las notas de las materias aprobadas.
- **Panel de administración:** se abre agregando `#admin` a la dirección de la página, por ejemplo `https://tu-sitio.pages.dev/#admin`. Pide la contraseña de administrador y muestra usuario, nombre, año, situación, aprobadas, promedio y avance de cada persona. Desde ahí también se pueden borrar cuentas.

## Puesta en marcha

### 1. Backend (Cloudflare Worker + D1)

Desde la carpeta `api/`, con Node instalado:

```
npx wrangler login
npx wrangler d1 create plan-medicina
```

Copiá el `database_id` que muestra el comando y pegalo en `wrangler.toml`, en lugar de `REEMPLAZAR-CON-EL-ID-DE-D1`. Después:

```
npx wrangler d1 execute plan-medicina --remote --file=schema.sql
npx wrangler secret put ADMIN_HASH
```

Cuando pida el valor, pegá el hash SHA-256 de la contraseña del administrador. Para calcularlo:

```
python3 -c "import hashlib,sys;print(hashlib.sha256(sys.argv[1].encode()).hexdigest())" "tu-contraseña"
```

Por último:

```
npx wrangler deploy
```

Eso publica el Worker en `https://plan-medicina-api.TU-USUARIO.workers.dev`.

### 2. Página

1. En `index.html`, cambiá la constante `API` por la dirección del Worker del paso anterior.
2. Subí `index.html` a GitHub Pages o Cloudflare Pages.
   - **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / `(root)`.
   - **Cloudflare Pages:** Workers & Pages → Create → Pages → Connect to Git. Build command vacío, directorio de salida `/`.

## Notas de seguridad

- Las contraseñas se guardan con PBKDF2 (100.000 iteraciones y sal aleatoria). Nunca quedan en texto.
- La contraseña del administrador no está en el código: solo se guarda su hash como secreto del Worker.
- Esta protección sirve para datos ficticios o de prueba. Para datos reales conviene sumar recuperación de contraseña y límites a los intentos de entrada.
- "Cursa X° año" es una estimación a partir del año de ingreso.
- La carpeta `api/` tiene el código del Worker (`index.js`), el esquema de la base (`schema.sql`) y la configuración (`wrangler.toml`).
