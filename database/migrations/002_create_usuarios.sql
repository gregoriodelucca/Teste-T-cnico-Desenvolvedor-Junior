-- Usuários do sistema (login)
-- papel: 'admin' pode excluir animais; 'funcionario' cadastra e edita
CREATE TABLE IF NOT EXISTS usuarios (
  id         INTEGER  PRIMARY KEY AUTOINCREMENT,
  nome       TEXT     NOT NULL,
  email      TEXT     NOT NULL UNIQUE,
  senha_hash TEXT     NOT NULL,
  papel      TEXT     NOT NULL CHECK (papel IN ('admin', 'funcionario')),
  criado_em  DATETIME DEFAULT CURRENT_TIMESTAMP
);
