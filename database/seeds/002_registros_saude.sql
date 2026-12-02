-- Registros de saúde fictícios para os animais de exemplo
INSERT INTO registros_saude (animal_id, tipo, data, descricao, validade, peso) VALUES
  ((SELECT id FROM animais WHERE nome = 'Thor'), 'vacina',   '2026-01-10', 'V10 (polivalente)',   '2027-01-10', NULL),
  ((SELECT id FROM animais WHERE nome = 'Thor'), 'vacina',   '2025-03-02', 'Antirrábica',         '2026-03-02', NULL),
  ((SELECT id FROM animais WHERE nome = 'Thor'), 'consulta', '2026-02-18', 'Check-up anual',      NULL,         NULL),
  ((SELECT id FROM animais WHERE nome = 'Thor'), 'peso',     '2025-06-01', 'Pesagem',              NULL,         32.4),
  ((SELECT id FROM animais WHERE nome = 'Thor'), 'peso',     '2026-01-10', 'Pesagem',              NULL,         34.0),
  ((SELECT id FROM animais WHERE nome = 'Mia'),  'vacina',   '2026-04-15', 'V4 (felina)',          '2027-04-15', NULL),
  ((SELECT id FROM animais WHERE nome = 'Mia'),  'peso',     '2026-04-15', 'Pesagem',              NULL,         4.2),
  ((SELECT id FROM animais WHERE nome = 'Bidu'), 'vacina',   '2026-12-20', 'Antirrábica',         '2027-12-20', NULL),
  ((SELECT id FROM animais WHERE nome = 'Bidu'), 'consulta', '2026-09-05', 'Vacina em atraso',     NULL,         NULL);
