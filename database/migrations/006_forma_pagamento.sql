-- Forma de pagamento escolhida na cobrança simulada, com parcelas e dados do boleto simulado
ALTER TABLE pagamentos_simulados ADD COLUMN metodo TEXT;
ALTER TABLE pagamentos_simulados ADD COLUMN parcelas INTEGER NOT NULL DEFAULT 1;
ALTER TABLE pagamentos_simulados ADD COLUMN vencimento TEXT;
ALTER TABLE pagamentos_simulados ADD COLUMN linha_digitavel TEXT;
