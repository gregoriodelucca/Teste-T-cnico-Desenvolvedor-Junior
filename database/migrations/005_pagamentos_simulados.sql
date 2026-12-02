-- Cobranças simuladas dos planos. Não há cobrança real: o status muda quando alguém "simula" o pagamento.
CREATE TABLE pagamentos_simulados (
  id        INTEGER  PRIMARY KEY AUTOINCREMENT,
  token     TEXT     NOT NULL UNIQUE,
  plano     TEXT     NOT NULL CHECK (plano IN ('basico', 'profissional', 'premium')),
  valor     REAL     NOT NULL,
  status    TEXT     NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago')),
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);
