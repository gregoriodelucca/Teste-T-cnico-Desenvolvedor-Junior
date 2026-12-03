const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');
const crypto = require('crypto');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const db = require('./database');
const Usuario = require('./models/Usuario');
const indexRoutes = require('./routes');
const animaisRoutes = require('./routes/animais');
const planosRoutes = require('./routes/planos');
const perfilRoutes = require('./routes/perfil');
const authRoutes = require('./routes/auth');
const { exigirLogin, disponibilizarUsuario } = require('./middleware/auth');
const { protegerCsrf } = require('./middleware/csrf');
const { preferencias } = require('./middleware/preferencias');
const { t } = require('./i18n');
const { enderecoSimulado } = require('./utils/endereco-simulado');

const app = express();
const PORT = process.env.PORT || 3000;

// Atrás de um proxy (ex.: Vercel), o IP real do cliente vem no cabeçalho X-Forwarded-For.
// Só confie nele quando houver um proxy de fato; fora dele, qualquer cliente poderia forjar o IP.
if (process.env.VERCEL) app.set('trust proxy', 1);

// Segredo da sessão. Sem SESSION_SECRET, gera um aleatório: as sessões caem ao reiniciar.
let SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('Aviso: SESSION_SECRET não definido. Logins serão perdidos ao reiniciar o servidor.');
}

// Motor de templates: Handlebars
app.engine('handlebars', engine({
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views', 'layouts'),
  partialsDir: path.join(__dirname, 'views', 'partials'),
  helpers: {
    eq: (a, b) => a === b,
    // Endereço fictício da simulação de localização (lista de animais)
    enderecoSimulado,
    // Texto traduzido no idioma do usuário: {{t "chave"}} ou {{t "chave" nome=valor}}
    t: (chave, opcoes) => t(chave, opcoes.data?.root?.idioma, opcoes.hash),
    // Valor traduzido (espécie, porte): {{tv "porte" porte}}; sem tradução, mostra o próprio valor
    tv: (categoria, valor, opcoes) => {
      const chave = `${categoria}.${valor}`;
      const texto = t(chave, opcoes.data?.root?.idioma);
      return texto === chave ? valor : texto;
    },
    // Primeira letra do texto, em maiúscula (para avatares sem foto)
    inicial: (texto) => String(texto || '').trim().charAt(0).toUpperCase(),
    // Texto sem acento e em minúsculo (para classes CSS, ex.: "Médio" -> "medio")
    slug: (texto) => String(texto || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(),
  },
}));
app.set('view engine', 'handlebars');
app.set('views', path.join(__dirname, 'views'));

// Arquivos estáticos (CSS, JS, imagens)
app.use(express.static(path.join(__dirname, 'public')));

// Bibliotecas instaladas via npm (funcionam sem internet)
const NODE_MODULES = path.join(__dirname, 'node_modules');
app.use('/vendor/bootstrap', express.static(path.join(NODE_MODULES, 'bootstrap', 'dist')));
app.use('/vendor/bootstrap-icons', express.static(path.join(NODE_MODULES, 'bootstrap-icons')));
app.use('/vendor/htmx', express.static(path.join(NODE_MODULES, 'htmx.org', 'dist')));
app.use('/vendor/inter', express.static(path.join(NODE_MODULES, '@fontsource', 'inter', 'files')));
app.use('/vendor/nunito', express.static(path.join(NODE_MODULES, '@fontsource', 'nunito', 'files')));

// Leitura de formulários e JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Sessão (login). Cookie só do lado do servidor (httpOnly).
app.use(session({
  name: 'pethouse.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000, // 8 horas
    secure: process.env.SESSION_SECURE === 'true', // ative atrás de HTTPS
  },
}));
app.use(preferencias);
app.use(disponibilizarUsuario);
app.use(protegerCsrf);

// Login e logout ficam abertos; todo o resto exige usuário logado
app.use('/', authRoutes);
app.use(exigirLogin);

// Rotas
app.use('/', indexRoutes);
app.use('/animais', animaisRoutes);
app.use('/', planosRoutes);
app.use('/', perfilRoutes);

// Página não encontrada
app.use((req, res) => {
  res.status(404).render('not-found', { title: t('titulo.paginaNaoEncontrada', res.locals.idioma) });
});

// Erros inesperados (inclusive falhas do banco): registra no log e mostra página amigável
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).render('erro', {
    title: t('titulo.erroInterno', res.locals.idioma),
    mensagem: t('erro.generico', res.locals.idioma),
  });
});

// Prepara o banco. Na Vercel (sem disco persistente) o banco é recriado a cada inicialização:
// aplica as migrations, insere os dados de exemplo e cria o administrador de ADMIN_LOGIN/ADMIN_PASSWORD.
const pronto = db.init().then(async () => {
  if (!process.env.VERCEL) return;
  await db.seed();
  const login = process.env.ADMIN_LOGIN;
  const senha = process.env.ADMIN_PASSWORD;
  if (login && senha && !(await Usuario.findByLogin(login))) {
    await Usuario.create({ nome: login, login, senhaHash: await bcrypt.hash(senha, 10), papel: 'admin' });
  }
});

// Sobe o servidor só quando o arquivo é executado direto (npm start); na Vercel quem chama é api/index.js
if (require.main === module) {
  pronto
    .then(() => {
      app.listen(PORT, () => {
        console.log(`PetHouse rodando em http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Falha ao preparar o banco de dados:', err);
      process.exit(1);
    });
}

module.exports = { app, pronto };
