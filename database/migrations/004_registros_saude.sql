-- Registros de saúde do animal: vacinas (com validade), consultas e pesos ao longo do tempo.
-- Datas são guardadas no formato AAAA-MM-DD. Ao excluir o animal, os registros são removidos junto.
CREATE TABLE registros_saude (
  id        INTEGER  PRIMARY KEY AUTOINCREMENT,
  animal_id INTEGER  NOT NULL REFERENCES animais(id) ON DELETE CASCADE,
  tipo      TEXT     NOT NULL CHECK (tipo IN ('vacina', 'consulta', 'peso')),
  data      TEXT     NOT NULL,
  descricao TEXT     NOT NULL,
  validade  TEXT,
  peso      REAL,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_registros_saude_animal ON registros_saude (animal_id, data);
