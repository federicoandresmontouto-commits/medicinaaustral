// Backend del plan de estudios: Cloudflare Worker + base D1.
// Cada persona tiene usuario y contraseña. El administrador ve a todas.
//
// Usuarios:
//   POST   /api/registro                 crear cuenta {usuario, password, nombre, ingreso}
//   POST   /api/login                    entrar {usuario, password}
//   POST   /api/logout                   cerrar sesión (Authorization: Bearer)
//   GET    /api/yo                       mi perfil y mis datos
//   PUT    /api/yo                       guardar mis datos {datos}
// Administrador (header x-admin con la contraseña):
//   GET    /api/admin/usuarios           listar todos
//   DELETE /api/admin/usuarios/:usuario  borrar una cuenta
//   POST   /api/admin/demo               cargar cuentas de ejemplo {usuarios: [...]}

const enc = new TextEncoder();
const ITERACIONES = 100000;

const CABECERAS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, x-admin, authorization",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CABECERAS },
  });

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

const sha256 = async texto => hex(await crypto.subtle.digest("SHA-256", enc.encode(texto)));

const saltNueva = () => hex(crypto.getRandomValues(new Uint8Array(16)));

// Contraseña -> hash con PBKDF2 (la contraseña nunca se guarda en texto).
async function derivar(password, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16)));
  const clave = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERACIONES, hash: "SHA-256" }, clave, 256);
  return hex(bits);
}

// Usuario en minúsculas, sin tildes ni espacios.
const normUsuario = u => String(u || "").trim().toLowerCase()
  .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9._-]/g, "").slice(0, 30);

const perfil = f => ({ usuario: f.usuario, nombre: f.nombre, ingreso: f.ingreso, datos: JSON.parse(f.datos || "{}") });

async function esAdmin(req, env) {
  const pass = req.headers.get("x-admin") || "";
  return pass.length > 0 && (await sha256(pass)) === env.ADMIN_HASH;
}

