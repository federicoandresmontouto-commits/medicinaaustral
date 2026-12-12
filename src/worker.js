// Worker de Cloudflare: sirve la página y guarda las notas de cada alumno en KV.
// Cada alumno entra con nombre, apellido y PIN de 4 números. El administrador entra con ADMIN_CLAVE.

const enc = new TextEncoder();

// Cantidad de materias por año, igual que el plan que usa la página.
const MATERIAS_POR_ANIO = [9, 9, 7, 12, 15, 4];
const ESTADOS = new Set(["pendiente", "cursando", "aprobada"]);

function normalizar(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function claveAlumno(nombre, apellido) {
  return "alumno:" + normalizar(nombre) + "|" + normalizar(apellido);
}

function nombreValido(s) {
  const n = normalizar(s);
  return n.length >= 2 && n.length <= 40;
}

function pinValido(p) {
  return /^\d{4}$/.test(String(p || ""));
}

async function hashPin(pin, salt) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(salt + ":" + pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Comparación que no se corta al primer caracter distinto.
function igual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// Solo guarda lo que la página puede mandar: ids de materias válidos, estados, notas de 1 a 10.
function sanear(subs) {
  if (!subs || typeof subs !== "object" || Array.isArray(subs)) return null;
  const limpio = {};
  for (let anio = 1; anio <= MATERIAS_POR_ANIO.length; anio++) {
    for (let i = 1; i <= MATERIAS_POR_ANIO[anio - 1]; i++) {
      const id = "a" + anio + "-" + i;
      const s = subs[id];
      if (!s || typeof s !== "object") continue;
      const estado = ESTADOS.has(s.estado) ? s.estado : "pendiente";
      const nota = Number.isInteger(s.nota) && s.nota >= 1 && s.nota <= 10 ? s.nota : null;
      const cuat = [0, 1, 2].includes(s.cuat) ? s.cuat : 0;
      const nombre = typeof s.nombre === "string" && s.nombre.trim() ? s.nombre.trim().slice(0, 80) : null;
      limpio[id] = { estado, nota, cuat, nombre };
    }
  }
  return limpio;
}

async function verificar(env, body) {
  if (!nombreValido(body.nombre) || !nombreValido(body.apellido)) {
    return { error: "Poné tu nombre y tu apellido.", status: 400 };
  }
  if (!pinValido(body.pin)) {
    return { error: "El PIN tiene que ser de 4 números.", status: 400 };
  }
  const k = claveAlumno(body.nombre, body.apellido);
  const reg = await env.ALUMNOS.get(k, "json");
  return { k, reg };
}

async function entrar(body, env) {
  const v = await verificar(env, body);
  if (v.error) return json({ error: v.error }, v.status);

  if (!v.reg) {
    // Primera vez: se crea el alumno con el PIN elegido.
    const salt = crypto.randomUUID();
    const nombreCompleto = body.nombre.trim() + " " + body.apellido.trim();
    const nuevo = {
      nombre: nombreCompleto,
      salt,
      pinHash: await hashPin(body.pin, salt),
      subs: null,
      actualizado: null,
    };
    await env.ALUMNOS.put(v.k, JSON.stringify(nuevo));
    return json({ nuevo: true, nombre: nuevo.nombre, subs: null });
  }

  if (!igual(await hashPin(body.pin, v.reg.salt), v.reg.pinHash)) {
    return json({ error: "PIN incorrecto." }, 401);
  }
  return json({ nuevo: false, nombre: v.reg.nombre, subs: v.reg.subs || null });
}

async function guardar(body, env) {
  const v = await verificar(env, body);
  if (v.error) return json({ error: v.error }, v.status);
  if (!v.reg) return json({ error: "Primero tenés que entrar." }, 401);
  if (!igual(await hashPin(body.pin, v.reg.salt), v.reg.pinHash)) {
    return json({ error: "PIN incorrecto." }, 401);
  }
  const subs = sanear(body.subs);
  if (!subs) return json({ error: "Datos inválidos." }, 400);
  v.reg.subs = subs;
  v.reg.actualizado = new Date().toISOString();
  await env.ALUMNOS.put(v.k, JSON.stringify(v.reg));
  return json({ ok: true, actualizado: v.reg.actualizado });
}

async function listar(body, env) {
  if (!env.ADMIN_CLAVE || !igual(String(body.clave || ""), String(env.ADMIN_CLAVE))) {
    return json({ error: "Clave incorrecta." }, 401);
  }
  const alumnos = [];
  let cursor;
  do {
    const res = await env.ALUMNOS.list({ prefix: "alumno:", cursor });
    for (const k of res.keys) {
      const reg = await env.ALUMNOS.get(k.name, "json");
      if (reg) alumnos.push({ k: k.name, nombre: reg.nombre, subs: reg.subs || {}, actualizado: reg.actualizado });
    }
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);
  return json({ alumnos });
}

// Borra una cuenta (sus notas y su PIN). Solo el administrador puede hacerlo.
async function borrar(body, env) {
  if (!env.ADMIN_CLAVE || !igual(String(body.clave || ""), String(env.ADMIN_CLAVE))) {
    return json({ error: "Clave incorrecta." }, 401);
  }
  const k = String(body.k || "");
  if (!k.startsWith("alumno:")) return json({ error: "Cuenta inválida." }, 400);
  const reg = await env.ALUMNOS.get(k, "json");
  if (!reg) return json({ error: "Esa cuenta ya no existe." }, 404);
  await env.ALUMNOS.delete(k);
  return json({ ok: true });
}

async function api(request, env, url) {
  if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  if (!body || typeof body !== "object") return json({ error: "Datos inválidos." }, 400);

  if (url.pathname === "/api/alumno/entrar") return entrar(body, env);
  if (url.pathname === "/api/alumno/guardar") return guardar(body, env);
  if (url.pathname === "/api/admin/listar") return listar(body, env);
  if (url.pathname === "/api/admin/borrar") return borrar(body, env);
  return json({ error: "No existe." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return api(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
