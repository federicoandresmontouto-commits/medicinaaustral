-- Cuentas: una fila por persona. La contraseña se guarda como hash (salt + PBKDF2).
CREATE TABLE IF NOT EXISTS usuarios (
  usuario     TEXT PRIMARY KEY,
  nombre      TEXT NOT NULL,
  ingreso     INTEGER NOT NULL,
  salt        TEXT NOT NULL,
  hash        TEXT NOT NULL,
  datos       TEXT NOT NULL DEFAULT '{}',
  actualizado INTEGER
);

-- Sesiones: un token por inicio de sesión.
CREATE TABLE IF NOT EXISTS sesiones (
  token   TEXT PRIMARY KEY,
  usuario TEXT NOT NULL,
  creado  INTEGER
);
