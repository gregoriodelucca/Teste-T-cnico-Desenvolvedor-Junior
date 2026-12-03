// Endereço fictício para a simulação de localização na lista de animais.
// Não vem do banco: é escolhido pelo id do animal, então é sempre o mesmo para o mesmo animal.
// Os nomes são genéricos e não correspondem a pessoas ou imóveis reais.
const RUAS = [
  'Rua das Acácias', 'Avenida dos Ipês', 'Rua Alfa', 'Alameda das Palmeiras',
  'Rua dos Girassóis', 'Avenida Beta', 'Rua do Cruzeiro', 'Travessa das Hortênsias',
];
const BAIRROS = ['Jardim Exemplo', 'Vila Modelo', 'Parque Teste', 'Centro Simulado'];

function enderecoSimulado(id) {
  const n = Math.abs(Number(id) || 0);
  const rua = RUAS[n % RUAS.length];
  const numero = 10 + ((n * 37) % 490);
  const bairro = BAIRROS[(n * 7) % BAIRROS.length];
  return `${rua}, ${numero} · ${bairro}`;
}

module.exports = { enderecoSimulado };