async function usuarioDelToken(req, env) {
  const h = req.headers.get("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  const fila = await env.DB.prepare("SELECT usuario FROM sesiones WHERE token = ?").bind(token).first();
  return fila ? fila.usuario : null;
}

async function abrirSesion(env, usuario) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare("INSERT INTO sesiones (token, usuario, creado) VALUES (?, ?, ?)")
    .bind(token, usuario, Date.now()).run();
  return token;
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return json({});
    const url = new URL(req.url);
    const ruta = url.pathname;
    const metodo = req.method;

    try {
      // ---------- cuentas ----------
      if (metodo === "POST" && ruta === "/api/registro") {
        const c = await req.json();
        const usuario = normUsuario(c.usuario);
        const nombre = String(c.nombre || "").trim().slice(0, 40);
        const ingreso = parseInt(c.ingreso, 10);
        const password = String(c.password || "");
        if (usuario.length < 3) return json({ error: "El usuario tiene que tener al menos 3 letras o números." }, 400);
        if (password.length < 6) return json({ error: "La contraseña tiene que tener al menos 6 caracteres." }, 400);
        if (!nombre || !(ingreso >= 1990 && ingreso <= 2035)) return json({ error: "Revisá tu nombre y el año de ingreso." }, 400);

        const existe = await env.DB.prepare("SELECT usuario FROM usuarios WHERE usuario = ?").bind(usuario).first();
        if (existe) return json({ error: "Ese usuario ya existe. Probá con otro o entrá con tu contraseña." }, 409);

        const salt = saltNueva();
        const hash = await derivar(password, salt);
        await env.DB.prepare(
          "INSERT INTO usuarios (usuario, nombre, ingreso, salt, hash, datos, actualizado) VALUES (?, ?, ?, ?, ?, '{}', ?)"
        ).bind(usuario, nombre, ingreso, salt, hash, Date.now()).run();

        const token = await abrirSesion(env, usuario);
        return json({ token, yo: { usuario, nombre, ingreso, datos: {} } }, 201);
      }

      if (metodo === "POST" && ruta === "/api/login") {
        const c = await req.json();
        const usuario = normUsuario(c.usuario);
        const fila = await env.DB.prepare(
          "SELECT usuario, nombre, ingreso, salt, hash, datos FROM usuarios WHERE usuario = ?"
        ).bind(usuario).first();
        const ok = fila && (await derivar(String(c.password || ""), fila.salt)) === fila.hash;
        if (!ok) return json({ error: "Usuario o contraseña incorrectos." }, 401);

        const token = await abrirSesion(env, usuario);
        return json({ token, yo: perfil(fila) });
      }

      if (metodo === "POST" && ruta === "/api/logout") {
        const h = req.headers.get("authorization") || "";
        const token = h.startsWith("Bearer ") ? h.slice(7) : "";
        if (token) await env.DB.prepare("DELETE FROM sesiones WHERE token = ?").bind(token).run();
        return json({ ok: true });
      }

      if ((metodo === "GET" || metodo === "PUT") && ruta === "/api/yo") {
        const usuario = await usuarioDelToken(req, env);
        if (!usuario) return json({ error: "Tu sesión venció. Entrá de nuevo." }, 401);

        if (metodo === "GET") {
          const fila = await env.DB.prepare(
            "SELECT usuario, nombre, ingreso, datos FROM usuarios WHERE usuario = ?"
          ).bind(usuario).first();
          return fila ? json(perfil(fila)) : json({ error: "No encontramos tu cuenta." }, 404);
        }

        const c = await req.json();
        await env.DB.prepare("UPDATE usuarios SET datos = ?, actualizado = ? WHERE usuario = ?")
          .bind(JSON.stringify(c.datos || {}), Date.now(), usuario).run();
        return json({ ok: true });
      }

      // ---------- administración ----------
      if (ruta === "/api/admin/usuarios" && metodo === "GET") {
        if (!(await esAdmin(req, env))) return json({ error: "Contraseña incorrecta." }, 401);
        const { results } = await env.DB.prepare(
          "SELECT usuario, nombre, ingreso, datos FROM usuarios ORDER BY nombre"
        ).all();
        return json(results.map(perfil));
      }

      if (metodo === "DELETE" && ruta.startsWith("/api/admin/usuarios/")) {
        if (!(await esAdmin(req, env))) return json({ error: "Contraseña incorrecta." }, 401);
        const usuario = normUsuario(decodeURIComponent(ruta.split("/").pop()));
        await env.DB.prepare("DELETE FROM sesiones WHERE usuario = ?").bind(usuario).run();
        await env.DB.prepare("DELETE FROM usuarios WHERE usuario = ?").bind(usuario).run();
        return json({ ok: true });
      }

      if (metodo === "POST" && ruta === "/api/admin/demo") {
        if (!(await esAdmin(req, env))) return json({ error: "Contraseña incorrecta." }, 401);
        const c = await req.json();
        let creadas = 0;
        for (const u of (c.usuarios || []).slice(0, 20)) {
          const usuario = normUsuario(u.usuario);
          const nombre = String(u.nombre || "").trim().slice(0, 40);
          const ingreso = parseInt(u.ingreso, 10);
          if (usuario.length < 3 || !nombre || !(ingreso >= 1990 && ingreso <= 2035)) continue;
          const existe = await env.DB.prepare("SELECT usuario FROM usuarios WHERE usuario = ?").bind(usuario).first();
          if (existe) continue;
          // Contraseña aleatoria: estas cuentas de ejemplo no se usan para entrar.
          const salt = saltNueva();
          const hash = await derivar(crypto.randomUUID(), salt);
          await env.DB.prepare(
            "INSERT INTO usuarios (usuario, nombre, ingreso, salt, hash, datos, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(usuario, nombre, ingreso, salt, hash, JSON.stringify(u.datos || {}), Date.now()).run();
          creadas++;
        }
        return json({ creadas });
      }

      return json({ error: "No encontrado." }, 404);
    } catch (e) {
      return json({ error: "Error del servidor." }, 500);
    }
  },
};
