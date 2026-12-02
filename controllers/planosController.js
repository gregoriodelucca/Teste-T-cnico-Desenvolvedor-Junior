const crypto = require('crypto');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const Pagamento = require('../models/Pagamento');
const { t } = require('../i18n');

// Planos mensais em reais. Os textos ficam nos arquivos de idioma (planos.*)
const PLANOS = [
  { id: 'basico', valor: 39, destaque: false, recursos: ['cadastro', 'busca', 'saude'] },
  { id: 'profissional', valor: 120, destaque: true, recursos: ['cadastro', 'busca', 'saude', 'equipe', 'backup'] },
  { id: 'premium', valor: 300, destaque: false, recursos: ['cadastro', 'busca', 'saude', 'equipe', 'backup', 'suporte'] },
];

const METODOS = [
  { id: 'pix', icone: 'bi-qr-code' },
  { id: 'cartao', icone: 'bi-credit-card-fill' },
  { id: 'debito', icone: 'bi-credit-card-2-back-fill' },
  { id: 'boleto', icone: 'bi-upc-scan' },
];
const PARCELAS = [1, 2, 3, 6, 12];
const DIAS_VENCIMENTO_BOLETO = 3;

const porId = (id) => PLANOS.find((p) => p.id === id);
const idiomaDoNumero = (idioma) => (idioma === 'en' ? 'en-US' : idioma === 'es' ? 'es-ES' : 'pt-BR');

const formatarValor = (valor, idioma) => new Intl.NumberFormat(idiomaDoNumero(idioma), {
  style: 'currency', currency: 'BRL',
}).format(valor);

// Nome, valor e recursos do plano já traduzidos para o idioma do usuário
function apresentar(plano, idioma) {
  return {
    ...plano,
    nome: t(`planos.nome.${plano.id}`, idioma),
    valorFormatado: formatarValor(plano.valor, idioma),
    recursosTexto: plano.recursos.map((r) => t(`planos.recurso.${r}`, idioma)),
  };
}

