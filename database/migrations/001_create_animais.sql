-- Tabela de animais
CREATE TABLE IF NOT EXISTS animais (
  id         INTEGER  PRIMARY KEY AUTOINCREMENT,      -- identificador único
  nome       TEXT     NOT NULL,
  tutor      TEXT     NOT NULL,
  raca       TEXT,
  idade      INTEGER  CHECK (idade IS NULL OR idade BETWEEN 0 AND 100),
  porte      TEXT     NOT NULL CHECK (porte IN ('Pequeno', 'Médio', 'Grande')),
  telefone   TEXT,
  especie    TEXT     NOT NULL,
  peso       REAL,
  criado_em  DATETIME DEFAULT CURRENT_TIMESTAMP
);
