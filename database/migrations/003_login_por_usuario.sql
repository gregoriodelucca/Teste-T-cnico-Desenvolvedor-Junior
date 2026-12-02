-- Login por nome de usuário (ex.: "gregorio"). O e-mail passa a ser opcional.
-- SQLite não altera restrições de coluna, então a tabela é recriada com os dados preservados.
CREATE TABLE usuarios_novo (
  id         INTEGER  PRIMARY KEY AUTOINCREMENT,
  nome       TEXT     NOT NULL,
  login      TEXT     UNIQUE,
  email      TEXT     UNIQUE,
  senha_hash TEXT     NOT NULL,
  papel      TEXT     NOT NULL CHECK (papel IN ('admin', 'funcionario')),
  criado_em  DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO usuarios_novo (id, nome, login, email, senha_hash, papel, criado_em)
  SELECT id, nome, email, email, senha_hash, papel, criado_em FROM usuarios;

DROP TABLE usuarios;
ALTER TABLE usuarios_novo RENAME TO usuarios;