// Data de hoje no fuso de São Paulo somada a alguns dias (AAAA-MM-DD)
function dataMaisDias(dias) {
  const hoje = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const [a, m, d] = hoje.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

const dataBr = (iso) => {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
};

// Linha digitável fictícia no formato de boleto (47 dígitos), apenas para a simulação
function gerarLinhaDigitavel() {
  let d = '';
  for (let i = 0; i < 47; i++) d += crypto.randomInt(0, 10);
  return `${d.slice(0, 5)}.${d.slice(5, 10)} ${d.slice(10, 15)}.${d.slice(15, 21)} ${d.slice(21, 26)}.${d.slice(26, 32)} ${d.slice(32, 33)} ${d.slice(33)}`;
}

const naoEncontrado = (res, idioma) => res.status(404).render('not-found', {
  title: t('titulo.paginaNaoEncontrada', idioma),
});

// GET /planos — escolha do plano
function listar(req, res) {
  res.render('planos/lista', {
    activePage: 'planos',
    title: t('planos.titulo', res.locals.idioma),
    planos: PLANOS.map((p) => apresentar(p, res.locals.idioma)),
  });
}

// POST /planos/:id/pagamento — cria a cobrança simulada e abre a página de pagamento
async function criarPagamento(req, res) {
  const plano = porId(req.params.id);
  if (!plano) return naoEncontrado(res, res.locals.idioma);

  const token = crypto.randomBytes(12).toString('hex');
  await Pagamento.criar({ token, plano: plano.id, valor: plano.valor });
  res.redirect(`/pagamento/${token}`);
}

// Monta o que a página precisa: forma escolhida, parcelas, boleto e QR code
async function montarPagina(req, res, pagamento, extras = {}) {
  const idioma = res.locals.idioma;
  const plano = porId(pagamento.plano);
  const metodo = pagamento.metodo || 'pix';
  const link = `${req.protocol}://${req.get('host')}/pagamento/${pagamento.token}`;
  const qrcode = await QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#3b2a7a', light: '#ffffff' } });

  const valorParcela = pagamento.valor / (pagamento.parcelas || 1);
  const opcoesParcelas = PARCELAS.map((n) => ({
    valor: n,
    selecionado: n === (pagamento.parcelas || 1),
    texto: t('planos.parcela', idioma, {
      n, valor: formatarValor(pagamento.valor / n, idioma),
    }),
  }));

  res.render('planos/pagamento', {
    activePage: 'planos',
    title: t('planos.pagamentoTitulo', idioma),
    pagamento,
    plano: apresentar(plano, idioma),
    valorFormatado: formatarValor(pagamento.valor, idioma),
    valorParcelaFormatado: formatarValor(valorParcela, idioma),
    metodos: METODOS.map((m) => ({ ...m, ativo: m.id === metodo, nome: t(`planos.metodo.${m.id}`, idioma) })),
    metodo,
    eh: { pix: metodo === 'pix', cartao: metodo === 'cartao', debito: metodo === 'debito', boleto: metodo === 'boleto' },
    opcoesParcelas,
    pago: pagamento.status === 'pago',
    link,
    qrcode,
    vencimentoBr: pagamento.vencimento ? dataBr(pagamento.vencimento) : null,
    linha: pagamento.linha_digitavel,
    msg: req.query.msg,
    ...extras,
  });
}

// GET /pagamento/:token — mostra a cobrança simulada
async function mostrarPagamento(req, res) {
  const pagamento = await Pagamento.findByToken(req.params.token);
  if (!pagamento) return naoEncontrado(res, res.locals.idioma);
  return montarPagina(req, res, pagamento);
}

// POST /pagamento/:token/metodo — escolhe a forma de pagamento (pix, cartão, débito ou boleto)
async function escolherMetodo(req, res) {
  const pagamento = await Pagamento.findByToken(req.params.token);
  if (!pagamento) return naoEncontrado(res, res.locals.idioma);
  if (pagamento.status === 'pago') return res.redirect(`/pagamento/${pagamento.token}`);

  const metodo = String(req.body.metodo || '');
  if (!METODOS.some((m) => m.id === metodo)) return res.redirect(`/pagamento/${pagamento.token}`);

  const parcelasEnviadas = Number(req.body.parcelas);
  const parcelas = metodo === 'cartao'
    ? (PARCELAS.includes(parcelasEnviadas) ? parcelasEnviadas : (pagamento.parcelas || 1))
    : 1;
  // O boleto gerado guarda a mesma linha e vencimento, mesmo que a forma seja trocada depois
  const vencimento = pagamento.vencimento || (metodo === 'boleto' ? dataMaisDias(DIAS_VENCIMENTO_BOLETO) : null);
  const linha = pagamento.linha_digitavel || (metodo === 'boleto' ? gerarLinhaDigitavel() : null);

  await Pagamento.definirMetodo(pagamento.token, { metodo, parcelas, vencimento, linha });
  res.redirect(`/pagamento/${pagamento.token}`);
}

// POST /pagamento/:token/simular — marca a cobrança como paga (apenas simulação)
async function simularPagamento(req, res) {
  const pagamento = await Pagamento.findByToken(req.params.token);
  if (!pagamento) return naoEncontrado(res, res.locals.idioma);

  await Pagamento.marcarPago(pagamento.token);
  res.redirect(`/pagamento/${pagamento.token}?msg=${encodeURIComponent(t('planos.simulado', res.locals.idioma))}`);
}

// GET /pagamento/:token/boleto.pdf — boleto de simulação em PDF
async function boletoPdf(req, res) {
  const pagamento = await Pagamento.findByToken(req.params.token);
  if (!pagamento) return naoEncontrado(res, res.locals.idioma);
  if (pagamento.metodo !== 'boleto') return res.redirect(`/pagamento/${pagamento.token}`);

  const idioma = res.locals.idioma;
  const plano = apresentar(porId(pagamento.plano), idioma);
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="boleto-simulado-${pagamento.token}.pdf"`);
  doc.pipe(res);

  doc.fillColor('#b02a37').fontSize(10)
    .text('SIMULAÇÃO: este documento não é um boleto bancário e não gera cobrança real.', { align: 'center' });
  doc.moveDown(1.5);
  doc.fillColor('#2b2140').fontSize(22).text('PetHouse · Boleto de simulação');
  doc.moveDown(1);

  const linhas = [
    ['Beneficiário', 'PetHouse (sistema de demonstração)'],
    ['Plano', plano.nome],
    ['Valor', formatarValor(pagamento.valor, 'pt')],
    ['Vencimento', dataBr(pagamento.vencimento)],
    ['Referência', pagamento.token],
  ];
  doc.fontSize(12);
  for (const [rotulo, valor] of linhas) {
    doc.font('Helvetica-Bold').text(`${rotulo}: `, { continued: true }).font('Helvetica').text(valor);
  }

  doc.moveDown(1.5);
  doc.font('Helvetica-Bold').text('Linha digitável (simulação)');
  doc.font('Courier-Bold').fontSize(14).text(pagamento.linha_digitavel);

  // Código de barras fictício só para a aparência do documento
  doc.moveDown(2);
  const x0 = 50;
  const y0 = doc.y;
  let x = x0;
  while (x < 545) {
    const largura = crypto.randomInt(1, 4);
    doc.rect(x, y0, largura, 70).fill('#2b2140');
    x += largura + crypto.randomInt(1, 4);
  }
  doc.fillColor('#2b2140');
  doc.y = y0 + 85;
  doc.font('Helvetica').fontSize(9).fillColor('#6b6880')
    .text('Documento gerado para demonstração. Os dados e o código de barras não são válidos.');

  doc.end();
}

module.exports = {
  PLANOS, METODOS, listar, criarPagamento, mostrarPagamento, escolherMetodo, simularPagamento, boletoPdf,
};
