/**
 * GeoEstudos — robô do aplicativo
 * Prof. Haroldo Matos · Geografia · Rede Municipal de São Luís
 *
 * O que este robô faz, a cada 5 minutos (e na hora, quando você edita as planilhas ou as agendas):
 *  1. Lê os resumos (Google Docs) em App Geografia › Nº ano › Unidade N.
 *  2. Lê as planilhas "Configurações", "Mensagens de incentivo" e "Conteúdo".
 *  3. Lê as agendas "Geografia 71", "Geografia 72"... (datas de entrega e atividades).
 *  4. Junta tudo num arquivo de dados que o aplicativo baixa.
 *
 * Funções que você pode rodar pelo menu ▶ Executar:
 *  - instalar ......... liga a atualização automática e faz a primeira leitura (rode de novo sempre que colar um código novo).
 *  - atualizar ........ atualiza o app na hora (ex.: depois de publicar um resumo).
 *  - verificar ........ mostra no registro um resumo do que o app está recebendo.
 *  - testarAviso ...... manda um aviso de teste para os celulares que ativaram os avisos.
 *
 * Vídeos, áudios e links: cole o endereço sozinho numa linha do Doc (YouTube vira player no app).
 * Imagens: cole a imagem no Doc normalmente; o robô publica uma cópia para o app mostrar.
 *
 * Temas Transversais: pasta "Temas Transversais" dentro da unidade, com Docs "1 Título" (a aula)
 * e, se a atividade for no próprio app, "1 Atividade". O link do formulário vai na aba "Temas Transversais".
 *
 * Não é preciso mexer no código. Tudo o que muda no dia a dia fica nas planilhas, nos Docs e nas agendas.
 */

const VERSAO_ROBO = '2026-12-07 · treino lê Docs criados fora do editor v38';

const GEO = {
  PASTA_APP: '1518J7jjnHF7idCCQp0FY9-uzzJCMHDSq',              // pasta "App Geografia"
  PLANILHA_CONFIG: '1NhIqN5p2rL720MS5IojsCBcB7zKQp2kX42MJxw0GncI', // "Configurações do App Geografia"
  PLANILHA_MENSAGENS: '1a9ADFpfGiAhX45623F3sS_DK-ahTw4e6THGYbTcbrZI', // "Mensagens de incentivo do App Geografia"
  PLANILHA_CONTEUDO: '1hace3ObeUvmrF95-1KEZW7ihwRhmUzLrjcxm-xdjxJ8', // "Conteúdo do App Geografia"
  ARQUIVO_DADOS: 'GeoEstudos - dados do app (não apagar).json',
  PREFIXO_AGENDA: 'Geografia ',   // agendas chamadas "Geografia 71", "Geografia 72"...
  FUSO: 'America/Fortaleza',
  DIAS_ANTES: 60,                 // a agenda do app mostra eventos de até 60 dias atrás...
  DIAS_DEPOIS: 300,               // ...até 300 dias à frente
  MINUTOS: 5,
  AVISOS_DIAS: 21,                // avisos de novidade ficam visíveis por 21 dias
  AVISOS_MAX: 80
};

/* ------------------------------------------------------------------ */
/* Endereço público: o app chama este endereço para baixar os dados.   */
/* ------------------------------------------------------------------ */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.inscrever !== undefined) {
    // Inscrição de avisos pelo mesmo caminho que baixa os dados (mais confiável no celular)
    let b = {};
    try { b = JSON.parse(p.inscrever); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(processarInscricao_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.duvida !== undefined) {
    let b = {};
    try { b = JSON.parse(p.duvida); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(receberDuvida_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.avaliacao !== undefined) {
    let b = {};
    try { b = JSON.parse(p.avaliacao); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(receberAvaliacao_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.gabarito !== undefined) {
    let b = {};
    try { b = JSON.parse(p.gabarito); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(gabaritoDepoisDoPrazo_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.avalcheck !== undefined) {
    let b = {};
    try { b = JSON.parse(p.avalcheck); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(conferirAvaliacao_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.prof !== undefined) {
    let b = {};
    try { b = JSON.parse(p.prof); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(entrarProfessor_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.profaviso !== undefined) {
    // Painel do professor: escrever, listar e tirar do ar avisos do Mural (sem abrir a planilha)
    let b = {};
    try { b = JSON.parse(p.profaviso); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(avisoProfessor_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.profpainel !== undefined) {
    // Painel do professor: agenda, notas das avaliativas, rascunhos e ajustes
    let b = {};
    try { b = JSON.parse(p.profpainel); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(painelAcao_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.profrasc !== undefined) {
    // Rascunhos de resumos e aulas: só para o professor (não estão nos dados públicos)
    if (!tokenValido_(String(p.profrasc))) return ContentService.createTextOutput(JSON.stringify({ ok: false, sair: true })).setMimeType(ContentService.MimeType.JSON);
    const fr = arquivoRascunhos_();
    const txtR = fr ? fr.getBlob().getDataAsString('UTF-8') : '{"itens":[]}';
    return ContentService.createTextOutput('{"ok":true,' + txtR.trim().replace(/^\{/, '')).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.profduvida !== undefined) {
    // Painel do professor: ler e responder as dúvidas dos alunos
    let b = {};
    try { b = JSON.parse(p.profduvida); } catch (err) {}
    return ContentService.createTextOutput(JSON.stringify(duvidaProfessor_(b))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.profdados !== undefined) {
    return ContentService.createTextOutput(JSON.stringify(dadosProfessor_(String(p.profdados)))).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.robo !== undefined) {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, versao: VERSAO_ROBO })).setMimeType(ContentService.MimeType.JSON);
  }
  let txt = lerCache_();
  if (!txt) {
    const f = arquivoDados_();
    if (f) txt = f.getBlob().getDataAsString('UTF-8');
    else {
      const d = atualizar();
      txt = d ? JSON.stringify(d) : '{}';
    }
    guardarCache_(txt);
  }
  if (p.ver !== undefined) return paginaStatus_(JSON.parse(txt));
  if (p.avisos !== undefined) {
    // Pedido do celular ao receber um aviso: devolve só as notificações recentes (arquivo pequeno)
    let n = [];
    try { n = JSON.parse(txt).notificacoes || []; } catch (err) {}
    if (p.prof && tokenValido_(String(p.prof))) { try { n = n.concat(JSON.parse(PropertiesService.getScriptProperties().getProperty('profNotifs') || '[]')); } catch (err) {} }
    return ContentService.createTextOutput(JSON.stringify({ notificacoes: n })).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}

/** O app chama aqui para ligar ou desligar os avisos de um celular (sem nome nem dado pessoal do aluno). */
function doPost(e) {
  let b = {};
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  const res = b.acao === 'duvida' ? receberDuvida_(b) : b.acao === 'avaliacao' ? receberAvaliacao_(b) : b.acao === 'avalcheck' ? conferirAvaliacao_(b) : processarInscricao_(b);
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function processarInscricao_(b) {
  try {
    const ep = String((b.sub && b.sub.endpoint) || b.endpoint || '');
    if (!enderecoValido_(ep)) return { ok: false, erro: 'endereço inválido' };
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (b.acao === 'remover') { removerInscricoes_([ep]); return { ok: true }; }
      const conf = lerConfig_();
      const validas = [].concat.apply([], Object.keys(conf.turmas).map(k => conf.turmas[k]));
      // Um celular pode receber avisos de várias turmas (celular compartilhado)
      const turmas = [].concat(b.turmas || b.turma || []).map(String).filter(t => validas.indexOf(t) >= 0 || (t === 'PROF' && tokenValido_(b.prof)));
      if (!turmas.length) return { ok: false, erro: 'turma inválida' };
      salvarInscricao_(ep, turmas.join('; '));
      return { ok: true, versao: VERSAO_ROBO };
    } finally { lock.releaseLock(); }
  } catch (err) {
    return { ok: false, erro: String(err) };
  }
}

/* ------------------------------------------------------------------ */
/* Instalação e atualização                                             */
/* ------------------------------------------------------------------ */
function instalar() {
  const nossas = ['atualizar', 'atualizarAgendado', 'aoMudarAlgo'];
  ScriptApp.getProjectTriggers().forEach(t => {
    if (nossas.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  // 1) A cada 5 minutos (pega Docs novos ou editados)
  ScriptApp.newTrigger('atualizarAgendado').timeBased().everyMinutes(GEO.MINUTOS).create();
  // 2) Na hora, quando você edita uma das planilhas
  [GEO.PLANILHA_CONFIG, GEO.PLANILHA_MENSAGENS, GEO.PLANILHA_CONTEUDO, planilhaDuvidas_().getParent().getId()].forEach(id => {
    ScriptApp.newTrigger('aoMudarAlgo').forSpreadsheet(id).onEdit().create();
  });
  // 3) Na hora, quando você cria ou muda um evento nas agendas das turmas
  let agendas = 0;
  CalendarApp.getAllCalendars().forEach(c => {
    if (c.getName().indexOf(GEO.PREFIXO_AGENDA) === 0) {
      ScriptApp.newTrigger('aoMudarAlgo').forUserCalendar(c.getId()).onEventUpdated().create();
      agendas++;
    }
  });
  try { ScriptApp.newTrigger('aoMudarAlgo').forUserCalendar(agendaProf_().getId()).onEventUpdated().create(); } catch (e) { Logger.log('Agenda do professor: ' + e); }
  chavesAvisos_();
  planilhaInscricoes_();
  prepararAbaTemas_();
  prepararConfigDuvidas_();
  abaMural_();
  abaDia_();
  abaAlunos_();
  prepararAbaPeriodos_();
  prepararConfigProfessor_();
  const d = atualizar();
  Logger.log('Atualização automática ligada: a cada ' + GEO.MINUTOS + ' minutos, e na hora quando você edita as planilhas ou as ' + agendas + ' agendas.');
  Logger.log(resumoTexto_(d));
}

/** Rodado a cada 5 minutos. De madrugada (0h às 6h) descansa, para poupar a cota do Google. */
function atualizarAgendado() {
  const h = parseInt(Utilities.formatDate(new Date(), GEO.FUSO, 'H'), 10);
  if (h < 6) return;
  atualizar();
}

/** Rodado quando uma planilha ou agenda muda. Espera alguns segundos para juntar várias edições seguidas. */
function aoMudarAlgo() {
  const props = PropertiesService.getScriptProperties();
  const marca = String(Date.now());
  props.setProperty('ultimaMudanca', marca);
  Utilities.sleep(8000);
  if (props.getProperty('ultimaMudanca') !== marca) return; // veio outra edição depois; ela cuida
  atualizar();
}

function atualizar() {
  // A atualização pode levar minutos (Docs, PDFs, agendas). Ela NÃO segura a trava do robô durante todo esse tempo:
  // marca "atualizando" numa propriedade, para que avisos, dúvidas, atividades e inscrições continuem sendo gravados.
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { Logger.log('Robô ocupado; a atualização fica para a próxima rodada.'); return null; }
  try {
    const em = parseInt(props.getProperty('atualizandoEm') || '0', 10);
    if (Date.now() - em < 6 * 60e3) { Logger.log('Outra atualização já está em andamento.'); return null; }
    props.setProperty('atualizandoEm', String(Date.now()));
  } finally { lock.releaseLock(); }
  try {
    try { guardarSenhaProfessor_(); } catch (e) { Logger.log('Senha do professor: ' + e); }
    const anterior = lerDadosAnteriores_();
    const conf = lerConfig_();
    const conteudo = lerConteudo_();
    const docs = lerDocs_();
    const anos = montarAnos_(conf, conteudo, docs, anterior);
    const turmas = [].concat.apply([], anos.map(a => a.turmas));
    const agenda = lerAgendas_(turmas);
    const dados = {
      versao: new Date().toISOString(),
      app: {
        nome: conf.nome || 'GeoEstudos',
        email: conf.email || '',
        mensagem: conf.mensagem || '',
        avisoNovo: conf.avisoNovo,
        lembreteVespera: conf.lembreteVespera || '18:00',
        lembreteDia: conf.lembreteDia || '07:00',
        duvidas: conf.duvidas,
        duvidasPorDia: conf.duvPorDia
      },
      anos: anos,
      mensagens: lerMensagens_(),
      agenda: agenda,
      ocultos: ocultosLer_()   // v26: o que cada turma não vê (o app esconde; a avaliativa é travada aqui no robô)
    };
    try { dados.duvidas = lerDuvidasRespondidas_(dados); } catch (err) { Logger.log('Dúvidas: ' + err); dados.duvidas = (anterior && anterior.duvidas) || []; }
    let mural = null;
    try { mural = lerMural_(dados); dados.mural = mural.itens; } catch (err) { Logger.log('Mural: ' + err); dados.mural = (anterior && anterior.mural) || []; }
    let dia = null;
    try { dia = lerDia_(); dados.dia = dia.itens; } catch (err) { Logger.log('Conteúdo do Dia: ' + err); dados.dia = (anterior && anterior.dia) || []; }
    dados.avisos = calcularAvisos_(dados, anterior, conf);
    let novas = [];
    try {
      dados.push = { chave: chavesAvisos_().pub };
      novas = novasNotificacoes_(dados, anterior, conf);
      const limite = new Date(Date.now() - 3 * 864e5).toISOString();
      dados.notificacoes = ((anterior && anterior.notificacoes) || []).filter(n => n.quando >= limite).concat(novas).slice(-120);
    } catch (err) { Logger.log('Avisos: ' + err); dados.notificacoes = (anterior && anterior.notificacoes) || []; }
    try { salvarRascunhos_(docs.rascs, conteudo); } catch (err) { Logger.log('Rascunhos: ' + err); }
    const txt = JSON.stringify(dados);
    gravarDados_(txt);
    guardarCache_(txt);
    if (novas.length) {
      try { enviarAvisos_(novas); } catch (err) { Logger.log('Envio de avisos: ' + err); }
    }
    if (mural) { try { mural.escreverSituacao(); } catch (err) { Logger.log('Mural (situação): ' + err); } }
    if (dia) { try { dia.escreverSituacao(); } catch (err) { Logger.log('Conteúdo do Dia (situação): ' + err); } }
    try { lembretesProf_(conf); } catch (err) { Logger.log('Agenda do professor: ' + err); }
    return dados;
  } finally {
    props.deleteProperty('atualizandoEm');
  }
}

function verificar() {
  const f = arquivoDados_();
  if (!f) { Logger.log('Ainda não há dados. Rode "instalar" primeiro.'); return; }
  Logger.log(resumoTexto_(JSON.parse(f.getBlob().getDataAsString('UTF-8'))));
}

/* ------------------------------------------------------------------ */
/* Planilhas                                                            */
/* ------------------------------------------------------------------ */
function semAcento_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
function sim_(v) { return /^s/i.test(String(v || '').trim()); }
function anoDe_(v) { const m = String(v || '').match(/(\d)/); return m ? m[1] : ''; }

function lerConfig_() {
  const linhas = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getSheets()[0].getDataRange().getDisplayValues();
  const c = { turmas: {}, anosAtivos: [], avisoNovo: true, duvidas: true, duvPorDia: 1 };
  linhas.forEach(l => {
    const k = semAcento_(l[0]), v = String(l[1] || '').trim();
    let m;
    if (k === 'nome do app') c.nome = v;
    else if (k.indexOf('e-mail') === 0 || k.indexOf('email') === 0) c.email = v;
    else if ((m = k.match(/^turmas do (\d)/))) c.turmas[m[1]] = v.split(/[,;\s]+/).filter(Boolean);
    else if (k.indexOf('anos ativos') === 0) c.anosAtivos = (v.match(/\d/g) || []);
    else if (k.indexOf('lembrete na vespera') === 0) c.lembreteVespera = v;
    else if (k.indexOf('lembrete no dia') === 0) c.lembreteDia = v;
    else if (k.indexOf('aviso de atividade nova') === 0) c.avisoNovo = sim_(v);
    else if (k.indexOf('mensagem da tela inicial') === 0) c.mensagem = v;
    else if (k.indexOf('caixa de duvidas') === 0) c.duvidas = sim_(v);
    else if (k.indexOf('duvidas por aluno') === 0) c.duvPorDia = Math.max(1, Math.min(5, parseInt(v, 10) || 1));
  });
  return c;
}

function lerMensagens_() {
  const linhas = SpreadsheetApp.openById(GEO.PLANILHA_MENSAGENS).getSheets()[0].getDataRange().getDisplayValues();
  const m = { resumo: [], atividade: [], unidade: [] };
  linhas.slice(1).forEach(l => {
    const k = semAcento_(l[0]), txt = String(l[1] || '').trim();
    if (!txt || (String(l[2] || '').trim() && !sim_(l[2]))) return;
    if (k.indexOf('resumo') >= 0) m.resumo.push(txt);
    else if (k.indexOf('atividade') >= 0) m.atividade.push(txt);
    else if (k.indexOf('unidade') >= 0) m.unidade.push(txt);
  });
  return m;
}

function link_(v, tipo) {
  v = String(v || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (tipo === 'form' && /^1FAIpQL/.test(v)) return 'https://docs.google.com/forms/d/e/' + v + '/viewform';
  if (/^[\w-]{20,}$/.test(v)) return 'https://drive.google.com/file/d/' + v + '/view';
  return '';
}

function lerConteudo_() {
  const ss = SpreadsheetApp.openById(GEO.PLANILHA_CONTEUDO);
  const aba = nome => ss.getSheets().filter(s => semAcento_(s.getName()).indexOf(nome) === 0)[0];
  const linhas = s => s ? s.getDataRange().getDisplayValues().slice(1) : [];
  const c = { livro: {}, unidades: {}, caps: {}, temas: {}, periodos: {} };
  // Períodos das unidades (calendário da SEMED): a unidade ativa é a mais recente que já começou
  let abaP = aba('periodos');
  if (!abaP) abaP = prepararAbaPeriodos_(ss);
  else semearPeriodos_(abaP);
  abaP.getDataRange().getValues().slice(1).forEach(l => {
    const u = parseInt(String(l[0]).replace(/\D+/g, ''), 10);
    if (!u) return;
    const ini = dataISO_(l[1]), fim = dataISO_(l[2]);
    if (ini || fim) c.periodos[u] = { inicio: ini, fim: fim };
  });
  linhas(aba('anos')).forEach(l => { const a = anoDe_(l[0]); if (a) c.livro[a] = link_(l[1]); });
  linhas(aba('unidades')).forEach(l => {
    const a = anoDe_(l[0]), u = parseInt(l[1], 10);
    if (!a || !u) return;
    (c.unidades[a] = c.unidades[a] || {})[u] = { titulo: String(l[2] || '').trim(), atual: sim_(l[3]) };
  });
  linhas(aba('temas')).forEach(l => {
    const a = anoDe_(l[0]), u = parseInt(l[1], 10), n = parseInt(String(l[2]).replace(/\D+/g, ''), 10);
    if (!a || !u || !n) return;
    (c.temas[a] = c.temas[a] || {})[u + '-' + n] = { unidade: u, n: n, titulo: String(l[3] || '').trim(), atividade: link_(l[4], 'form'), pdf: link_(l[5]) };
  });
  linhas(aba('capitulos')).forEach(l => {
    const a = anoDe_(l[0]), u = parseInt(l[1], 10), n = parseInt(l[2], 10);
    if (!a || !u || !n) return;
    (c.caps[a] = c.caps[a] || {})[n] = {
      unidade: u, titulo: String(l[3] || '').trim(), pdf: link_(l[4]), atividade: link_(l[5], 'form')
    };
  });
  return c;
}

/** Data da planilha (data de verdade ou texto dd/mm/aaaa) em aaaa-mm-dd. */
function dataISO_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, GEO.FUSO, 'yyyy-MM-dd');
  const m = String(v || '').match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/);
  if (!m) return '';
  let a = parseInt(m[3], 10); if (a < 100) a += 2000;
  return a + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}
/** Calendário da SEMED São Luís 2026 (abertura e fechamento de cada bimestre; a prorrogação é só para notas e diários).
 *  Preenche a aba uma única vez, e só se as datas estiverem todas vazias. */
function semearPeriodos_(sh) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('periodos2026')) return;
  const atuais = sh.getRange(2, 2, 4, 2).getValues();
  if (atuais.some(l => l[0] !== '' || l[1] !== '')) { props.setProperty('periodos2026', 'ja-tinha'); return; }
  const d = (a, m, dia) => new Date(a, m - 1, dia, 12);
  sh.getRange(2, 1, 4, 3).setValues([
    [1, d(2026, 1, 26), d(2026, 4, 10)],
    [2, d(2026, 4, 13), d(2026, 6, 26)],
    [3, d(2026, 7, 31), d(2026, 10, 8)],
    [4, d(2026, 10, 9), d(2026, 12, 22)]]);
  sh.getRange(2, 2, 4, 2).setNumberFormat('dd/mm/yyyy');
  sh.getRange(2, 4).setValue('Datas do calendário da SEMED 2026: abertura e fechamento de cada bimestre (valem para 7º, 8º e 9º anos; a data de prorrogação não entra, porque é para notas e diários). No app, só fica aberta a unidade mais recente que já começou; as outras ficam fechadas para os alunos.');
  props.setProperty('periodos2026', 'preenchido');
}
function prepararAbaPeriodos_(ss) {
  ss = ss || SpreadsheetApp.openById(GEO.PLANILHA_CONTEUDO);
  let sh = ss.getSheets().filter(x => semAcento_(x.getName()).indexOf('periodos') === 0)[0];
  if (sh) return sh;
  sh = ss.insertSheet('Períodos das unidades');
  sh.getRange(1, 1, 1, 4).setValues([['Unidade', 'Início', 'Fim', 'Como funciona']]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F');
  sh.getRange(2, 1, 4, 1).setValues([[1], [2], [3], [4]]);
  semearPeriodos_(sh);
  sh.getRange(2, 2, 4, 2).setNumberFormat('dd/mm/yyyy')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Digite a data no formato dia/mês/ano, ex.: 03/02/2026').build());
  sh.getRange(2, 4).setValue('Datas do calendário da SEMED 2026: abertura e fechamento de cada bimestre (valem para 7º, 8º e 9º anos; a data de prorrogação não entra, porque é para notas e diários). No app, só fica aberta a unidade que já começou e é a mais recente; as outras ficam fechadas para os alunos. Sem datas, vale a coluna "Atual" da aba Unidades.').setWrap(true);
  sh.setColumnWidth(1, 80); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 110); sh.setColumnWidth(4, 420);
  sh.setFrozenRows(1);
  return sh;
}

/* ------------------------------------------------------------------ */
/* Resumos (Google Docs)                                                */
/* ------------------------------------------------------------------ */
function lerDocs_() {
  // Resultado: { caps: { '7': { 13: {id, nome, unidade, atualizado} } },
  //             temas: { '7': { 4: { 1: {aula: {...}, atividade: {...}} } } } }
  const docs = {}, temas = {}, revs = {}, avals = {}, fixs = {};
  // Rascunhos de resumos e aulas: não entram nos dados públicos; só o professor vê (profrasc)
  const rascs = { caps: {}, temas: {} };
  const raiz = DriveApp.getFolderById(GEO.PASTA_APP);
  const anos = raiz.getFolders();
  while (anos.hasNext()) {
    const pa = anos.next();
    const ma = pa.getName().match(/(\d)\s*º?\s*ano/i);
    if (!ma) continue;
    const ano = ma[1];
    const unids = pa.getFolders();
    while (unids.hasNext()) {
      const pu = unids.next();
      const mu = pu.getName().match(/unidade\s*(\d+)/i);
      if (!mu) continue;
      const arqs = pu.getFilesByType(MimeType.GOOGLE_DOCS);
      while (arqs.hasNext()) {
        const f = arqs.next();
        let nome = f.getName();
        const rasc = /^\s*\[\s*rascunho/i.test(nome);
        if (rasc) nome = nome.replace(/^\s*\[\s*rascunho\s*\]?\s*/i, '');
        const testeF = /^\s*\[\s*teste/i.test(nome);
        if (testeF) nome = nome.replace(/^\s*\[\s*teste\s*\]?\s*/i, '');
        const mc = nome.match(/^\s*(\d+)\s*[-–—.:]?\s*(.*)$/);
        if (!mc) continue;
        if (/^(fixa[çc][ãa]o|atividade\s+de\s+fixa[çc][ãa]o)\b/i.test(mc[2].trim())) {
          // v28: "13 Fixação" = Atividade de Fixação do capítulo 13 (vale a Nota 2). "[rascunho]": fora do app.
          // "[teste] 13 Fixação": aparece só no celular do professor, para experimentar.
          if (!rasc) (fixs[ano] = fixs[ano] || {})[parseInt(mc[1], 10)] = { id: f.getId(), atualizado: f.getLastUpdated().toISOString(), teste: testeF };
          continue;
        }
        if (testeF) continue;
        if (/^revis[ãa]o\b/i.test(mc[2].trim())) {
          // "14 Revisão": perguntas da revisão rápida do capítulo 14.
          // "[rascunho] 14 Revisão": aparece só no modo professor, para testar antes de liberar.
          const rn = parseInt(mc[1], 10), rv = (revs[ano] = revs[ano] || {});
          if (rasc && rv[rn] && !rv[rn].rascunho) continue;      // a versão final prevalece
          rv[rn] = { id: f.getId(), atualizado: f.getLastUpdated().toISOString(), rascunho: rasc };
          continue;
        }
        if (rasc) {
          if (!/^(avalia[çc][ãa]o|atividade\s+avaliativa)\b/i.test(mc[2].trim()))
            (rascs.caps[ano] = rascs.caps[ano] || {})[parseInt(mc[1], 10)] = { id: f.getId(), nome: mc[2].trim(), unidade: parseInt(mu[1], 10), atualizado: f.getLastUpdated().toISOString() };
          continue;
        }
        if (/^(avalia[çc][ãa]o|atividade\s+avaliativa)\b/i.test(mc[2].trim())) {
          // "14 Avaliação" ou "14 Atividade avaliativa": atividade que vale nota, do capítulo 14
          (avals[ano] = avals[ano] || {})[parseInt(mc[1], 10)] = { id: f.getId(), atualizado: f.getLastUpdated().toISOString() };
          continue;
        }
        (docs[ano] = docs[ano] || {})[parseInt(mc[1], 10)] = {
          id: f.getId(), nome: mc[2].trim(), unidade: parseInt(mu[1], 10),
          atualizado: f.getLastUpdated().toISOString()
        };
      }
      // Pasta "Temas Transversais" dentro da unidade
      const subs = pu.getFolders();
      while (subs.hasNext()) {
        const pt = subs.next();
        if (!/tema|aprofund/i.test(pt.getName())) continue;   // "Temas Transversais" ou "Aulas de aprofundamento"
        const tds = pt.getFilesByType(MimeType.GOOGLE_DOCS);
        while (tds.hasNext()) {
          const f = tds.next();
          let nome = f.getName();
          const rascT = /^\s*\[\s*rascunho/i.test(nome);
          if (rascT) nome = nome.replace(/^\s*\[\s*rascunho\s*\]?\s*/i, '');
          // "[teste] 1 Avaliação": aparece só no celular do professor (link ?professor=1)
          const teste = /^\s*\[\s*teste\s*\]/i.test(nome);
          if (teste) nome = nome.replace(/^\s*\[\s*teste\s*\]\s*/i, '');
          const mt = nome.match(/^\s*(?:tt\s*)?(\d+)\s*[-–—.:|]?\s*(.*)$/i);
          if (!mt) continue;
          const n = parseInt(mt[1], 10), resto = mt[2].trim();
          const ehAval = /^(avalia[çc][ãa]o|atividade\s+avaliativa)\b/i.test(resto);
          // v37: "2 Treino" = questões de treino da aula de aprofundamento 2 (não vale nota; o aluno vê o acerto no fim)
          const ehTreino = /^treino\b/i.test(resto);
          if (teste && !ehAval && !ehTreino) continue;
          if (rascT && ehTreino) continue;
          const u = parseInt(mu[1], 10);
          if (rascT) {
            const rt = ((((rascs.temas[ano] = rascs.temas[ano] || {})[u] = rascs.temas[ano][u] || {})[n] = rascs.temas[ano][u][n] || {}));
            const infoR = { id: f.getId(), nome: resto, atualizado: f.getLastUpdated().toISOString() };
            // "[rascunho] 1 Avaliação": fica fora do app; só o botão Liberar do professor fica sabendo dela (v25)
            if (ehAval) rt.aval = infoR;
            else if (/^atividade\b/i.test(resto)) rt.atividade = infoR; else rt.aula = infoR;
            continue;
          }
          const t = (((temas[ano] = temas[ano] || {})[u] = temas[ano][u] || {})[n] = temas[ano][u][n] || {});
          const info = { id: f.getId(), nome: resto, atualizado: f.getLastUpdated().toISOString(), teste: teste };
          if (ehAval) t.aval = info;
          else if (ehTreino) t.treino = info;
          else if (/^atividade\b/i.test(resto)) t.atividade = info; else t.aula = info;
        }
      }
    }
  }
  return { caps: docs, temas: temas, revs: revs, avals: avals, fixs: fixs, rascs: rascs };
}

/**
 * Lê o texto de um Doc de revisão. Formato de cada pergunta:
 *   1. Enunciado
 *   A) ...   B) ...   C) ...   D) ...
 *   Resposta: B
 *   Explicação: ...
 * Devolve { perguntas: [{q, a:[4 textos], c: índice da correta, e}], erros: ['Pergunta 3: ...'] }.
 */
function lerRevisao_(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map(l => l.replace(/\u00a0/g, ' ').trim());
  const perguntas = [], erros = [];
  let solto = [], atual = null, primeira = true, num = 0, video = '', escAtual = null;
  const limpaNum = s => s.replace(/^(pergunta|quest[ãa]o)\s*\d*\s*[.:)\-–—]?\s*/i, '').replace(/^\d+\s*[.)\-–—:]\s*/, '').trim();
  const fechar = () => {
    if (!atual) return;
    num++;
    const p = atual; atual = null;
    const falta = [];
    if (!p.q) falta.push('enunciado');
    const letras = ['A', 'B', 'C', 'D'].filter((L, i) => !p.ops[i]);
    if (letras.length) falta.push('alternativa ' + letras.join(', '));
    if (p.c < 0) falta.push('linha "Resposta:" com A, B, C' + (p.ops[4] ? ', D ou E' : ' ou D'));
    if (p.ruim) { erros.push('Pergunta ' + num + (p.q ? ' ("' + p.q.slice(0, 40) + '…")' : '') + ': ' + p.ruim); return; }
    if (falta.length) { erros.push('Pergunta ' + num + (p.q ? ' ("' + p.q.slice(0, 40) + '…")' : '') + ': falta ' + falta.join('; ')); return; }
    const per = { q: p.q, a: p.ops.slice(0, p.ops[4] ? 5 : 4), c: p.c, e: p.e };
    if (p.v) per.v = p.v;
    perguntas.push(per);
  };
  linhas.forEach(l => {
    if (!l) return;
    // linhas que o conversor de formulários escreve e não fazem parte das questões
    if (/^—.*—$/.test(l) || /^convertido do formul/i.test(l) || /^←/.test(l)) return;
    let m = l.match(/^v[íi]deo\s*:\s*(https?:\/\/\S+)/i);
    if (m) {
      // "Vídeo: link do YouTube": vale para a questão em que está (ou para a próxima)
      if (atual && (atual.c >= 0 || atual.temExp)) fechar();
      if (atual) atual.v = m[1]; else video = m[1];
      return;
    }
    if (/^v[íi]deo\s*:/i.test(l)) return;
    m = l.match(/^([A-Ea-e])\s*[)\].:\-–—]\s*(.+)$/);
    if (m && !(atual && (atual.c >= 0 || atual.temExp))) {
      const i = 'ABCDE'.indexOf(m[1].toUpperCase());
      if (!atual || atual.ops[i]) {
        fechar();
        let enun = solto;
        {
          let k = -1; enun.forEach((x, j) => { if (/^(\d+\s*[.)\-–—:]|pergunta|quest[ãa]o)/i.test(x)) k = j; });
          enun = k >= 0 ? enun.slice(k) : primeira ? enun.slice(-1) : enun;
        }
        atual = { q: limpaNum(enun.join(' ')), ops: [], c: -1, e: '', temExp: false, v: video, ruim: '' };
        solto = []; primeira = false; video = ''; escAtual = null;
      }
      atual.ops[i] = m[2].trim();
      return;
    }
    if (atual && /^respostas\s*:/i.test(l) && (l.match(/\b[A-E]\b/g) || []).length > 1) { atual.ruim = '"marque todas" ainda não é aceito no app: deixe uma só alternativa correta'; atual.c = 0; return; }
    if (atual && /^resposta\s+curta\b/i.test(l)) { atual.ruim = 'resposta curta ainda não é aceita no app: transforme em alternativas A a D'; atual.c = 0; return; }
    if (/^escrita\s*:/i.test(l)) {
      // v30: questão escrita ("Escrita: 5 pontos" depois do enunciado): o aluno escreve, o professor corrige
      if (atual) fechar();
      let enun = solto;
      { let k = -1; enun.forEach((x, j) => { if (/^(\d+\s*[.)\-–—:]|pergunta|quest[ãa]o)/i.test(x)) k = j; }); enun = k >= 0 ? enun.slice(k) : primeira ? enun.slice(-1) : enun; }
      const q = limpaNum(enun.join(' ')), mp = l.match(/(\d+(?:[.,]\d+)?)/), pts = mp ? parseFloat(mp[1].replace(',', '.')) : 0;
      num++;
      if (!q) erros.push('Pergunta ' + num + ': a questão escrita está sem enunciado.');
      else if (!(pts > 0)) erros.push('Pergunta ' + num + ' ("' + q.slice(0, 40) + '…"): escreva quantos pontos vale, ex.: "Escrita: 5 pontos".');
      else { escAtual = { q: q, esc: Math.round(pts * 2) / 2, e: '' }; if (video) escAtual.v = video; perguntas.push(escAtual); }
      solto = []; primeira = false; video = '';
      return;
    }
    m = l.match(/^(resposta|gabarito)[^:]*:\s*(?:letra\s*)?\(?\s*([A-Ea-e])\b/i);
    if (m && atual) { atual.c = 'ABCDE'.indexOf(m[2].toUpperCase()); if (atual.c > 3 && !atual.ops[4]) atual.c = -1; return; }
    if (atual && /^(resposta|gabarito)[^:]*:/i.test(l)) { atual.ruim = 'falta a letra da resposta (A, B, C ou D) na linha "Resposta:"'; atual.c = 0; return; }
    m = l.match(/^(?:explica[çc][ãa]o|coment[áa]rio)\s*:?\s*(.*)$/i);
    if (m && atual) { atual.e = m[1].trim(); atual.temExp = true; return; }
    if (m && escAtual && !solto.length) { escAtual.e = m[1].trim(); return; }   // comentário/expectativa da questão escrita
    if (atual && (atual.temExp || atual.c >= 0)) { fechar(); solto = [l]; return; }
    if (atual && atual.ops.length) { atual.ops[atual.ops.length - 1] += ' ' + l; return; }
    solto.push(l);
  });
  fechar();
  return { perguntas: perguntas, erros: erros };
}

const NIVEIS_ = () => [
  [DocumentApp.ParagraphHeading.HEADING1, 1], [DocumentApp.ParagraphHeading.HEADING2, 2],
  [DocumentApp.ParagraphHeading.HEADING3, 3], [DocumentApp.ParagraphHeading.HEADING4, 4],
  [DocumentApp.ParagraphHeading.HEADING5, 5], [DocumentApp.ParagraphHeading.HEADING6, 6],
  [DocumentApp.ParagraphHeading.TITLE, -1], [DocumentApp.ParagraphHeading.SUBTITLE, -1]
];
function nivel_(h) {
  const par = NIVEIS_().filter(x => x[0] === h)[0];
  return par ? par[1] : 0;
}

/** Converte o Doc no texto simples que o app sabe mostrar (o aluno não consegue alterar). */
function docParaTexto_(doc) {
  const body = doc.getBody();
  const T = DocumentApp.ElementType;
  const els = [];
  for (let i = 0; i < body.getNumChildren(); i++) els.push(body.getChild(i));
  // Níveis de título usados neste Doc: o maior vira "seção", os demais "subseção".
  const usados = els.filter(e => e.getType() === T.PARAGRAPH).map(e => nivel_(e.asParagraph().getHeading())).filter(n => n > 0);
  const topo = usados.length ? Math.min.apply(null, usados) : 1;
  const out = [];
  const docId = doc.getId();
  let nImg = 0;
  // Imagens coladas no Doc: viram arquivos públicos no Drive e aparecem no app
  const imagens = (el) => {
    const linhas = [];
    try {
      for (let i = 0; i < el.getNumChildren(); i++) {
        const c = el.getChild(i);
        if (c.getType() !== T.INLINE_IMAGE) continue;
        const img = c.asInlineImage();
        const url = imagemPublica_(img);
        if (url) linhas.push('![' + limpar_(img.getAltDescription() || img.getAltTitle() || '').replace(/[\[\]]/g, '') + '](' + url + ')');
        nImg++;
      }
    } catch (err) { Logger.log('Imagem do Doc ' + docId + ': ' + err); }
    return linhas;
  };
  els.forEach(e => {
    const t = e.getType();
    if (t === T.PARAGRAPH) {
      const p = e.asParagraph(), n = nivel_(p.getHeading());
      if (n < 0) return;                            // título do documento: o app já mostra
      const imgs = imagens(p);
      const txt = n > 0 ? limpar_(p.getText()) : textoComEstilo_(p);
      if (!txt.trim()) { if (imgs.length) { out.push(''); imgs.forEach(l => out.push(l)); } out.push(''); return; }
      if (imgs.length) { out.push(''); imgs.forEach(l => out.push(l)); out.push(''); }
      out.push(n === 0 ? txt : (n === topo ? '## ' : '### ') + txt);
    } else if (t === T.LIST_ITEM) {
      const li = e.asListItem();
      imagens(li).forEach(l => { out.push(''); out.push(l); out.push(''); });
      const txt = textoComEstilo_(li);
      if (!txt.trim()) return;
      const g = li.getGlyphType();
      const G = DocumentApp.GlyphType;
      const numerada = g === G.NUMBER || g === G.LATIN_LOWER || g === G.LATIN_UPPER || g === G.ROMAN_LOWER || g === G.ROMAN_UPPER;
      out.push(numerada && li.getNestingLevel() === 0 ? '1. ' + txt : '  - ' + txt);
    } else if (t === T.TABLE) {
      const tb = e.asTable();
      out.push('');
      for (let r = 0; r < tb.getNumRows(); r++) {
        const row = tb.getRow(r), cells = [];
        for (let c = 0; c < row.getNumCells(); c++) cells.push(limpar_(row.getCell(c).getText()));
        const linha = cells.filter(Boolean).join(' · ');
        if (linha) out.push(r === 0 ? '**' + linha + '**' : linha);
      }
      out.push('');
    }
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function limpar_(s) { return String(s || '').replace(/[\r\u000b\u2028]+/g, ' ').replace(/\*/g, '∗').replace(/[ \t]+/g, ' ').trim(); }

function textoComEstilo_(el) {
  const t = el.editAsText();
  const s = t.getText();
  if (!s) return '';
  const idx = t.getTextAttributeIndices();
  const partes = [];
  for (let i = 0; i < idx.length; i++) {
    const a = idx[i], b = i + 1 < idx.length ? idx[i + 1] : s.length;
    if (b <= a) continue;
    const st = t.isBold(a) ? 'b' : (t.isItalic(a) ? 'i' : '');
    const ln = t.getLinkUrl ? (t.getLinkUrl(a) || '') : '';
    const seg = s.substring(a, b);
    const ult = partes[partes.length - 1];
    if (ult && ult.st === st && ult.ln === ln) ult.tx += seg;
    else partes.push({ st: st, ln: ln, tx: seg });
  }
  // Parágrafo que é só um link: vira o endereço sozinho (o app mostra vídeo, áudio ou botão)
  const reais = partes.filter(p => p.tx.trim());
  if (reais.length && reais.every(p => p.ln && p.ln === reais[0].ln)) return reais[0].ln;
  return partes.map(p => {
    if (p.ln) {
      const tx = limpar_(p.tx).replace(/[\[\]]/g, '');
      const pre = /^\s/.test(p.tx) ? ' ' : '', pos = /\s$/.test(p.tx) ? ' ' : '';
      return pre + (tx && tx !== p.ln ? '[' + tx + '](' + p.ln + ')' : p.ln) + pos;
    }
    const tx = limpar_(p.tx.replace(/^\s+|\s+$/g, m => m.replace(/./g, ' ')));
    if (!p.st || !tx) return p.tx.replace(/[\r\u000b\u2028]+/g, ' ').replace(/\*/g, '∗');
    const pre = /^\s/.test(p.tx) ? ' ' : '', pos = /\s$/.test(p.tx) ? ' ' : '';
    return pre + (p.st === 'b' ? '**' + tx + '**' : '*' + tx + '*') + pos;
  }).join('').replace(/[ \t]+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* Monta anos, unidades e capítulos                                    */
/* ------------------------------------------------------------------ */
function montarAnos_(conf, conteudo, docs, anterior) {
  const antCaps = {}, antTxt = {}, antRev = {}, antPdf = {}, antAval = {}, antFix = {}, antTre = {};
  ((anterior && anterior.anos) || []).forEach(a => (a.unidades || []).forEach(u => {
    (u.caps || []).forEach(c => {
      if (c.doc) antCaps[c.doc] = c;
      if (c.doc && c.pdfDoc) antPdf[c.doc] = { at: c.atualizado, pdf: c.pdfDoc };
      if (c.docRevisao) antRev[c.docRevisao] = { at: c.atualizadoRevisao, r: c.revisao, err: c.revisaoErros };
      if (c.aval) antAval[c.aval.doc] = { at: c.atualizadoAval, a: c.aval, err: c.avalErros };
      if (c.fix) antFix[c.fix.doc] = { at: c.atualizadoFix, a: c.fix, err: c.fixErros };
    });
    (u.temas || []).forEach(t => {
      if (t.doc && !t.top) antTxt[t.doc] = { at: t.atualizado, txt: t.resumo };   // texto cortado por tópicos não serve de cache
      if (t.docAtividade) antTxt[t.docAtividade] = { at: t.atualizadoAtividade, txt: t.atividadeTexto };
      if (t.doc && t.pdfDoc) antPdf[t.doc] = { at: t.atualizado, pdf: t.pdfDoc };
      if (t.docAtividade && t.pdfAtv) antPdf[t.docAtividade] = { at: t.atualizadoAtividade, pdf: t.pdfAtv };
      if (t.aval) antAval[t.aval.doc] = { at: t.atualizadoAval, a: t.aval, err: t.avalErros };
      if (t.treino) antTre[t.treino.doc] = { at: t.atualizadoTreino, a: t.treino, err: t.treinoErros };
    });
  }));
  // PDF gerado do próprio Doc (refeito só quando o Doc muda)
  const topLib = topLer_();
  let pdfsNovos = 0;
  const pdfDe = (id, at, nome) => {
    const ant = antPdf[id];
    if (ant && ant.pdf && ant.at === at) return ant.pdf;
    // no máximo 10 PDFs novos por rodada (o resto sai nas próximas, a cada 5 min)
    if (pdfsNovos >= 10) return ant ? ant.pdf : '';
    pdfsNovos++;
    try { return gerarPdf_(id, nome); }
    catch (err) { Logger.log('PDF do Doc ' + id + ': ' + err); return ant ? ant.pdf : ''; }
  };
  const textoDoc = (d) => {
    const ant = antTxt[d.id];
    if (ant && ant.txt && ant.at === d.atualizado) return ant.txt;
    try { return docParaTexto_(DocumentApp.openById(d.id)); }
    catch (err) { Logger.log('Não consegui ler o Doc ' + d.id + ': ' + err); return ant ? ant.txt : ''; }
  };
  const ativos = conf.anosAtivos.length ? conf.anosAtivos : ['7', '8', '9'];
  return ativos.map(ano => {
    const unidades = {};
    const sheetU = conteudo.unidades[ano] || {};
    const sheetC = conteudo.caps[ano] || {};
    const dAno = docs.caps[ano] || {};
    const garanteU = n => unidades[n] = unidades[n] || { n: n, titulo: (sheetU[n] && sheetU[n].titulo) || ('Unidade ' + n), caps: {}, temas: {} };
    Object.keys(sheetU).forEach(n => garanteU(+n));
    Object.keys(sheetC).forEach(n => {
      const c = sheetC[n];
      garanteU(c.unidade).caps[n] = { n: +n, titulo: c.titulo, pdf: c.pdf, atividade: c.atividade };
    });
    Object.keys(dAno).forEach(n => {
      const d = dAno[n];
      const u = garanteU(sheetC[n] ? sheetC[n].unidade : d.unidade);
      const cap = u.caps[n] = u.caps[n] || { n: +n, titulo: d.nome, pdf: '', atividade: '' };
      if (!cap.titulo) cap.titulo = d.nome;
      cap.doc = d.id;
      cap.atualizado = d.atualizado;
      const ant = antCaps[d.id];
      // v31: resumo liberado por tópicos publica só um trecho; aí o texto inteiro é lido de novo do Doc
      if (ant && ant.resumo && ant.atualizado === d.atualizado && !ant.top) cap.resumo = ant.resumo;
      else {
        try { cap.resumo = docParaTexto_(DocumentApp.openById(d.id)); }
        catch (err) { Logger.log('Não consegui ler o Doc ' + d.id + ': ' + err); cap.resumo = ant ? ant.resumo : ''; }
      }
      topicosAplicar_(cap, topLib[d.id], 'cap');
      cap.pdfDoc = cap.top ? '' : pdfDe(d.id, d.atualizado, 'GeoEstudos · ' + ano + 'º ano · Cap. ' + n + ' – ' + (cap.titulo || d.nome));
    });
    // Revisão rápida: perguntas do Doc "NN Revisão" (o app sorteia 6 e embaralha as alternativas)
    const rAno = (docs.revs || {})[ano] || {};
    Object.keys(rAno).forEach(n => {
      const d = rAno[n];
      const u = Object.keys(unidades).map(k => unidades[k]).filter(x => x.caps[n])[0];
      if (!u) return;
      const cap = u.caps[n], ant = antRev[d.id];
      cap.docRevisao = d.id; cap.atualizadoRevisao = d.atualizado; cap.revisaoRascunho = !!d.rascunho;
      if (ant && ant.r && ant.at === d.atualizado) { cap.revisao = ant.r; cap.revisaoErros = ant.err || []; return; }
      try {
        const lido = lerRevisao_(DocumentApp.openById(d.id).getBody().getText());
        cap.revisao = lido.perguntas; cap.revisaoErros = lido.erros;
      } catch (err) { Logger.log('Não consegui ler a revisão ' + d.id + ': ' + err); if (ant) { cap.revisao = ant.r; cap.revisaoErros = ant.err || []; } }
    });
    // Atividade avaliativa: questões do Doc "NN Avaliação" publicadas SEM o gabarito (a correção é feita aqui no robô)
    const aAno = (docs.avals || {})[ano] || {};
    Object.keys(aAno).forEach(n => {
      const d = aAno[n];
      const u = Object.keys(unidades).map(k => unidades[k]).filter(x => x.caps[n])[0];
      if (!u) return;
      const cap = u.caps[n], ant = antAval[d.id];
      cap.atualizadoAval = d.atualizado;
      if (ant && ant.a && ant.at === d.atualizado) { cap.aval = ant.a; cap.avalErros = ant.err || []; return; }
      try {
        const lido = lerAvaliacao_(DocumentApp.openById(d.id).getBody().getText());
        cap.avalErros = lido.erros;
        if (lido.perguntas.length) cap.aval = avaliacaoPublica_(d.id, lido);
      } catch (err) { Logger.log('Não consegui ler a avaliação ' + d.id + ': ' + err); if (ant) { cap.aval = ant.a; cap.avalErros = ant.err || []; } }
    });
    // v28: Atividade de Fixação do Doc "NN Fixação" (vale a Nota 2): todas as questões, nota de 0 a 10, gabarito só no robô
    const fAno = (docs.fixs || {})[ano] || {}, fConf = fixConf_();
    Object.keys(fAno).forEach(n => {
      const d = fAno[n];
      const u = Object.keys(unidades).map(k => unidades[k]).filter(x => x.caps[n])[0];
      if (!u) return;
      const cap = u.caps[n], ant = antFix[d.id];
      cap.atualizadoFix = d.atualizado;
      if (ant && ant.a && ant.at === d.atualizado && ant.a.fv === 30) { cap.fix = JSON.parse(JSON.stringify(ant.a)); cap.fixErros = ant.err || []; }
      else {
        try {
          const lido = lerAvaliacao_(DocumentApp.openById(d.id).getBody().getText(), true);
          cap.fixErros = lido.erros.filter(e => !/por aluno/.test(e));
          if (lido.perguntas.length) { cap.fix = avaliacaoPublica_(d.id, lido); cap.fix.prazoDoc = lido.prazo || ''; }
        } catch (err) { Logger.log('Não consegui ler a fixação ' + d.id + ': ' + err); if (ant) { cap.fix = ant.a; cap.fixErros = ant.err || []; } }
      }
      if (!cap.fix) return;
      cap.fix.tipo = 'fix'; cap.fix.valor = 10; cap.fix.qtd = cap.fix.qs.length; cap.fix.fv = 30;
      if (d.teste) cap.fix.teste = true; else delete cap.fix.teste;
      cap.fix.prazo = prazoFix_(fConf, u.n, cap.fix.prazoDoc);
    });
    // Temas Transversais (aulas extras · recuperação paralela)
    const sheetT = conteudo.temas[ano] || {};
    Object.keys(sheetT).forEach(k => {
      const t = sheetT[k];
      garanteU(t.unidade).temas[t.n] = { n: t.n, titulo: t.titulo, atividade: t.atividade, pdf: t.pdf };
    });
    const dT = docs.temas[ano] || {};
    Object.keys(dT).forEach(un => Object.keys(dT[un]).forEach(n => {
      const d = dT[un][n], u = garanteU(+un);
      const t = u.temas[n] = u.temas[n] || { n: +n, titulo: '', atividade: '', pdf: '' };
      if (d.aula) {
        if (!t.titulo) t.titulo = d.aula.nome;
        t.doc = d.aula.id; t.atualizado = d.aula.atualizado; t.resumo = textoDoc(d.aula);
        topicosAplicar_(t, topLib[d.aula.id], 'tema');
        t.pdfDoc = t.top ? '' : pdfDe(d.aula.id, d.aula.atualizado, 'GeoEstudos · ' + ano + 'º ano · Aula de aprofundamento ' + n + ' – ' + (t.titulo || d.aula.nome));
      }
      if (d.atividade) {
        t.docAtividade = d.atividade.id; t.atualizadoAtividade = d.atividade.atualizado; t.atividadeTexto = textoDoc(d.atividade);
        t.pdfAtv = pdfDe(d.atividade.id, d.atividade.atualizado, 'GeoEstudos · ' + ano + 'º ano · Aula de aprofundamento ' + n + ' – Atividade');
      }
      if (d.aval) {
        // Atividade avaliativa do Tema: questões publicadas SEM o gabarito (quem corrige é o robô)
        const ant = antAval[d.aval.id];
        t.atualizadoAval = d.aval.atualizado;
        if (ant && ant.a && ant.at === d.aval.atualizado && !!ant.a.teste === !!d.aval.teste) { t.aval = ant.a; t.avalErros = ant.err || []; }
        else {
          try {
            const lido = lerAvaliacao_(DocumentApp.openById(d.aval.id).getBody().getText());
            t.avalErros = lido.erros;
            if (lido.perguntas.length) { t.aval = avaliacaoPublica_(d.aval.id, lido); if (d.aval.teste) t.aval.teste = true; }
          } catch (err) { Logger.log('Não consegui ler a avaliação ' + d.aval.id + ': ' + err); if (ant) { t.aval = ant.a; t.avalErros = ant.err || []; } }
        }
      }
      if (d.treino) {
        // v37: treino para a avaliação. Não vale nota: o gabarito vai junto com as questões, e o app corrige sozinho, mesmo sem internet
        const ant = antTre[d.treino.id];
        t.atualizadoTreino = d.treino.atualizado;
        if (ant && ant.a && ant.at === d.treino.atualizado) { t.treino = JSON.parse(JSON.stringify(ant.a)); t.treinoErros = ant.err || []; }
        else {
          try {
            const txt = textoPlanoDoc_(d.treino.id);
            const lido = lerAvaliacao_(txt);   // v37: "Questões por aluno: N" muda quantas questões cada sessão sorteia (padrão 10)
            const tit = (txt.split(/\r?\n/).map(l => l.trim()).filter(l => /^t[íi]tulo\s*:/i.test(l))[0] || '').replace(/^t[íi]tulo\s*:\s*/i, '');
            t.treinoErros = lido.erros;
            t.treino = lido.perguntas.length ? { doc: d.treino.id, titulo: tit, qtd: Math.min(lido.qtd, lido.perguntas.length), qs: lido.perguntas.filter(p => !p.esc).map(p => { const o = { q: p.q, a: p.a, c: p.c }; if (p.e) o.e = p.e; return o; }) } : null;
          } catch (err) { Logger.log('Não consegui ler o treino ' + d.treino.id + ': ' + err); if (ant) { t.treino = ant.a; t.treinoErros = ant.err || []; } else t.treinoErros = ['O robô não conseguiu abrir o Doc: ' + String(err).slice(0, 160)]; }
        }
        if (t.treino) { if (d.treino.teste) t.treino.teste = true; else delete t.treino.teste; }
      }
    }));
    const lista = Object.keys(unidades).map(Number).sort((a, b) => a - b).map(n => {
      const u = unidades[n];
      const temas = Object.keys(u.temas).map(Number).sort((a, b) => a - b).map(k => u.temas[k]).filter(t => t.resumo || t.atividade || t.atividadeTexto || t.aval);
      const per = (conteudo.periodos || {})[n] || {};
      return { n: n, titulo: u.titulo, inicio: per.inicio || '', fim: per.fim || '', caps: Object.keys(u.caps).map(Number).sort((a, b) => a - b).map(k => u.caps[k]), temas: temas };
    });
    let atual = 0;
    // Com datas: a unidade mais recente que já começou. Sem datas: a marcada como "Atual" na aba Unidades.
    const hojeISO = Utilities.formatDate(new Date(), GEO.FUSO, 'yyyy-MM-dd');
    const comecadas = lista.filter(u => u.inicio && u.inicio <= hojeISO).sort((a, b) => a.inicio < b.inicio ? 1 : -1);
    if (comecadas.length) atual = comecadas[0].n;
    if (!atual) atual = Object.keys(sheetU).map(Number).filter(n => sheetU[n].atual)[0];
    if (!atual) atual = lista.length ? lista[lista.length - 1].n : 1;
    return {
      ano: ano,
      nome: ano + 'º ano',
      livro: conteudo.livro[ano] || '',
      turmas: conf.turmas[ano] || [],
      atual: atual,
      unidades: lista
    };
  });
}

/* ------------------------------------------------------------------ */
/* Agendas das turmas                                                   */
/* ------------------------------------------------------------------ */
function lerAgendas_(turmas) {
  const ini = new Date(Date.now() - GEO.DIAS_ANTES * 864e5);
  const fim = new Date(Date.now() + GEO.DIAS_DEPOIS * 864e5);
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const agenda = {};
  turmas.forEach(t => {
    agenda[t] = [];
    const cal = CalendarApp.getCalendarsByName(GEO.PREFIXO_AGENDA + t)[0];
    if (!cal) { Logger.log('Agenda não encontrada: ' + GEO.PREFIXO_AGENDA + t); return; }
    cal.getEvents(ini, fim).forEach(ev => {
      const dia = ev.isAllDayEvent();
      const d = dia ? ev.getAllDayStartDate() : ev.getStartTime();
      agenda[t].push(eventoParaApp_(ev.getId(), ev.getTitle(), ev.getDescription(), fmt(d, 'yyyy-MM-dd'), dia ? '' : fmt(d, 'HH:mm')));
    });
    agenda[t].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  });
  return agenda;
}

function eventoParaApp_(id, titulo, descricao, data, hora) {
  const bruto = String(descricao || '');
  const link = (bruto.match(/https?:\/\/[^\s"'<>]+/) || [''])[0];
  const desc = bruto.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/https?:\/\/[^\s"'<>]+/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  const t = semAcento_(titulo);
  const tipo = t.indexOf('entrega do caderno') === 0 ? 'caderno'
    : t.indexOf('atividade de fixacao') === 0 ? 'atividade'
    : (t.indexOf('tema transversal') >= 0 || t.indexOf('aprofundamento') >= 0) ? 'tema'
    : /avaliac|prova|teste|simulado/.test(t) ? 'avaliacao' : 'aviso';
  const mc = String(titulo).match(/cap(?:[ií]tulo|\.)?\s*(\d+)/i);
  const mt = tipo === 'tema' ? String(titulo).match(/(?:tema transversal|aula de aprofundamento|aprofundamento)\s*(\d+)/i) : null;
  return { id: id + '@' + data, data: data, hora: hora, titulo: String(titulo || '').trim(), tipo: tipo, cap: mt ? 't' + mt[1] : (mc ? +mc[1] : null), descricao: desc, link: link };
}

/* ------------------------------------------------------------------ */
/* Avisos de novidade (resumo novo, data nova na agenda)                */
/* ------------------------------------------------------------------ */
function calcularAvisos_(dados, anterior, conf) {
  if (!anterior || !anterior.anos) return [];       // primeira leitura: nada é "novo"
  const agora = dados.versao;
  const hoje = Utilities.formatDate(new Date(), GEO.FUSO, 'yyyy-MM-dd');
  const limite = new Date(Date.now() - GEO.AVISOS_DIAS * 864e5).toISOString();
  const pubDuv = {};
  (dados.duvidas || []).forEach(d => pubDuv['d-' + d.id] = true);
  // Avisos de dúvidas que foram despublicadas ou apagadas também somem
  const avisos = (anterior.avisos || []).filter(a => a.quando >= limite && (a.tipo !== 'duvida' || pubDuv[a.id.replace(/-[^-]+$/, '')]));
  const ja = {};
  avisos.forEach(a => ja[a.id] = true);

  const antDocs = {};
  anterior.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => { if (c.doc && c.resumo) antDocs[a.ano + '-' + c.n] = true; })));
  dados.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => {
    const id = 'r-' + a.ano + '-' + c.n;
    if (c.doc && c.resumo && !antDocs[a.ano + '-' + c.n] && !ja[id]) {
      const exc = turmasOcultas_(dados.ocultos, a, c.n, 'resumo');
      if (exc.length < a.turmas.length) avisos.push(Object.assign({ id: id, quando: agora, ano: a.ano, tipo: 'resumo', titulo: 'Resumo novo no app', texto: 'Capítulo ' + c.n + ': ' + c.titulo + '. Leia e copie no caderno.', cap: c.n }, exc.length ? { exceto: exc } : {}));
    }
  })));

  // v31: aviso quando o professor libera mais tópicos de um resumo (sem dizer o que falta)
  const antTop = {};
  anterior.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => { if (c.doc && c.resumo) antTop[a.ano + '-' + c.n] = c.top ? c.top.lib : 999; })));
  dados.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => {
    const k = a.ano + '-' + c.n, antes = antTop[k];
    if (antes === undefined || antes === 999 || !c.resumo) return;
    const agoraLib = c.top ? c.top.lib : 999;
    if (agoraLib <= antes) return;
    const id = 'rt-' + k + '-' + (c.top ? c.top.lib : 'tudo');
    if (ja[id]) return;
    const exc = turmasOcultas_(dados.ocultos, a, c.n, 'resumo');
    if (exc.length < a.turmas.length) avisos.push(Object.assign({ id: id, quando: agora, ano: a.ano, tipo: 'resumo', titulo: 'Resumo atualizado', texto: 'Capítulo ' + c.n + ': ' + c.titulo + '. Saiu mais uma parte do resumo. Leia e copie no caderno.', cap: c.n }, exc.length ? { exceto: exc } : {}));
  })));

  // v33: o mesmo aviso para as aulas de aprofundamento liberadas por tópicos
  const antTopT = {};
  anterior.anos.forEach(a => a.unidades.forEach(u => (u.temas || []).forEach(t => { if (t.resumo) antTopT[a.ano + '-' + t.n] = t.top ? t.top.lib : 999; })));
  dados.anos.forEach(a => a.unidades.forEach(u => (u.temas || []).forEach(t => {
    const k = a.ano + '-' + t.n, antes = antTopT[k];
    if (antes === undefined || antes === 999 || !t.resumo) return;
    const agoraLib = t.top ? t.top.lib : 999;
    if (agoraLib <= antes) return;
    const id = 'rtt-' + k + '-' + (t.top ? t.top.lib : 'tudo');
    if (ja[id]) return;
    const exc = turmasOcultas_(dados.ocultos, a, 't' + t.n, 'aula');
    if (exc.length < a.turmas.length) avisos.push(Object.assign({ id: id, quando: agora, ano: a.ano, tipo: 'resumo', titulo: 'Aula de aprofundamento atualizada', texto: 'Aula de aprofundamento ' + t.n + ': ' + t.titulo + '. Saiu mais uma parte do texto.', cap: 't' + t.n }, exc.length ? { exceto: exc } : {}));
  })));

  const antTemas = {};
  anterior.anos.forEach(a => a.unidades.forEach(u => (u.temas || []).forEach(t => { if (t.resumo) antTemas[a.ano + '-' + t.n] = true; })));
  dados.anos.forEach(a => a.unidades.forEach(u => (u.temas || []).forEach(t => {
    const id = 'tt-' + a.ano + '-' + t.n;
    if (t.resumo && !antTemas[a.ano + '-' + t.n] && !ja[id]) {
      const exc = turmasOcultas_(dados.ocultos, a, 't' + t.n, 'aula');
      if (exc.length < a.turmas.length) avisos.push(Object.assign({ id: id, quando: agora, ano: a.ano, tipo: 'resumo', titulo: 'Nova aula de aprofundamento', texto: 'Aula de aprofundamento ' + t.n + ': ' + t.titulo + '. Aula extra que vale ponto na recuperação.', cap: 't' + t.n }, exc.length ? { exceto: exc } : {}));
    }
  })));

  const antDuv = {};
  (anterior.duvidas || []).forEach(d => antDuv[d.id] = true);
  (dados.duvidas || []).forEach(d => {
    const id = 'd-' + d.id;
    if (antDuv[d.id] || ja[id]) return;
    d.turmas.forEach(t => avisos.push({ id: id + '-' + t, quando: agora, turma: t, tipo: 'duvida', titulo: 'Dúvida respondida', texto: (d.sobre ? d.sobre + ': ' : '') + d.pergunta.slice(0, 90), cap: null }));
  });

  if (conf.avisoNovo) {
    const antEv = {};
    Object.keys(anterior.agenda || {}).forEach(t => anterior.agenda[t].forEach(e => antEv[t + '|' + e.id] = true));
    Object.keys(dados.agenda).forEach(t => dados.agenda[t].forEach(e => {
      const id = 'e-' + t + '-' + e.id;
      if (e.data < hoje || antEv[t + '|' + e.id] || ja[id]) return;
      const dm = e.data.slice(8, 10) + '/' + e.data.slice(5, 7);
      avisos.push({ id: id, quando: agora, turma: t, tipo: e.tipo, titulo: 'Nova data na agenda', texto: e.titulo + ' · ' + dm, data: e.data, cap: e.cap });
    }));
  }
  return avisos.sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, GEO.AVISOS_MAX);
}

/* ------------------------------------------------------------------ */
/* Arquivo de dados e cache                                             */
/* ------------------------------------------------------------------ */
function arquivoDados_() {
  const it = DriveApp.getFolderById(GEO.PASTA_APP).getFilesByName(GEO.ARQUIVO_DADOS);
  return it.hasNext() ? it.next() : null;
}
function lerDadosAnteriores_() {
  const f = arquivoDados_();
  if (!f) return null;
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { return null; }
}
function gravarDados_(txt) {
  const f = arquivoDados_();
  if (f) f.setContent(txt);
  else DriveApp.getFolderById(GEO.PASTA_APP).createFile(GEO.ARQUIVO_DADOS, txt, MimeType.PLAIN_TEXT);
}
/* Rascunhos: arquivo próprio, sem compartilhamento, lido só pelo robô e entregue com a senha do professor */
function arquivoRascunhos_() {
  const id = PropertiesService.getScriptProperties().getProperty('arquivoRascunhos');
  if (id) { try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  return null;
}
function salvarRascunhos_(rascs, conteudo) {
  let ant = {};
  const f0 = arquivoRascunhos_();
  if (f0) { try { (JSON.parse(f0.getBlob().getDataAsString('UTF-8')).itens || []).forEach(i => ant[i.doc + '|' + i.atualizado] = i.resumo); } catch (e) { } }
  const texto = d => { const k = d.id + '|' + d.atualizado; if (ant[k] !== undefined) return ant[k]; try { return docParaTexto_(DocumentApp.openById(d.id)); } catch (e) { return ''; } };
  const itens = [];
  Object.keys(rascs.caps || {}).forEach(ano => Object.keys(rascs.caps[ano]).forEach(n => {
    const d = rascs.caps[ano][n], sc = ((conteudo.caps || {})[ano] || {})[n];
    itens.push({ ano: ano, tipo: 'cap', n: +n, unidade: sc ? sc.unidade : d.unidade, titulo: (sc && sc.titulo) || d.nome, doc: d.id, docs: [d.id], atualizado: d.atualizado, resumo: texto(d) });
  }));
  Object.keys(rascs.temas || {}).forEach(ano => Object.keys(rascs.temas[ano]).forEach(u => Object.keys(rascs.temas[ano][u]).forEach(n => {
    const r = rascs.temas[ano][u][n];
    const it = { ano: ano, tipo: 'tema', n: +n, unidade: +u, titulo: (r.aula || r.atividade || r.aval).nome, docs: [] };
    if (r.aula) { it.doc = r.aula.id; it.atualizado = r.aula.atualizado; it.resumo = texto(r.aula); it.docs.push(r.aula.id); }
    if (r.atividade) { it.docAtividade = r.atividade.id; it.atividadeTexto = texto(r.atividade); it.docs.push(r.atividade.id); }
    if (r.aval) {
      // só o resumo da avaliação (quantas questões, prazo): as questões e o gabarito não saem daqui
      try { const lido = lerAvaliacao_(DocumentApp.openById(r.aval.id).getBody().getText()); it.aval = { doc: r.aval.id, total: lido.perguntas.length, qtd: Math.min(lido.qtd, lido.perguntas.length), prazo: lido.prazo }; }
      catch (e) { it.aval = { doc: r.aval.id, total: 0, qtd: 0, prazo: '' }; }
    }
    if (!r.aula && !r.atividade && !r.aval) return;
    itens.push(it);
  })));
  const txt = JSON.stringify({ itens: itens, versao: new Date().toISOString() });
  if (f0) f0.setContent(txt);
  else {
    // fica no Meu Drive (fora das pastas do app), sem compartilhamento
    const f = DriveApp.createFile('GeoEstudos - rascunhos do professor (não apagar).json', txt, MimeType.PLAIN_TEXT);
    PropertiesService.getScriptProperties().setProperty('arquivoRascunhos', f.getId());
  }
}
const PEDACO_ = 40000;
function guardarCache_(txt) {
  try {
    const c = CacheService.getScriptCache(), obj = {};
    const n = Math.ceil(txt.length / PEDACO_);
    for (let i = 0; i < n; i++) obj['d' + i] = txt.substr(i * PEDACO_, PEDACO_);
    obj.n = String(n);
    c.putAll(obj, 21600);
  } catch (e) { Logger.log('Cache: ' + e); }
}
function lerCache_() {
  try {
    const c = CacheService.getScriptCache();
    const n = parseInt(c.get('n'), 10);
    if (!n) return null;
    const ks = [];
    for (let i = 0; i < n; i++) ks.push('d' + i);
    const got = c.getAll(ks);
    let s = '';
    for (let i = 0; i < n; i++) { if (got['d' + i] == null) return null; s += got['d' + i]; }
    return s;
  } catch (e) { return null; }
}

/* ------------------------------------------------------------------ */
/* Relatórios para o professor                                          */
/* ------------------------------------------------------------------ */
function resumoTexto_(d) {
  if (!d) return 'Sem dados.';
  const l = ['Última atualização: ' + Utilities.formatDate(new Date(d.versao), GEO.FUSO, "dd/MM/yyyy 'às' HH:mm")];
  d.anos.forEach(a => {
    const u = a.unidades.filter(x => x.n === a.atual)[0];
    const pub = u ? u.caps.filter(c => c.resumo).length : 0;
    l.push(a.nome + ' (turmas ' + a.turmas.join(', ') + ') · Unidade ' + a.atual + ': ' + pub + ' resumo(s) publicado(s) de ' + (u ? u.caps.length : 0));
  });
  Object.keys(d.agenda).forEach(t => l.push('Agenda ' + t + ': ' + d.agenda[t].length + ' evento(s)'));
  d.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => {
    if (!c.docRevisao) return;
    l.push('Revisão ' + a.nome + ' · Cap. ' + c.n + (c.revisaoRascunho ? ' (rascunho: só no modo professor)' : '') + ': ' + (c.revisao || []).length + ' pergunta(s) ok' + ((c.revisaoErros || []).length ? ' · PROBLEMAS:' : ''));
    (c.revisaoErros || []).forEach(e => l.push('   ⚠ ' + e));
  })));
  d.anos.forEach(a => a.unidades.forEach(u => u.caps.forEach(c => {
    if (!c.aval && !(c.avalErros || []).length) return;
    const av = c.aval;
    l.push('Avaliação ' + a.nome + ' · Cap. ' + c.n + ': ' + (av ? av.qs.length + ' questão(ões) ok · ' + av.qtd + ' por aluno · valor ' + String(av.valor).replace('.', ',') + (av.prazo ? ' · prazo ' + av.prazo.split('-').reverse().join('/') : ' · sem prazo') : 'não publicada') + ((c.avalErros || []).length ? ' · PROBLEMAS:' : ''));
    (c.avalErros || []).forEach(e => l.push('   ⚠ ' + e));
  })));
  d.anos.forEach(a => a.unidades.forEach(u => (u.temas || []).forEach(t => {
    if (!t.aval && !(t.avalErros || []).length) return;
    const av = t.aval;
    l.push('Avaliação ' + a.nome + ' · Tema ' + t.n + (av && av.teste ? ' [TESTE: só no celular do professor]' : '') + ': ' + (av ? av.qs.length + ' questão(ões) ok · ' + av.qtd + ' por aluno' + (av.prazo ? ' · prazo ' + av.prazo.split('-').reverse().join('/') : ' · sem prazo') : 'não publicada') + ((t.avalErros || []).length ? ' · PROBLEMAS:' : ''));
    (t.avalErros || []).forEach(e => l.push('   ⚠ ' + e));
  })));
  l.push('Avisos de novidade ativos: ' + (d.avisos || []).length);
  l.push('Mural de avisos: ' + (d.mural || []).length + ' aviso(s) publicado(s)');
  l.push('Conteúdo Geográfico do Dia: ' + (d.dia || []).length + ' postagem(ns) no ar' + ((d.dia || [])[0] ? ' · a mais recente é de ' + d.dia[0].data.split('-').reverse().join('/') : ''));
  return l.join('\n');
}

function paginaStatus_(d) {
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = '<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:24px auto;padding:0 16px">' +
    '<h2 style="color:#1D3F8F">Robô do GeoEstudos: funcionando</h2><p>Versão publicada: <b>' + VERSAO_ROBO + '</b></p><pre style="white-space:pre-wrap;background:#FBF8F1;padding:12px;border-radius:8px">' +
    esc(resumoTexto_(d)) + '</pre></div>';
  return HtmlService.createHtmlOutput(html).setTitle('GeoEstudos · robô');
}

/* ================================================================== */
/* Avisos no celular (Web Push)                                        */
/* Enviados direto pelo robô, sem serviço de terceiros. O celular só   */
/* recebe um "toque" e busca o texto do aviso aqui no robô.            */
/* ================================================================== */

/** Monta as notificações novas desta rodada: novidades (resumo novo, data nova) e lembretes de prazo. */
function novasNotificacoes_(dados, anterior, conf) {
  const agora = dados.versao;
  const props = PropertiesService.getScriptProperties();
  const porTurma = {};
  const add = (t, item) => (porTurma[t] = porTurma[t] || []).push(item);
  const turmasDoAno = {};
  dados.anos.forEach(a => turmasDoAno[a.ano] = a.turmas);

  // 1) Novidades criadas nesta rodada
  const antes = {};
  ((anterior && anterior.avisos) || []).forEach(a => antes[a.id] = true);
  (dados.avisos || []).filter(a => !antes[a.id]).forEach(a => {
    const ts = (a.turma ? [a.turma] : (turmasDoAno[a.ano] || [])).filter(t => (a.exceto || []).indexOf(t) < 0);
    ts.forEach(t => add(t, { tipo: 'novidade', titulo: a.titulo, texto: a.texto, cap: a.cap || null, tab: a.tipo === 'resumo' ? 'resumos' : a.tipo === 'duvida' ? 'turma' : 'calendario' }));
  });

  // 1b) Avisos do mural marcados com "Notificação no celular? = Sim" (uma vez só por aviso)
  (dados.mural || []).forEach(m => {
    if (!m.notificar || props.getProperty('mural-' + m.id)) return;
    m.turmas.forEach(t => add(t, { tipo: 'mural', titulo: '📢 ' + m.titulo, texto: m.texto.slice(0, 220), cap: m.id, tab: 'mural' }));
    props.setProperty('mural-' + m.id, agora);
  });

  // 1c) Conteúdo Geográfico do Dia: uma notificação para todos os anos e turmas (uma vez só por postagem)
  const extras = [];
  (dados.dia || []).forEach(d => {
    if (props.getProperty('dia-' + d.id)) return;
    extras.push({ id: 'n-dia-' + d.id, turma: '*', quando: agora, titulo: '🌎 Conteúdo Geográfico do Dia', texto: d.titulo.slice(0, 220), cap: d.id, tab: 'dia' });
    props.setProperty('dia-' + d.id, agora);
  });

  // 2) Lembretes: na véspera e no dia de cada entrega, atividade ou avaliação
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const agoraD = new Date();
  const hoje = fmt(agoraD, 'yyyy-MM-dd'), amanha = fmt(new Date(agoraD.getTime() + 864e5), 'yyyy-MM-dd');
  const hm = fmt(agoraD, 'HH:mm');
  const janela = (hora) => {          // entre a hora marcada e 3 horas depois
    const m = /^(\d{1,2}):(\d{2})/.exec(hora || '');
    if (!m) return false;
    const ini = (+m[1]) * 60 + (+m[2]), cur = (+hm.slice(0, 2)) * 60 + (+hm.slice(3, 5));
    return cur >= ini && cur < ini + 180;
  };
  [['vespera', conf.lembreteVespera || '18:00', amanha, 'Amanhã'], ['dia', conf.lembreteDia || '07:00', hoje, 'Hoje']].forEach(r => {
    const chave = 'lembrete-' + r[0] + '-' + hoje;
    if (props.getProperty(chave) || !janela(r[1])) return;
    Object.keys(dados.agenda).forEach(t => {
      const evs = dados.agenda[t].filter(e => e.data === r[2] && e.tipo !== 'aviso' && !eventoOculto_(dados, t, e));
      if (!evs.length) return;
      add(t, { tipo: 'lembrete', titulo: r[3] + ': ' + resumoEventos_(evs, r[0] === 'dia'), texto: textoEventos_(evs), cap: evs.length === 1 ? evs[0].cap : null, tab: evs.every(e => e.tipo === 'atividade') ? 'atividades' : 'calendario' });
    });
    props.setProperty(chave, '1');
  });

  // Uma notificação por turma (se houver várias coisas, junta numa só)
  const out = [];
  Object.keys(porTurma).forEach(t => {
    const its = porTurma[t];
    const lemb = its.filter(i => i.tipo === 'lembrete'), nov = its.filter(i => i.tipo === 'novidade');
    its.filter(i => i.tipo === 'mural').forEach((i, k) => out.push({ id: 'n-' + t + '-' + agora + '-m' + k, turma: t, quando: agora, titulo: i.titulo, texto: i.texto, cap: i.cap, tab: 'mural' }));
    lemb.forEach((i, k) => out.push({ id: 'n-' + t + '-' + agora + '-l' + k, turma: t, quando: agora, titulo: i.titulo, texto: i.texto, cap: i.cap, tab: i.tab }));
    if (nov.length === 1) out.push({ id: 'n-' + t + '-' + agora, turma: t, quando: agora, titulo: nov[0].titulo, texto: nov[0].texto, cap: nov[0].cap, tab: nov[0].tab });
    else if (nov.length > 1) out.push({ id: 'n-' + t + '-' + agora, turma: t, quando: agora, titulo: nov.length + ' novidades no GeoEstudos', texto: nov.map(i => i.texto).join(' · ').slice(0, 220), cap: null, tab: 'turma' });
  });
  return out.concat(extras);
}

function resumoEventos_(evs, hoje) {
  const caps = evs.filter(e => typeof e.cap === 'number').map(e => e.cap).sort((a, b) => a - b);
  const q = (tipo) => evs.filter(e => e.tipo === tipo).length;
  const partes = [];
  if (q('caderno')) partes.push(q('caderno') === 1 ? 'entrega do caderno' : q('caderno') + ' entregas do caderno');
  if (q('atividade')) partes.push(q('atividade') === 1 ? (hoje ? 'último dia da atividade de fixação' : 'prazo final da atividade de fixação') : (hoje ? 'último dia de ' : 'prazo final de ') + q('atividade') + ' atividades de fixação');
  if (q('tema')) partes.push(q('tema') === 1 ? 'prazo de aula de aprofundamento' : 'prazo de ' + q('tema') + ' aulas de aprofundamento');
  if (q('avaliacao')) partes.push(q('avaliacao') === 1 ? 'avaliação' : q('avaliacao') + ' avaliações');
  return partes.join(' e ') + (caps.length === 1 ? ' (Cap. ' + caps[0] + ')' : caps.length > 1 ? ' (Caps. ' + caps[0] + ' a ' + caps[caps.length - 1] + ')' : '');
}
function textoEventos_(evs) {
  return evs.map(e => e.titulo.replace(/^(Entrega do caderno|Atividade de fixação)\s*·\s*/i, '')).join(' · ').slice(0, 220);
}

/* ---------- Inscrições (cada celular que ativou os avisos) ---------- */
function enderecoValido_(ep) {
  return /^https:\/\/(fcm\.googleapis\.com|[\w.-]*push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w.-]*notify\.windows\.com|[\w.-]*push\.services\.mozilla\.com)\//.test(ep) && ep.length < 1000;
}
function planilhaInscricoes_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('planilhaInscricoes');
  if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) { } }
  const ss = SpreadsheetApp.create('GeoEstudos - celulares com avisos ativados (não apagar)');
  DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(GEO.PASTA_APP));
  const sh = ss.getSheets()[0];
  sh.appendRow(['Endereço de aviso do celular (não identifica o aluno)', 'Turma(s)', 'Ativado em', 'Última confirmação']);
  sh.setFrozenRows(1);
  props.setProperty('planilhaInscricoes', ss.getId());
  return sh;
}
function lerInscricoes_() {
  const v = planilhaInscricoes_().getDataRange().getValues().slice(1);
  return v.filter(r => r[0]).map(r => ({ endpoint: String(r[0]), turmas: String(r[1]).split(/[,;\s]+/).filter(Boolean) }));
}
function salvarInscricao_(ep, turma) {
  const sh = planilhaInscricoes_();
  const v = sh.getDataRange().getValues();
  const agora = new Date();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]) === ep) { sh.getRange(i + 1, 2).setValue(turma); sh.getRange(i + 1, 4).setValue(agora); return; }
  }
  sh.appendRow([ep, turma, agora, agora]);
}
function removerInscricoes_(eps) {
  if (!eps.length) return;
  const sh = planilhaInscricoes_();
  const v = sh.getDataRange().getValues();
  for (let i = v.length - 1; i >= 1; i--) if (eps.indexOf(String(v[i][0])) >= 0) sh.deleteRow(i + 1);
}

/* ---------- Envio ---------- */
function enviarAvisos_(notifs) {
  const turmas = {};
  notifs.forEach(n => turmas[n.turma] = true);
  const alvo = lerInscricoes_().filter(s => turmas['*'] || s.turmas.some(t => turmas[t]));
  if (!alvo.length) return;
  const ch = chavesAvisos_();
  const jwts = {};
  const reqs = alvo.map(s => {
    const aud = s.endpoint.match(/^https:\/\/[^/]+/)[0];
    const jwt = jwts[aud] || (jwts[aud] = jwtAviso_(aud, ch));
    return { url: s.endpoint, method: 'post', payload: '', muteHttpExceptions: true,
      headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + ch.pub } };
  });
  const mortos = [];
  let ok = 0;
  for (let i = 0; i < reqs.length; i += 40) {
    const parte = reqs.slice(i, i + 40);
    UrlFetchApp.fetchAll(parte).forEach((r, k) => {
      const c = r.getResponseCode();
      if (c >= 200 && c < 300) ok++;
      else if (c === 404 || c === 410) mortos.push(parte[k].url);
      else Logger.log('Aviso não entregue (' + c + '): ' + r.getContentText().slice(0, 200));
    });
  }
  removerInscricoes_(mortos);
  Logger.log('Avisos enviados para ' + ok + ' celular(es).');
  // Registro dos envios (aparece no painel do professor). Os lembretes da agenda do professor não entram.
  const pub = notifs.filter(n => n.turma !== 'PROF');
  if (!pub.length) return;
  try {
    const props = PropertiesService.getScriptProperties();
    let reg = []; try { reg = JSON.parse(props.getProperty('registroEnvios') || '[]'); } catch (e) { }
    const tits = []; pub.forEach(n => { if (tits.indexOf(n.titulo) < 0) tits.push(n.titulo); });
    const ts = []; pub.forEach(n => { const t = n.turma === '*' ? 'todas' : n.turma; if (ts.indexOf(t) < 0) ts.push(t); });
    reg.push({ quando: new Date().toISOString(), titulos: tits.slice(0, 4), turmas: ts, celulares: alvo.filter(a => a.turmas.some(t => t !== 'PROF') || turmas['*']).length, entregues: ok, falhas: reqs.length - ok - mortos.length, removidos: mortos.length });
    props.setProperty('registroEnvios', JSON.stringify(reg.slice(-15)));
  } catch (e) { Logger.log('Registro de envios: ' + e); }
}

/** Envia um aviso de teste para todos os celulares que ativaram os avisos (todas as turmas). */
function testarAviso() {
  const f = arquivoDados_();
  const d = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
  const turmas = {};
  lerInscricoes_().forEach(s => s.turmas.forEach(t => turmas[t] = true));
  const ts = Object.keys(turmas);
  if (!ts.length) { Logger.log('Nenhum celular ativou os avisos ainda.'); return; }
  const agora = new Date().toISOString();
  const ns = ts.map(t => ({ id: 'teste-' + t + '-' + Date.now(), turma: t, quando: agora, titulo: 'Teste do GeoEstudos', texto: 'Se você está lendo isto, os avisos da turma ' + t + ' estão funcionando.', cap: null, tab: 'turma' }));
  d.notificacoes = (d.notificacoes || []).concat(ns);
  const txt = JSON.stringify(d);
  gravarDados_(txt);
  guardarCache_(txt);
  enviarAvisos_(ns);
}

/* ---------- Chaves e assinatura (VAPID, curva P-256) ---------- */
const P256_ = {
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  b: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
  G: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]
};
function md_(a, m) { const r = a % m; return r < BigInt(0) ? r + m : r; }
function inv_(a, m) {
  let r0 = md_(a, m), r1 = m, s0 = BigInt(1), s1 = BigInt(0);
  while (r1 !== BigInt(0)) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  return md_(s0, m);
}
function somaPt_(P, Q) {
  const p = P256_.p;
  if (!P) return Q; if (!Q) return P;
  let l;
  if (P[0] === Q[0]) {
    if (md_(P[1] + Q[1], p) === BigInt(0)) return null;
    l = md_((BigInt(3) * P[0] * P[0] - BigInt(3)) * inv_(BigInt(2) * P[1], p), p);
  } else {
    l = md_((Q[1] - P[1]) * inv_(Q[0] - P[0], p), p);
  }
  const x = md_(l * l - P[0] - Q[0], p);
  return [x, md_(l * (P[0] - x) - P[1], p)];
}
function multPt_(k, P) {
  let R = null, A = P;
  while (k > BigInt(0)) { if (k & BigInt(1)) R = somaPt_(R, A); A = somaPt_(A, A); k >>= BigInt(1); }
  return R;
}
function bytesParaBig_(bs) { let h = ''; bs.forEach(b => h += ((b & 255) + 256).toString(16).slice(1)); return BigInt('0x' + (h || '0')); }
function bigParaBytes_(x) { const h = x.toString(16).padStart(64, '0'); const o = []; for (let i = 0; i < 64; i += 2) { const v = parseInt(h.substr(i, 2), 16); o.push(v > 127 ? v - 256 : v); } return o; }
function b64u_(x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); }
function aleatorio_() {
  const bs = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random());
  return md_(bytesParaBig_(bs), P256_.n - BigInt(1)) + BigInt(1);
}
function chavesAvisos_() {
  const props = PropertiesService.getScriptProperties();
  let priv = props.getProperty('avisosPriv'), pub = props.getProperty('avisosPub');
  if (priv && pub) return { d: BigInt('0x' + priv), pub: pub };
  const d = aleatorio_();
  const Q = multPt_(d, P256_.G);
  pub = b64u_([4].concat(bigParaBytes_(Q[0]), bigParaBytes_(Q[1])));
  props.setProperties({ avisosPriv: d.toString(16), avisosPub: pub });
  return { d: d, pub: pub };
}
function assinar_(texto, d) {
  const n = P256_.n;
  const e = bytesParaBig_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));
  for (;;) {
    const k = aleatorio_();
    const r = md_(multPt_(k, P256_.G)[0], n);
    if (r === BigInt(0)) continue;
    const s = md_(inv_(k, n) * (e + r * d), n);
    if (s === BigInt(0)) continue;
    return bigParaBytes_(r).concat(bigParaBytes_(s));
  }
}
function jwtAviso_(aud, ch) {
  const cache = CacheService.getScriptCache(), chave = 'jwt|' + aud;
  const salvo = cache.get(chave);
  if (salvo) return salvo;
  const cab = b64u_(Utilities.newBlob(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).getBytes());
  const corpo = b64u_(Utilities.newBlob(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:prof.haroldomatos@gmail.com' })).getBytes());
  const jwt = cab + '.' + corpo + '.' + b64u_(assinar_(cab + '.' + corpo, ch.d));
  cache.put(chave, jwt, 6 * 3600);
  return jwt;
}

/* ---------- Aba "Temas Transversais" na planilha de Conteúdo ---------- */
/** Cria a aba (se não existir) e acrescenta uma linha para cada Tema Transversal encontrado nas pastas. */
/* ================================================================== */
/* Mural de avisos: aba "Mural de avisos" na planilha de Configurações */
/* ================================================================== */
const ABA_MURAL = 'Mural de avisos';
const COLS_MURAL = ['Data de publicação', 'Título', 'Mensagem', 'Para quem', 'Destaque', 'Fixo no topo até', 'Notificação no celular?', 'Link (opcional)', 'Publicar?', 'Situação (o robô preenche)', 'Código'];
const NOTAS_MURAL = [
  'Opcional. Em branco: o aviso entra no ar assim que você marcar "Publicar?" = Sim, e o robô anota a data aqui. Com uma data futura, o aviso fica agendado e entra no ar nesse dia (a partir das 6h).',
  'Curto e direto. Ex.: Feriado na sexta-feira (25/10)',
  'O texto completo do aviso. Pode ter várias linhas (Ctrl+Enter ou Alt+Enter quebra a linha dentro da célula).',
  'Escolha na lista: Todas as turmas, um ano inteiro ou uma turma. Para algumas turmas, escreva separado por ponto e vírgula. Ex.: 71; 72',
  'Normal: só no mural.\nPop-up: aparece na frente da tela uma vez, quando o aluno abrir o app.\nFixo no topo: faixa vermelha no alto da página da turma até a data da coluna F.\nPop-up e fixo no topo: os dois.',
  'Só vale para avisos fixos. Último dia em que a faixa aparece. Em branco: fica fixo por 7 dias.',
  'Sim: os celulares com avisos ativados recebem uma notificação (uma vez só, quando o aviso entra no ar).',
  'Opcional. Um endereço (https://...) que vira o botão "Abrir link" no aviso.',
  'Marque Sim só quando o aviso estiver pronto. Enquanto estiver Não ou em branco, é um rascunho e ninguém vê.',
  'Preenchida pelo robô: mostra se o aviso está no ar, agendado ou se falta alguma coisa.',
  'Uso interno do robô. Não apague.'
];
function abaMural_() {
  const ss = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG);
  let sh = ss.getSheetByName(ABA_MURAL);
  if (sh) return sh;
  sh = ss.insertSheet(ABA_MURAL);
  const n = COLS_MURAL.length, linhas = 400;
  sh.getRange(1, 1, 1, n).setValues([COLS_MURAL]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#B42B2B').setWrap(true).setVerticalAlignment('middle');
  sh.getRange(1, 1, 1, n).setNotes([NOTAS_MURAL]);
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 42);
  [120, 220, 380, 150, 170, 120, 120, 180, 90, 260, 80].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(2, 3, linhas, 1).setWrap(true);
  sh.getRange(2, 1, linhas, n).setVerticalAlignment('top');
  const data = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Digite uma data, ex.: 25/10/2026').build();
  sh.getRange(2, 1, linhas, 1).setDataValidation(data).setNumberFormat('dd/MM/yyyy');
  sh.getRange(2, 6, linhas, 1).setDataValidation(data).setNumberFormat('dd/MM/yyyy');
  const conf = lerConfig_();
  const turmas = [].concat.apply([], Object.keys(conf.turmas).sort().map(a => conf.turmas[a]));
  const para = ['Todas as turmas', '7º ano', '8º ano', '9º ano'].concat(turmas);
  sh.getRange(2, 4, linhas, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(para, true).setAllowInvalid(true).setHelpText('Escolha na lista ou escreva turmas separadas por ponto e vírgula, ex.: 71; 72').build());
  sh.getRange(2, 5, linhas, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Normal', 'Pop-up', 'Fixo no topo', 'Pop-up e fixo no topo'], true).build());
  const simNao = SpreadsheetApp.newDataValidation().requireValueInList(['Sim', 'Não'], true).build();
  sh.getRange(2, 7, linhas, 1).setDataValidation(simNao);
  sh.getRange(2, 9, linhas, 1).setDataValidation(simNao);
  sh.getRange(2, 10, linhas, 1).setFontColor('#5B6472').setFontStyle('italic');
  sh.hideColumns(11);
  return sh;
}
function lerMural_(dados) {
  const sh = abaMural_();
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const hoje = fmt(new Date(), 'yyyy-MM-dd');
  const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const props = PropertiesService.getScriptProperties();
  const porAno = {}, todas = [];
  dados.anos.forEach(a => { porAno[a.ano] = a.turmas; a.turmas.forEach(t => todas.push(t)); });
  const ult = sh.getLastRow();
  const linhas = ult > 1 ? sh.getRange(2, 1, ult - 1, COLS_MURAL.length).getValues() : [];
  const itens = [], situacao = [];
  const isoDe = v => (v instanceof Date && !isNaN(v)) ? fmt(v, 'yyyy-MM-dd') : '';
  linhas.forEach((l, i) => {
    const linha = i + 2;
    const titulo = String(l[1] || '').trim(), texto = String(l[2] || '').trim();
    if (!titulo && !texto) { situacao.push(['']); return; }
    let id = String(l[10] || '').trim();
    if (!id) { id = 'm' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); sh.getRange(linha, 11).setValue(id); }
    if (!titulo || !texto) { situacao.push(['⚠ Falta ' + (!titulo ? 'o título' : 'a mensagem')]); return; }
    if (!sim_(l[8])) { situacao.push(['Rascunho · marque "Publicar?" = Sim quando estiver pronto']); return; }
    let data = isoDe(l[0]);
    const semData = !data;
    if (semData) data = hoje;
    if (data > hoje) { situacao.push(['Agendado para ' + dm(data)]); return; }
    // Para quem
    const p = semAcento_(l[3]);
    let ts = [];
    if (!p || p.indexOf('toda') >= 0) ts = todas.slice();
    else {
      (p.match(/(^|[^\d])[789]\s*(º|°|o\b|ano)/g) || []).forEach(x => { const a = x.match(/[789]/)[0]; (porAno[a] || []).forEach(t => ts.push(t)); });
      (p.match(/\b\d{2}\b/g) || []).forEach(t => { if (todas.indexOf(t) >= 0) ts.push(t); });
    }
    ts = ts.filter((t, k) => ts.indexOf(t) === k);
    if (!ts.length) { situacao.push(['⚠ Não reconheci a coluna "Para quem". Use a lista ou escreva, ex.: 71; 72']); return; }
    if (semData) sh.getRange(linha, 1).setValue(new Date());
    const dest = semAcento_(l[4]);
    const popup = dest.indexOf('pop') >= 0, fixo = dest.indexOf('fix') >= 0;
    let fixoAte = '';
    if (fixo) fixoAte = isoDe(l[5]) || fmt(new Date(Date.parse(data + 'T12:00:00') + 7 * 864e5), 'yyyy-MM-dd');
    let link = String(l[7] || '').trim();
    if (link && !/^https?:\/\//i.test(link)) link = '';
    const notificar = sim_(l[6]);
    itens.push({ id: id, data: data, titulo: titulo.slice(0, 120), texto: texto.slice(0, 1500), turmas: ts, todas: ts.length === todas.length, popup: popup, fixoAte: fixoAte, link: link, notificar: notificar });
    situacao.push([null]); // preenchida depois das notificações
    situacao[situacao.length - 1].item = itens[itens.length - 1];
  });
  itens.sort((a, b) => b.data.localeCompare(a.data));
  return {
    itens: itens.slice(0, 80),
    escreverSituacao: () => {
      if (!situacao.length) return;
      const out = situacao.map(r => {
        const m = r.item;
        if (!m) return [r[0]];
        let t = 'No ar desde ' + dm(m.data);
        if (m.fixoAte) t += m.fixoAte >= hoje ? ' · fixo no topo até ' + dm(m.fixoAte) : ' · já saiu do topo';
        if (m.popup) t += ' · pop-up';
        if (m.notificar) t += props.getProperty('mural-' + m.id) ? ' · notificação enviada' : ' · notificação na fila';
        return [t];
      });
      sh.getRange(2, 10, out.length, 1).setValues(out);
    }
  };
}

/* ------------------------------------------------------------------ */
/* Avisos escritos no Painel do professor. Cada aviso vira uma linha    */
/* da aba "Mural de avisos" (a planilha continua sendo o registro) e    */
/* o robô se atualiza em seguida para publicar e notificar.            */
/* ------------------------------------------------------------------ */
function avisoProfessor_(b) {
  try {
    if (!tokenValido_(String(b.tok || ''))) return { ok: false, sair: true, erro: 'Sua entrada de professor expirou. Entre de novo no modo professor.' };
    const sh = abaMural_();
    const acao = String(b.acao || 'novo');
    if (acao === 'lista') {
      const ult = sh.getLastRow();
      if (ult < 2) return { ok: true, lista: [] };
      const ini = Math.max(2, ult - 39);
      const v = sh.getRange(ini, 1, ult - ini + 1, COLS_MURAL.length).getValues();
      const lista = [];
      v.forEach(l => {
        const titulo = String(l[1] || '').trim();
        if (!titulo) return;
        lista.push({ id: String(l[10] || ''), titulo: titulo.slice(0, 120), texto: String(l[2] || ''), para: String(l[3] || 'Todas as turmas'), destaque: String(l[4] || 'Normal'),
          fixoAte: (l[5] instanceof Date && !isNaN(l[5])) ? Utilities.formatDate(l[5], GEO.FUSO, 'yyyy-MM-dd') : '',
          notificar: sim_(l[6]), publicado: sim_(l[8]), situacao: String(l[9] || ''),
          data: (l[0] instanceof Date && !isNaN(l[0])) ? Utilities.formatDate(l[0], GEO.FUSO, 'dd/MM/yyyy') : '' });
      });
      return { ok: true, lista: lista.reverse().slice(0, 8) };
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let id = '';
    try {
      if (acao === 'editar') {
        id = String(b.id || '');
        const ult = sh.getLastRow();
        const ids = ult > 1 ? sh.getRange(2, 11, ult - 1, 1).getValues() : [];
        const k = ids.findIndex(r => String(r[0]) === id);
        if (!id || k < 0) return { ok: false, erro: 'Não encontrei este aviso na planilha.' };
        const titulo = String(b.titulo || '').trim().slice(0, 120), texto = String(b.texto || '').trim().slice(0, 1500);
        if (!titulo || !texto) return { ok: false, erro: 'Escreva o título e a mensagem.' };
        const conf = lerConfig_();
        const validas = [].concat.apply([], Object.keys(conf.turmas).map(x => conf.turmas[x]));
        const para = [].concat(b.para || []).map(String);
        let paraTxt = 'Todas as turmas';
        if (para.length && para.indexOf('todas') < 0) {
          const partes = para.filter(x => /^[789]$/.test(x)).map(x => x + 'º ano').concat(para.filter(x => validas.indexOf(x) >= 0));
          if (!partes.length) return { ok: false, erro: 'Escolha para quem é o aviso.' };
          paraTxt = partes.join('; ');
        }
        const dest = { normal: 'Normal', popup: 'Pop-up', fixo: 'Fixo no topo', popupfixo: 'Pop-up e fixo no topo' }[String(b.destaque || 'normal')] || 'Normal';
        const dia = iso => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? new Date(String(iso) + 'T12:00:00') : '';
        sh.getRange(k + 2, 2, 1, 5).setValues([[titulo, texto, paraTxt, dest, /fixo/i.test(dest) ? dia(b.fixoAte) : '']]);
      } else if (acao === 'tirar') {
        id = String(b.id || '');
        const ult = sh.getLastRow();
        const ids = ult > 1 ? sh.getRange(2, 11, ult - 1, 1).getValues() : [];
        const k = ids.findIndex(r => String(r[0]) === id);
        if (!id || k < 0) return { ok: false, erro: 'Não encontrei este aviso na planilha.' };
        sh.getRange(k + 2, 9).setValue('Não');
        sh.getRange(k + 2, 10).setValue('Tirado do ar pelo painel em ' + Utilities.formatDate(new Date(), GEO.FUSO, 'dd/MM HH:mm'));
      } else {
        const titulo = String(b.titulo || '').trim().slice(0, 120), texto = String(b.texto || '').trim().slice(0, 1500);
        if (!titulo || !texto) return { ok: false, erro: 'Escreva o título e a mensagem.' };
        const conf = lerConfig_();
        const validas = [].concat.apply([], Object.keys(conf.turmas).map(k => conf.turmas[k]));
        const para = [].concat(b.para || []).map(String);
        let paraTxt = 'Todas as turmas';
        if (para.length && para.indexOf('todas') < 0) {
          const partes = para.filter(x => /^[789]$/.test(x)).map(x => x + 'º ano').concat(para.filter(x => validas.indexOf(x) >= 0));
          if (!partes.length) return { ok: false, erro: 'Escolha para quem é o aviso.' };
          paraTxt = partes.join('; ');
        }
        const dest = { normal: 'Normal', popup: 'Pop-up', fixo: 'Fixo no topo', popupfixo: 'Pop-up e fixo no topo' }[String(b.destaque || 'normal')] || 'Normal';
        const dia = iso => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? new Date(String(iso) + 'T12:00:00') : '';
        id = 'm' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
        sh.appendRow([dia(b.data), titulo, texto, paraTxt, dest, dest.indexOf('Fixo') >= 0 || dest.indexOf('fixo') >= 0 ? dia(b.fixoAte) : '',
          b.notificar ? 'Sim' : 'Não', '', 'Sim', 'Enviado pelo painel do professor', id]);
      }
    } finally { lock.releaseLock(); }
    agendarAtualizacaoPainel_();
    return { ok: true, id: id, versao: VERSAO_ROBO };
  } catch (err) {
    return { ok: false, erro: 'O robô não conseguiu gravar o aviso: ' + err };
  }
}
/* ------------------------------------------------------------------ */
/* Painel do professor (v22): agenda, notas, rascunhos e ajustes        */
/* ------------------------------------------------------------------ */
function painelAcao_(b) {
  try {
    if (!tokenValido_(String(b.tok || ''))) return { ok: false, sair: true, erro: 'Sua entrada de professor expirou. Entre de novo no modo professor.' };
    const a = String(b.acao || '');
    if (a === 'agenda.criar' || a === 'agenda.editar' || a === 'agenda.apagar') return agendaPainel_(a, b);
    if (a === 'notas') return notasPainel_(b);
    if (a === 'rasc.lista') return { ok: true, lista: rascunhos_() };
    if (a === 'rasc.publicar') return publicarRascunho_(String(b.id || ''));
    if (a === 'rasc.aval') return liberarAvaliacao_(String(b.id || ''), String(b.modo || ''), String(b.prazo || ''));
    if (a === 'oc.mudar') return ocultosMudar_(b);
    if (a === 'fix.ler') return { ok: true, fix: fixConf_() };
    if (a === 'fix.salvar') return fixSalvar_(b);
    if (a === 'top.liberar') return topLiberar_(b);
    if (a === 'top.titulos') return topTitulos_(b);
    if (a === 'esc.listar') return escListar_(b);
    if (a === 'esc.salvar') return escSalvar_(b);
    if (a === 'conf.ler') return confLer_();
    if (a === 'conf.salvar') return confSalvar_(b);
    return { ok: false, erro: 'Ação desconhecida.' };
  } catch (err) {
    return { ok: false, erro: 'O robô não conseguiu concluir: ' + err };
  }
}
function agendaTurma_(t) { return CalendarApp.getCalendarsByName(GEO.PREFIXO_AGENDA + t)[0]; }
/** Título no padrão que o robô entende (o tipo e o capítulo saem do título). */
function tituloEvento_(e) {
  const cap = String(e.cap || '').replace(/[^\dt]/g, ''), nome = String(e.nome || '').trim().slice(0, 90), livre = String(e.titulo || '').trim().slice(0, 120);
  const n = cap.replace(/^t/, '');
  switch (String(e.tipo)) {
    case 'caderno': return 'Entrega do caderno · Cap. ' + n + (nome ? ' – ' + nome : '');
    case 'atividade': return 'Atividade de fixação · Cap. ' + n + (nome ? ' – ' + nome : '');
    case 'tema': return 'Aula de aprofundamento ' + n + (nome ? ' – ' + nome : '');
    case 'avaliacao': return /avaliac|prova|teste|simulado/.test(semAcento_(livre)) ? livre : 'Avaliação' + (livre ? ' · ' + livre : '');
    case 'semaula': return 'Sem aula' + (livre ? ' · ' + livre : '');
    default: return livre || 'Aviso';
  }
}
function agendaPainel_(a, b) {
  const conf = lerConfig_();
  const validas = [].concat.apply([], Object.keys(conf.turmas).map(k => conf.turmas[k]));
  const feitos = [], erros = [];
  const apagar = itens => [].concat(itens || []).forEach(it => {
    const cal = agendaTurma_(String(it.turma || ''));
    if (!cal) { erros.push('Agenda da turma ' + it.turma + ' não encontrada'); return; }
    const ev = cal.getEventById(String(it.id || ''));
    if (ev) { ev.deleteEvent(); feitos.push(it.turma); }
  });
  const e = b.evento || {};
  const ts = [].concat(e.turmas || []).map(String).filter(t => validas.indexOf(t) >= 0);
  if (a !== 'agenda.apagar') {
    // confere antes de apagar o evento antigo (na edição), para não perder a data
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.data || ''))) return { ok: false, erro: 'Escolha a data.' };
    if (!ts.length) return { ok: false, erro: 'Escolha pelo menos uma turma.' };
  }
  if (a !== 'agenda.criar') apagar(b.itens);
  if (a !== 'agenda.apagar') {
    const titulo = tituloEvento_(e);
    const desc = String(e.desc || '').trim().slice(0, 1500);
    const [y, m, d] = e.data.split('-').map(Number);
    const hora = String(e.hora || '').match(/^(\d{1,2}):(\d{2})$/);
    ts.forEach(t => {
      const cal = agendaTurma_(t);
      if (!cal) { erros.push('Agenda da turma ' + t + ' não encontrada'); return; }
      if (hora) { const ini = new Date(y, m - 1, d, +hora[1], +hora[2]); cal.createEvent(titulo, ini, new Date(ini.getTime() + 60 * 6e4), { description: desc }); }
      else cal.createAllDayEvent(titulo, new Date(y, m - 1, d), { description: desc });
      feitos.push(t);
    });
  }
  agendarAtualizacaoPainel_();
  return { ok: !erros.length || feitos.length > 0, erro: erros.join(' · '), feitos: feitos };
}
function notasPainel_(b) {
  const ss = planilhaNotas_();
  const abas = ss.getSheets().filter(x => /º ano/.test(x.getName())).map(x => ({ gid: String(x.getSheetId()), nome: x.getName() }));
  const gid = String(b.gid || (abas.length ? abas[abas.length - 1].gid : ''));
  const sh = ss.getSheets().filter(x => String(x.getSheetId()) === gid)[0];
  if (!sh) return { ok: true, abas: abas, url: ss.getUrl() };
  const ano = (sh.getName().match(/([789])º/) || [])[1] || '';
  const conf = lerConfig_();
  const turmas = conf.turmas[ano] || [];
  const ult = sh.getLastRow();
  const v = ult > 1 ? sh.getRange(2, 1, ult - 1, 7).getValues() : [];
  const porTurma = {};
  turmas.forEach(t => {
    const feitos = v.filter(l => String(l[2]) === t).map(l => ({ nome: String(l[3] || l[4] || ''), nota: l[6] === '' ? null : Number(l[6]) }));
    const ja = feitos.map(f => chaveNome_(f.nome));
    const lista = alunosDaTurma_(t);
    porTurma[t] = { feitos: feitos.sort((x, y) => x.nome.localeCompare(y.nome)), faltam: lista.filter(n => ja.indexOf(chaveNome_(n)) < 0), total: lista.length };
  });
  return { ok: true, abas: abas, gid: gid, nome: sh.getName(), turmas: porTurma, url: ss.getUrl() + '#gid=' + gid };
}
/** Docs marcados com [rascunho] ou [teste] dentro da pasta do app. */
function rascunhos_() {
  const out = [];
  const varre = (pasta, caminho, nivel) => {
    const fs = pasta.getFilesByType(MimeType.GOOGLE_DOCS);
    while (fs.hasNext()) {
      const f = fs.next(), nome = f.getName();
      if (/^\s*\[\s*(rascunho|teste)/i.test(nome)) out.push({ id: f.getId(), nome: nome, local: caminho.join(' · '), url: f.getUrl(), atualizado: f.getLastUpdated().toISOString(), marca: /teste/i.test(nome.slice(0, 12)) ? 'teste' : 'rascunho' });
    }
    if (nivel >= 3) return;
    const ps = pasta.getFolders();
    while (ps.hasNext()) { const p = ps.next(); varre(p, caminho.concat(p.getName()), nivel + 1); }
  };
  varre(DriveApp.getFolderById(GEO.PASTA_APP), [], 0);
  return out.sort((x, y) => y.atualizado.localeCompare(x.atualizado)).slice(0, 60);
}
function publicarRascunho_(id) {
  if (!rascunhos_().some(r => r.id === id)) return { ok: false, erro: 'Este documento não está mais marcado como rascunho.' };
  const f = DriveApp.getFileById(id);
  const novo = f.getName().replace(/^\s*\[\s*(rascunho|teste)\s*\]?\s*/i, '');
  const pais = f.getParents();
  if (pais.hasNext()) {
    const ir = pais.next().getFilesByName(novo);
    while (ir.hasNext()) { const o = ir.next(); if (o.getId() !== id && !o.isTrashed()) return { ok: false, erro: 'Já existe na pasta um documento chamado “' + novo + '”. Renomeie ou apague o antigo antes de publicar.' }; }
  }
  f.setName(novo);
  agendarAtualizacaoPainel_();
  return { ok: true, nome: novo };
}
/**
 * v25: botão "Liberar para os alunos" da aula também decide o destino da avaliação.
 *   modo 'teste'  → "[teste] N Avaliação" (só no modo professor)
 *   modo 'alunos' → grava "Prazo: dd/mm/aaaa" no Doc e tira a marca do nome
 */
function liberarAvaliacao_(id, modo, prazo) {
  if (!rascunhos_().some(r => r.id === id)) return { ok: false, erro: 'A avaliação não está mais marcada como rascunho ou teste.' };
  const f = DriveApp.getFileById(id);
  const base = f.getName().replace(/^\s*\[\s*(rascunho|teste)\s*\]?\s*/i, '');
  if (modo === 'teste') { f.setName('[teste] ' + base); agendarAtualizacaoPainel_(); return { ok: true, nome: f.getName() }; }
  if (modo !== 'alunos') return { ok: false, erro: 'Escolha o que fazer com a avaliação.' };
  const m = prazo.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { ok: false, erro: 'Escolha a data do prazo.' };
  const pais = f.getParents();
  if (pais.hasNext()) {
    const ir = pais.next().getFilesByName(base);
    while (ir.hasNext()) { const o = ir.next(); if (o.getId() !== id && !o.isTrashed()) return { ok: false, erro: 'Já existe na pasta um documento chamado “' + base + '”. Renomeie ou apague o antigo antes de liberar.' }; }
  }
  const linha = 'Prazo: ' + m[3] + '/' + m[2] + '/' + m[1];
  const corpo = DocumentApp.openById(id).getBody();
  const ps = corpo.getParagraphs();
  let feito = false;
  for (let i = 0; i < ps.length && !feito; i++) if (/^\s*prazo[^:]*:/i.test(ps[i].getText())) { ps[i].setText(linha); feito = true; }
  if (!feito) corpo.insertParagraph(0, linha);
  f.setName(base);
  agendarAtualizacaoPainel_();
  return { ok: true, nome: base, prazo: linha };
}
/* ------------------------------------------------------------------ */
/* v26: ocultar e exibir conteúdo por turma                             */
/* ------------------------------------------------------------------ */
/**
 * Fica numa propriedade do script ("ocultos"), nunca no Drive: { i: { "7|13|atividade": ["72"] }, t: { "72": ["atividade"] } }
 *   i = item por item: ano | capítulo (13) ou aula de aprofundamento (t1) | parte (resumo, atividade, aula, aval)
 *   t = tipo inteiro por turma: resumo, atividade (de fixação), tema (aulas de aprofundamento), aval (avaliativas)
 * Ocultar a aula de aprofundamento esconde também a atividade e a avaliativa dela.
 */
function ocultosLer_() {
  try { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty('ocultos') || '{}'); return { i: o.i || {}, t: o.t || {} }; }
  catch (e) { return { i: {}, t: {} }; }
}
function ocultoPara_(oc, ano, id, parte, turma) {
  if (!oc) return false;
  id = String(id);
  const tema = id.charAt(0) === 't', k = ano + '|' + id + '|', tipos = (oc.t || {})[turma] || [];
  const em = l => (l || []).indexOf(turma) >= 0;
  const tipo = parte === 'aval' ? 'aval' : tema ? 'tema' : parte;
  if (em((oc.i || {})[k + parte]) || tipos.indexOf(tipo) >= 0) return true;
  return tema && parte !== 'aula' && (em((oc.i || {})[k + 'aula']) || tipos.indexOf('tema') >= 0);
}
function turmasOcultas_(oc, a, id, parte) { return (a.turmas || []).filter(t => ocultoPara_(oc, String(a.ano), id, parte, t)); }
function eventoOculto_(dados, turma, e) {
  if (!e.cap || !dados.ocultos) return false;
  const a = (dados.anos || []).filter(x => (x.turmas || []).indexOf(turma) >= 0)[0];
  if (!a) return false;
  const ano = String(a.ano), oc = dados.ocultos;
  if (e.tipo === 'atividade') return ocultoPara_(oc, ano, e.cap, 'atividade', turma);
  if (e.tipo === 'caderno') return ocultoPara_(oc, ano, e.cap, 'resumo', turma);
  if (e.tipo === 'tema') return ocultoPara_(oc, ano, e.cap, 'aula', turma) || (ocultoPara_(oc, ano, e.cap, 'atividade', turma) && ocultoPara_(oc, ano, e.cap, 'aval', turma));
  return false;
}
/** Painel: liga ou desliga uma turma num item (chave) ou num tipo inteiro (tipo). Devolve a lista toda. */
function ocultosMudar_(b) {
  const turma = String(b.turma || ''), ocultar = !!b.oculto;
  if (!/^\d{2}$/.test(turma)) return { ok: false, erro: 'Turma inválida.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'O robô está ocupado agora. Tente de novo em alguns segundos.' };
  try {
    const oc = ocultosLer_();
    if (b.chave) {
      const k = String(b.chave);
      if (!/^\d\|t?\d+\|(resumo|atividade|aula|aval)$/.test(k)) return { ok: false, erro: 'Item inválido.' };
      const l = (oc.i[k] || []).filter(x => x !== turma);
      if (ocultar) l.push(turma);
      if (l.length) oc.i[k] = l.sort(); else delete oc.i[k];
    } else if (b.tipo) {
      const tp = String(b.tipo);
      if (['resumo', 'atividade', 'tema', 'aval'].indexOf(tp) < 0) return { ok: false, erro: 'Tipo inválido.' };
      const l = (oc.t[turma] || []).filter(x => x !== tp);
      if (ocultar) l.push(tp);
      if (l.length) oc.t[turma] = l; else delete oc.t[turma];
    } else return { ok: false, erro: 'Nada para mudar.' };
    PropertiesService.getScriptProperties().setProperty('ocultos', JSON.stringify(oc));
    agendarAtualizacaoPainel_();
    return { ok: true, ocultos: oc };
  } finally { lock.releaseLock(); }
}
/* ------------------------------------------------------------------ */
/* v31: resumo liberado aos poucos, por tópicos (títulos "##" do Doc)   */
/* ------------------------------------------------------------------ */
/** { idDoDoc: quantos tópicos os alunos veem } — resumo sem entrada = inteiro. */
function topLer_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('topLib') || '{}') || {}; } catch (e) { return {}; }
}
/** Corta o resumo no fim do tópico liberado. Publica cap.ntop (total de tópicos) e, se cortado, cap.top = {lib, total}; o PDF some até liberar tudo. */
/** Onde começa cada tópico. Resumo de capítulo: títulos "## ". Aula de aprofundamento: linhas inteiras em negrito
    que começam com número ou letra ("**1. …**", "**1 …**", "**A: …**"); se não houver, os "## ". */
function topicosDe_(lin, modo) {
  const h2 = [], neg = [];
  lin.forEach((l, i) => {
    if (/^## /.test(l)) h2.push({ i: i, t: l.slice(3).trim() });
    if (/^\*\*((\d{1,2}|[A-Z])\s*[.:)–-](?!\d)|\d{1,2}\s+[A-Za-zÀ-ú])/.test(l)) neg.push({ i: i, t: l.replace(/\*\*/g, '').trim() });
  });
  return modo === 'tema' && neg.length >= 2 ? neg : h2;
}
/** Corta o texto no fim do tópico liberado. Publica obj.ntop e, se cortado, obj.top = {lib, total}; o PDF some até liberar tudo. */
function topicosAplicar_(obj, lib, modo) {
  const lin = String(obj.resumo || '').split('\n'), tp = topicosDe_(lin, modo), ntop = tp.length;
  obj.ntop = ntop;
  delete obj.top;
  if (!lib || ntop < 2 || lib >= ntop) return;
  const corte = lin.slice(0, tp[lib].i);
  while (corte.length && (/^\s*$/.test(corte[corte.length - 1]) || /^#{1,3} /.test(corte[corte.length - 1]))) corte.pop();   // sem título solto no fim
  obj.resumo = corte.join('\n');
  obj.top = { lib: lib, total: ntop };
  obj.pdf = '';
}
/** Painel: títulos de todos os tópicos de um resumo (para o professor marcar até onde liberar). */
function topTitulos_(b) {
  const doc = String(b.doc || '').replace(/[^\w-]/g, '');
  if (!doc) return { ok: false, erro: 'Resumo não encontrado.' };
  try {
    const txt = docParaTexto_(DocumentApp.openById(doc));
    return { ok: true, titulos: topicosDe_(txt.split('\n'), b.tema ? 'tema' : 'cap').map(x => x.t), texto: txt };   // v35: o texto inteiro, só para o professor
  } catch (e) { return { ok: false, erro: 'Não consegui ler o Doc do resumo.' }; }
}
/** Painel: quantos tópicos de um resumo os alunos veem (n = 0: tudo). */
function topLiberar_(b) {
  const doc = String(b.doc || '').replace(/[^\w-]/g, ''), n = parseInt(b.n, 10);
  if (!doc) return { ok: false, erro: 'Resumo não encontrado.' };
  if (!(n >= 0 && n <= 99)) return { ok: false, erro: 'Número de tópicos inválido.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'O robô está ocupado agora. Tente de novo em alguns segundos.' };
  try {
    const t = topLer_();
    if (n === 0) delete t[doc]; else t[doc] = n;
    PropertiesService.getScriptProperties().setProperty('topLib', JSON.stringify(t));
    agendarAtualizacaoPainel_();
    return { ok: true, lib: n };
  } finally { lock.releaseLock(); }
}
/* ------------------------------------------------------------------ */
/* v28: Atividades de Fixação no app (valem a Nota 2)                    */
/* ------------------------------------------------------------------ */
/** Prazo das fixações: { modo: 'unico' | 'cada', u: { '4': '2026-12-20' } } (propriedade do script; vale para todas as turmas e anos). */
function fixConf_() {
  try { const o = JSON.parse(PropertiesService.getScriptProperties().getProperty('fixPrazo') || '{}'); return { modo: o.modo === 'cada' ? 'cada' : 'unico', u: o.u || {} }; }
  catch (e) { return { modo: 'unico', u: {} }; }
}
/** Prazo de uma fixação: o prazo único da unidade; no modo "cada", o "Prazo:" do Doc (se faltar, o da unidade). */
function prazoFix_(conf, unidade, prazoDoc) {
  if (conf.modo === 'cada' && prazoDoc) return prazoDoc;
  return (conf.u || {})[String(unidade)] || prazoDoc || '';
}
function fixSalvar_(b) {
  const modo = b.modo === 'cada' ? 'cada' : 'unico', u = {};
  Object.keys(b.u || {}).forEach(k => { const v = String(b.u[k] || ''); if (/^\d$/.test(k) && /^\d{4}-\d{2}-\d{2}$/.test(v)) u[k] = v; });
  PropertiesService.getScriptProperties().setProperty('fixPrazo', JSON.stringify({ modo: modo, u: u }));
  agendarAtualizacaoPainel_();
  return { ok: true, fix: { modo: modo, u: u } };
}
/** Depois do prazo, o app pode mostrar a resposta certa e o comentário de cada questão (antes disso, nada sai do robô). */
function gabaritoDepoisDoPrazo_(b) {
  try {
    let info = avaliacaoPublicada_(String(b.doc || ''));
    if (!info) return { ok: false, erro: 'Esta atividade não está mais disponível.' };
    const prof = !!(b.profTok && tokenValido_(String(b.profTok)));
    if (!info.aval.teste && !prof && !encerrada_(info.aval.prazo)) return { ok: false, erro: 'O gabarito aparece depois do prazo.' };
    if (prof) info = Object.assign({}, info, { aval: Object.assign({}, info.aval, { teste: true }) });   // a correção do teste do professor está na aba "(teste)"
    const lido = lerAvaliacao_(DocumentApp.openById(info.aval.doc).getBody().getText(), !!info.fix);
    const r = { ok: true, qs: lido.perguntas.map(p => p.esc ? { h: hashTexto_(p.q), esc: p.esc, e: p.e || '' } : { h: hashTexto_(p.q), c: hashTexto_(p.a[p.c]), e: p.e || '' }) };
    // v30: nota corrigida da questão escrita (só do próprio aluno: o app manda a chave secreta que recebeu ao enviar)
    const tok = String(b.tok || '').replace(/[^\w-]/g, '');
    if (tok) { const lin = linhaPorTok_(abaNotas_(info), tok); if (lin) r.meu = { nota: lin.nota, esc: lin.cor.esc || {}, situ: lin.situ }; }
    return r;
  } catch (err) { return { ok: false, erro: 'Não foi possível buscar o gabarito agora.' }; }
}
const CHAVES_CONF_ = [
  ['mensagem', 'mensagem da tela inicial', 'Mensagem da tela inicial', 'Faixa amarela na página inicial do app (em branco: sem faixa)'],
  ['duvidas', 'caixa de duvidas', 'Caixa de dúvidas', 'Mostrar a caixa de dúvidas no app (Sim/Não)'],
  ['duvPorDia', 'duvidas por aluno', 'Dúvidas por aluno por dia', 'Quantas dúvidas cada estudante pode enviar por dia (de 1 a 5)'],
  ['avisoNovo', 'aviso de atividade nova', 'Aviso de atividade nova', 'Avisar no app quando sair atividade nova (Sim/Não)'],
  ['vespera', 'lembrete na vespera', 'Lembrete na véspera', 'Horário do lembrete na véspera (ex.: 18:00)'],
  ['dia', 'lembrete no dia', 'Lembrete no dia', 'Horário do lembrete no dia (ex.: 07:00)']
];
function confLer_() {
  const c = lerConfig_();
  const sm = SpreadsheetApp.openById(GEO.PLANILHA_MENSAGENS).getSheets()[0];
  const v = sm.getDataRange().getDisplayValues();
  const msgs = v.slice(1).map((l, i) => ({ linha: i + 2, tipo: String(l[0] || ''), texto: String(l[1] || ''), ativo: !String(l[2] || '').trim() || sim_(l[2]) })).filter(m => m.texto.trim());
  return { ok: true, valores: { mensagem: c.mensagem || '', duvidas: c.duvidas !== false, duvPorDia: c.duvPorDia || 1, avisoNovo: c.avisoNovo !== false, vespera: c.lembreteVespera || '', dia: c.lembreteDia || '' },
    mensagens: msgs, urlConfig: SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getUrl(), urlMensagens: sm.getParent().getUrl() };
}
function confSalvar_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getSheets()[0];
    const v = sh.getDataRange().getDisplayValues();
    const val = b.valores || {};
    const fmt = (k, x) => (k === 'duvidas' || k === 'avisoNovo') ? (x ? 'Sim' : 'Não') : k === 'duvPorDia' ? String(Math.max(1, Math.min(5, parseInt(x, 10) || 1))) : String(x == null ? '' : x).replace(/^[=+\-@]/, "'$&").slice(0, 300);
    CHAVES_CONF_.forEach(([k, chave, rotulo, desc]) => {
      if (!(k in val)) return;
      if ((k === 'vespera' || k === 'dia') && val[k] && !/^\d{1,2}:\d{2}$/.test(String(val[k]))) return;
      const i = v.findIndex(l => semAcento_(l[0]).indexOf(chave) === 0);
      if (i >= 0) sh.getRange(i + 1, 2).setValue(fmt(k, val[k]));
      else sh.appendRow([rotulo, fmt(k, val[k]), desc]);
    });
    const sm = SpreadsheetApp.openById(GEO.PLANILHA_MENSAGENS).getSheets()[0];
    [].concat(b.mensagens || []).forEach(m => {
      const ln = parseInt(m.linha, 10);
      if (!(ln >= 2 && ln <= sm.getLastRow())) return;
      const txt = String(m.texto || '').trim().replace(/^[=+\-@]/, "'$&").slice(0, 300);
      sm.getRange(ln, 2, 1, 2).setValues([[txt, m.ativo ? 'Sim' : 'Não']]);
    });
    [].concat(b.novas || []).forEach(m => {
      const txt = String(m.texto || '').trim().replace(/^[=+\-@]/, "'$&").slice(0, 300);
      if (txt) sm.appendRow([{ resumo: 'Resumo', atividade: 'Atividade', unidade: 'Unidade' }[m.tipo] || 'Resumo', txt, 'Sim']);
    });
  } finally { lock.releaseLock(); }
  agendarAtualizacaoPainel_();
  return { ok: true };
}

/** Atualiza o app logo depois de um aviso do painel (em ~20 s), sem esperar a rodada de 5 minutos. */
function agendarAtualizacaoPainel_() {
  try {
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'atualizarPeloPainel').forEach(t => ScriptApp.deleteTrigger(t));
    ScriptApp.newTrigger('atualizarPeloPainel').timeBased().after(20 * 1000).create();
  } catch (e) { Logger.log('Atualização pelo painel: ' + e); }
}
function atualizarPeloPainel() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'atualizarPeloPainel').forEach(t => ScriptApp.deleteTrigger(t));
  atualizar();
}

/* ================================================================== */
/* Conteúdo Geográfico do Dia: aba "Conteúdo do Dia" na planilha de     */
/* Configurações. Cada linha é uma postagem; a aba é também o inventário */
/* (data de publicação, situação e quando a notificação saiu).          */
/* ================================================================== */
const ABA_DIA = 'Conteúdo do Dia';
const COLS_DIA = ['Data de publicação', 'Título', 'Texto (breve)', 'Mídia (link)', 'Fonte / crédito', 'Publicar?', 'Situação (o robô preenche)', 'Notificação enviada em', 'Código'];
const NOTAS_DIA = [
  'Opcional. Em branco: a postagem entra no ar assim que você marcar "Publicar?" = Sim, e o robô anota a data aqui (inventário). Com uma data futura, fica agendada e entra no ar nesse dia (a partir das 6h).',
  'Curto e chamativo. Ex.: Por que o Lençóis Maranhenses tem lagoas no meio das dunas?',
  'Opcional. Um texto breve que acompanha a mídia. Pode ter várias linhas (Ctrl+Enter quebra a linha). Um endereço sozinho numa linha também vira vídeo, imagem ou botão.',
  'Um endereço (https://...): vídeo do YouTube, imagem, arquivo do Drive (foto, vídeo ou PDF), áudio do Spotify ou qualquer site. Arquivos seus do Drive são compartilhados por link automaticamente.',
  'Opcional. De onde veio o conteúdo. Ex.: IBGE, NASA Earth Observatory, canal Nerdologia.',
  'Marque Sim só quando estiver pronto. Enquanto estiver Não ou em branco, é um rascunho e ninguém vê.',
  'Preenchida pelo robô: mostra se a postagem está no ar, agendada ou se falta alguma coisa.',
  'Preenchida pelo robô: data e hora em que a notificação foi enviada para todas as turmas.',
  'Uso interno do robô. Não apague.'
];
function abaDia_() {
  const ss = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG);
  let sh = ss.getSheetByName(ABA_DIA);
  if (sh) return sh;
  sh = ss.insertSheet(ABA_DIA);
  const n = COLS_DIA.length, linhas = 500;
  sh.getRange(1, 1, 1, n).setValues([COLS_DIA]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F').setWrap(true).setVerticalAlignment('middle');
  sh.getRange(1, 1, 1, n).setNotes([NOTAS_DIA]);
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 42);
  [120, 260, 360, 260, 180, 90, 260, 140, 80].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(2, 3, linhas, 1).setWrap(true);
  sh.getRange(2, 1, linhas, n).setVerticalAlignment('top');
  const data = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Digite uma data, ex.: 25/10/2026').build();
  sh.getRange(2, 1, linhas, 1).setDataValidation(data).setNumberFormat('dd/MM/yyyy');
  sh.getRange(2, 6, linhas, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Sim', 'Não'], true).build());
  sh.getRange(2, 7, linhas, 2).setFontColor('#5B6472').setFontStyle('italic');
  sh.getRange(2, 8, linhas, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.hideColumns(9);
  return sh;
}
/** Arquivo do Drive: descobre se é imagem, vídeo ou PDF e garante o compartilhamento por link. Guarda o resultado. */
function midiaDia_(url) {
  if (!url) return { midia: null };
  if (!/^https?:\/\//i.test(url)) return { midia: null, aviso: '⚠ O link da mídia precisa começar com https://' };
  const m = /(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/.exec(url);
  if (!m) return { midia: { url: url, tipo: /\.(png|jpe?g|gif|webp)(\?|#|$)/i.test(url) ? 'imagem' : 'link' } };
  const id = m[1], props = PropertiesService.getScriptProperties(), k = 'diaMid-' + id;
  const salvo = props.getProperty(k);
  if (salvo) return { midia: JSON.parse(salvo) };
  let f;
  try { f = DriveApp.getFileById(id); } catch (e) { return { midia: { url: url, tipo: 'link' }, aviso: '⚠ Não consegui abrir o arquivo do Drive. Confira se ele está compartilhado: "Qualquer pessoa com o link: leitor".' }; }
  const ac = f.getSharingAccess();
  if (ac !== DriveApp.Access.ANYONE && ac !== DriveApp.Access.ANYONE_WITH_LINK) {
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
    catch (e) { return { midia: { url: url, tipo: 'link' }, aviso: '⚠ O arquivo do Drive não está compartilhado por link e não consegui compartilhar. Compartilhe: "Qualquer pessoa com o link: leitor".' }; }
  }
  const mime = f.getMimeType();
  const r = /^image\//.test(mime) ? { url: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600', tipo: 'imagem' }
    : { url: 'https://drive.google.com/file/d/' + id + '/view', tipo: /^video\//.test(mime) ? 'video' : 'drive' };
  props.setProperty(k, JSON.stringify(r));
  return { midia: r };
}
function lerDia_() {
  const sh = abaDia_();
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const hoje = fmt(new Date(), 'yyyy-MM-dd');
  const dma = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
  const props = PropertiesService.getScriptProperties();
  const ult = sh.getLastRow();
  const linhas = ult > 1 ? sh.getRange(2, 1, ult - 1, COLS_DIA.length).getValues() : [];
  const itens = [], situacao = [];
  const isoDe = v => (v instanceof Date && !isNaN(v)) ? fmt(v, 'yyyy-MM-dd') : '';
  linhas.forEach((l, i) => {
    const linha = i + 2;
    const titulo = String(l[1] || '').trim(), texto = String(l[2] || '').trim(), link = String(l[3] || '').trim(), fonte = String(l[4] || '').trim();
    if (!titulo && !texto && !link) { situacao.push({ t: '', env: l[7] }); return; }
    let id = String(l[8] || '').trim();
    if (!id) { id = 'd' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); sh.getRange(linha, 9).setValue(id); }
    if (!titulo) { situacao.push({ t: '⚠ Falta o título', env: l[7] }); return; }
    if (!texto && !link) { situacao.push({ t: '⚠ Falta o texto ou o link da mídia', env: l[7] }); return; }
    if (!sim_(l[5])) { situacao.push({ t: 'Rascunho · marque "Publicar?" = Sim quando estiver pronto', env: l[7] }); return; }
    let data = isoDe(l[0]);
    const semData = !data;
    if (semData) data = hoje;
    if (data > hoje) { situacao.push({ t: 'Agendado para ' + dma(data) + ' (a notificação sai nesse dia)', env: l[7] }); return; }
    const md = midiaDia_(link);
    if (semData) sh.getRange(linha, 1).setValue(new Date());
    const item = { id: id, data: data, titulo: titulo.slice(0, 140), texto: texto.slice(0, 2500), midia: md.midia, fonte: fonte.slice(0, 200) };
    itens.push(item);
    situacao.push({ item: item, aviso: md.aviso || '', env: l[7] });
  });
  itens.sort((a, b) => b.data.localeCompare(a.data));
  return {
    itens: itens.slice(0, 200),
    escreverSituacao: () => {
      if (!situacao.length) return;
      const out = situacao.map(r => {
        if (!r.item) return [r.t, r.env || ''];
        const quando = props.getProperty('dia-' + r.item.id);
        let t = 'No ar desde ' + dma(r.item.data) + (quando ? ' · notificação enviada' : ' · notificação na fila');
        if (r.aviso) t += ' · ' + r.aviso;
        return [t, r.env instanceof Date ? r.env : (quando ? new Date(quando) : '')];
      });
      sh.getRange(2, 7, out.length, 2).setValues(out);
    }
  };
}

/* ================================================================== */
/* Agenda do professor: agenda do Google "GeoEstudos · Professor".      */
/* Nunca entra no arquivo público: só vai ao app com a chave do         */
/* professor, e os lembretes vão só aos celulares inscritos como PROF.  */
/* ================================================================== */
const NOME_AGENDA_PROF = 'GeoEstudos · Professor';
function agendaProf_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('agendaProf');
  if (id) { try { const c = CalendarApp.getCalendarById(id); if (c) return c; } catch (e) { } }
  let cal = CalendarApp.getCalendarsByName(NOME_AGENDA_PROF)[0];
  if (!cal) cal = CalendarApp.createCalendar(NOME_AGENDA_PROF, { summary: 'Tarefas e compromissos do professor. Só aparece no modo professor do GeoEstudos; os alunos nunca veem.', color: CalendarApp.Color.BLUE, timeZone: GEO.FUSO });
  props.setProperty('agendaProf', cal.getId());
  return cal;
}
function eventosProf_(dias) {
  const cal = agendaProf_();
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const ini = new Date(Date.now() - 864e5), fim = new Date(Date.now() + (dias || 60) * 864e5);
  return cal.getEvents(ini, fim).map(e => {
    const diaTodo = e.isAllDayEvent();
    const st = diaTodo ? e.getAllDayStartDate() : e.getStartTime();
    return { id: e.getId().replace(/@.*/, '') + '-' + fmt(st, 'yyyyMMddHHmm'), titulo: e.getTitle() || '(sem título)', descricao: String(e.getDescription() || '').replace(/<[^>]+>/g, ' ').slice(0, 400),
      data: fmt(st, 'yyyy-MM-dd'), hora: diaTodo ? '' : fmt(st, 'HH:mm'), ini: st.getTime() };
  }).sort((a, b) => a.ini - b.ini);
}
function agendaProfPainel_() {
  try {
    const cal = agendaProf_();
    return { nome: NOME_AGENDA_PROF, url: 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(cal.getId()), eventos: eventosProf_(60).slice(0, 60).map(e => ({ titulo: e.titulo, descricao: e.descricao, data: e.data, hora: e.hora })) };
  } catch (e) { return { erro: String(e) }; }
}
/** Lembretes da agenda do professor: na véspera, no dia e 1 hora antes (eventos com horário). */
function lembretesProf_(conf) {
  const props = PropertiesService.getScriptProperties();
  const fmt = (d, f) => Utilities.formatDate(d, GEO.FUSO, f);
  const agora = new Date(), hoje = fmt(agora, 'yyyy-MM-dd'), amanha = fmt(new Date(agora.getTime() + 864e5), 'yyyy-MM-dd');
  const min = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? (+m[1]) * 60 + (+m[2]) : -1; };
  const cur = min(fmt(agora, 'HH:mm'));
  const janela = h => { const i = min(h); return i >= 0 && cur >= i && cur < i + 180; };
  let feitos = {}; try { feitos = JSON.parse(props.getProperty('profAvisados') || '{}'); } catch (e) { }
  const evs = eventosProf_(3), novas = [], iso = agora.toISOString();
  const add = (chave, titulo, texto) => { if (feitos[chave]) return; feitos[chave] = hoje; novas.push({ id: 'p-' + chave, turma: 'PROF', quando: iso, titulo: titulo, texto: texto.slice(0, 220), cap: '', tab: 'profagenda' }); };
  const desc = e => e.titulo + (e.hora ? ' · ' + e.hora : '');
  if (janela(conf.lembreteVespera || '18:00')) evs.filter(e => e.data === amanha).forEach(e => add('v-' + e.id, '🗓️ Amanhã: ' + e.titulo, desc(e) + (e.descricao ? ' · ' + e.descricao : '')));
  if (janela(conf.lembreteDia || '07:00')) evs.filter(e => e.data === hoje).forEach(e => add('d-' + e.id, '🗓️ Hoje: ' + e.titulo, desc(e) + (e.descricao ? ' · ' + e.descricao : '')));
  evs.filter(e => e.hora && e.ini - agora.getTime() <= 60 * 60000 && e.ini > agora.getTime()).forEach(e => add('h-' + e.id, '⏰ Daqui a pouco: ' + e.titulo, 'Às ' + e.hora + (e.descricao ? ' · ' + e.descricao : '')));
  // limpa registros antigos
  const lim = fmt(new Date(agora.getTime() - 4 * 864e5), 'yyyy-MM-dd');
  Object.keys(feitos).forEach(k => { if (feitos[k] < lim) delete feitos[k]; });
  props.setProperty('profAvisados', JSON.stringify(feitos));
  if (!novas.length) return;
  let lista = []; try { lista = JSON.parse(props.getProperty('profNotifs') || '[]'); } catch (e) { }
  const limQ = new Date(Date.now() - 3 * 864e5).toISOString();
  lista = lista.filter(n => n.quando >= limQ).concat(novas).slice(-30);
  props.setProperty('profNotifs', JSON.stringify(lista));
  enviarAvisos_(novas);
}

function prepararAbaTemas_() {
  const ss = SpreadsheetApp.openById(GEO.PLANILHA_CONTEUDO);
  let sh = ss.getSheets().filter(s => semAcento_(s.getName()).indexOf('temas') === 0)[0];
  if (!sh) {
    sh = ss.insertSheet('Temas Transversais', 3);
    sh.appendRow(['Ano', 'Unidade', 'Tema', 'Título do tema', 'Atividade (link do formulário)', 'PDF da aula (link)']);
    sh.getRange(1, 1, 1, 6).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F').setWrap(true);
    sh.setFrozenRows(1);
    [10, 9, 8, 60, 70, 55].forEach((w, i) => sh.setColumnWidth(i + 1, w * 7));
  }
  const tem = {};
  sh.getDataRange().getDisplayValues().slice(1).forEach(l => tem[anoDe_(l[0]) + '-' + parseInt(l[1], 10) + '-' + parseInt(String(l[2]).replace(/\D+/g, ''), 10)] = true);
  const temas = lerDocs_().temas;
  Object.keys(temas).sort().forEach(a => Object.keys(temas[a]).forEach(u => Object.keys(temas[a][u]).forEach(n => {
    const t = temas[a][u][n];
    if (!t.aula || tem[a + '-' + u + '-' + n]) return;
    sh.appendRow([a + 'º ano', +u, +n, t.aula.nome, '', '']);
  })));
}

/* ---------- Imagens dos Docs ---------- */
/* PDFs gerados automaticamente a partir dos Docs (resumos, aulas e atividades dos Temas) */
function pastaPdfs_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('pastaPdfs');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  const p = DriveApp.getFolderById(GEO.PASTA_APP).createFolder('GeoEstudos - PDFs do app (não apagar)');
  props.setProperty('pastaPdfs', p.getId());
  return p;
}
function gerarPdf_(docId, nome) {
  const props = PropertiesService.getScriptProperties();
  const chave = 'pdf-' + docId;
  const velho = props.getProperty(chave);
  const blob = DriveApp.getFileById(docId).getAs(MimeType.PDF).setName(String(nome).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120) + '.pdf');
  const f = pastaPdfs_().createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  props.setProperty(chave, f.getId());
  if (velho && velho !== f.getId()) { try { DriveApp.getFileById(velho).setTrashed(true); } catch (e) { } }
  return 'https://drive.google.com/file/d/' + f.getId() + '/view';
}
function pastaImagens_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('pastaImagens');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  const p = DriveApp.getFolderById(GEO.PASTA_APP).createFolder('GeoEstudos - imagens do app (não apagar)');
  props.setProperty('pastaImagens', p.getId());
  return p;
}
/** Guarda a imagem (uma vez só, mesmo que o Doc seja lido de novo) e devolve um endereço público para o app. */
function imagemPublica_(img) {
  const blob = img.getBlob();
  const bytes = blob.getBytes();
  const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes).map(b => ((b & 255) + 256).toString(16).slice(1)).join('').slice(0, 20);
  const tipo = (blob.getContentType() || 'image/png').split('/')[1].replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
  const nome = 'img-' + hash + '.' + tipo;
  const pasta = pastaImagens_();
  const it = pasta.getFilesByName(nome);
  let f;
  if (it.hasNext()) f = it.next();
  else {
    f = pasta.createFile(blob.setName(nome));
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }
  return 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1600';
}

/* ================================================================== */
/* Caixa de dúvidas                                                    */
/* As dúvidas vão para uma planilha que só o professor vê. As respostas */
/* marcadas para publicar aparecem no app, SEM o nome de quem perguntou. */
/* ================================================================== */
function planilhaDuvidas_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('planilhaDuvidas');
  if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) { } }
  const ss = SpreadsheetApp.create('GeoEstudos - dúvidas dos alunos (não apagar)');
  DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(GEO.PASTA_APP));
  const sh = ss.getSheets()[0];
  sh.setName('Dúvidas');
  sh.appendRow(['Recebida em', 'Turma', 'Nome (digitado pelo aluno)', 'Sobre', 'Dúvida', 'Sua resposta (escreva aqui)', 'Publicar no app? (Turma / Ano / Não)', 'Código']);
  sh.getRange(1, 1, 1, 8).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F').setWrap(true);
  sh.setFrozenRows(1);
  [16, 7, 24, 26, 55, 55, 22, 10].forEach((w, i) => sh.setColumnWidth(i + 1, w * 7));
  sh.getRange('G2:G1000').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Turma', 'Ano', 'Não'], true).build());
  sh.hideColumns(8);
  props.setProperty('planilhaDuvidas', ss.getId());
  return sh;
}
function prepararConfigDuvidas_() {
  planilhaDuvidas_();
  const sh = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getSheets()[0];
  const tem = sh.getDataRange().getDisplayValues().some(l => semAcento_(l[0]).indexOf('caixa de duvidas') === 0);
  if (!tem) sh.appendRow(['Caixa de dúvidas', 'Sim', 'Mostrar a caixa de dúvidas no app (Sim/Não)']);
  const temLim = sh.getDataRange().getDisplayValues().some(l => semAcento_(l[0]).indexOf('duvidas por aluno') === 0);
  if (!temLim) sh.appendRow(['Dúvidas por aluno por dia', '1', 'Quantas dúvidas cada estudante pode enviar por dia (de 1 a 5)']);
}
function textoSeguro_(s, max) {
  s = String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;   // evita fórmulas na planilha
}
function receberDuvida_(b) {
  try {
    const conf = lerConfig_();
    if (!conf.duvidas) return { ok: false, erro: 'A caixa de dúvidas está fechada no momento.' };
    const validas = [].concat.apply([], Object.keys(conf.turmas).map(k => conf.turmas[k]));
    const turma = String(b.turma || '');
    const nome = textoSeguro_(b.nome, 60), sobre = textoSeguro_(b.sobre, 90), texto = textoSeguro_(b.texto, 300);
    if (validas.indexOf(turma) < 0) return { ok: false, erro: 'Escolha a sua turma.' };
    if (nome.replace(/'/g, '').length < 3) return { ok: false, erro: 'Escreva o seu nome.' };
    if (texto.replace(/'/g, '').length < 5) return { ok: false, erro: 'Escreva a sua dúvida.' };
    // Limites contra excesso: por celular e no total do dia
    const cache = CacheService.getScriptCache();
    const dia = Utilities.formatDate(new Date(), GEO.FUSO, 'yyyyMMdd');
    const disp = String(b.aparelho || '').replace(/[^\w-]/g, '').slice(0, 40) || 'sem-id';
    const kA = 'duv|' + dia + '|' + disp, kT = 'duv|' + dia + '|total';
    const nA = parseInt(cache.get(kA) || '0', 10), nT = parseInt(cache.get(kT) || '0', 10);
    const lim = conf.duvPorDia || 1;
    const msgLim = lim === 1 ? 'Você já enviou a sua dúvida de hoje. Amanhã você pode enviar outra, ou pergunte na aula.' : 'Você já enviou ' + lim + ' dúvidas hoje. Amanhã você pode enviar outras, ou pergunte na aula.';
    if (nA >= lim * 3) return { ok: false, erro: msgLim };   // um celular pode ser de irmãos: até 3 estudantes
    // Limite por estudante (nome + turma), confere nas dúvidas recebidas hoje
    try {
      const shD = planilhaDuvidas_(), ultD = shD.getLastRow();
      if (ultD > 1) {
        const ini = Math.max(2, ultD - 400);
        const chave = semAcento_(nome).replace(/[^a-z ]/g, '').replace(/\s+/g, ' ') + '|' + turma;
        const deHoje = shD.getRange(ini, 1, ultD - ini + 1, 3).getValues().filter(l => l[0] instanceof Date && Utilities.formatDate(l[0], GEO.FUSO, 'yyyyMMdd') === dia
          && semAcento_(l[2]).replace(/[^a-z ]/g, '').replace(/\s+/g, ' ') + '|' + String(l[1]) === chave).length;
        if (deHoje >= lim) return { ok: false, erro: msgLim };
      }
    } catch (err) { Logger.log('Limite por aluno: ' + err); }
    if (nT >= 300) return { ok: false, erro: 'Muitas dúvidas hoje. Tente amanhã.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sh = planilhaDuvidas_();
      const cod = Utilities.getUuid().slice(0, 8);
      sh.appendRow([new Date(), turma, nome, sobre, texto, '', 'Não', cod]);
    } finally { lock.releaseLock(); }
    cache.put(kA, String(nA + 1), 21600); cache.put(kT, String(nT + 1), 21600);
    // Aviso por e-mail ao professor (no máximo 40 por dia)
    try {
      if (nT < 40) {
        const url = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('planilhaDuvidas')).getUrl();
        MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'GeoEstudos · nova dúvida · Turma ' + turma,
          'Turma ' + turma + ' · ' + nome + (sobre ? '\nSobre: ' + sobre : '') + '\n\n' + texto + '\n\nResponder na planilha: ' + url);
      }
    } catch (err) { Logger.log('E-mail de dúvida: ' + err); }
    return { ok: true };
  } catch (err) {
    return { ok: false, erro: 'Não foi possível enviar agora.' };
  }
}
/** Painel do professor: lista as dúvidas (com o nome, só para o professor) e grava respostas. */
function duvidaProfessor_(b) {
  try {
    if (!tokenValido_(String(b.tok || ''))) return { ok: false, sair: true, erro: 'Sua entrada de professor expirou. Entre de novo no modo professor.' };
    const sh = planilhaDuvidas_();
    const ult = sh.getLastRow();
    const pubDe = v => { const x = semAcento_(v); return x === 'turma' || x === 'sim' ? 'turma' : x === 'ano' ? 'ano' : 'nao'; };
    if (String(b.acao || 'lista') === 'lista') {
      if (ult < 2) return { ok: true, lista: [] };
      const ini = Math.max(2, ult - 199);
      const v = sh.getRange(ini, 1, ult - ini + 1, 8).getValues();
      const lista = [];
      v.forEach((l, k) => {
        const pergunta = String(l[4] || '').replace(/^'/, '').trim();
        if (!pergunta) return;
        lista.push({ id: String(l[7] || ('L' + (ini + k))), quando: l[0] instanceof Date ? l[0].toISOString() : '', turma: String(l[1] || ''),
          nome: String(l[2] || '').replace(/^'/, ''), sobre: String(l[3] || '').replace(/^'/, ''), pergunta: pergunta,
          resposta: String(l[5] || ''), pub: pubDe(l[6]) });
      });
      return { ok: true, lista: lista.reverse() };
    }
    // responder
    const id = String(b.id || '');
    let linha = 0;
    if (/^L\d+$/.test(id)) linha = parseInt(id.slice(1), 10);
    else if (ult > 1) { const k = sh.getRange(2, 8, ult - 1, 1).getValues().findIndex(r => String(r[0]) === id); if (k >= 0) linha = k + 2; }
    if (!id || linha < 2 || linha > ult) return { ok: false, erro: 'Não encontrei esta dúvida na planilha.' };
    let resp = String(b.resposta || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 2000);
    if (/^[=+\-@]/.test(resp)) resp = "'" + resp;
    const pub = { turma: 'Turma', ano: 'Ano', nao: 'Não' }[String(b.pub || 'nao')] || 'Não';
    if (!resp && pub !== 'Não') return { ok: false, erro: 'Escreva a resposta antes de publicar.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (!String(sh.getRange(linha, 8).getValue() || '')) sh.getRange(linha, 8).setValue(Utilities.getUuid().slice(0, 8));
      sh.getRange(linha, 6, 1, 2).setValues([[resp, pub]]);
    } finally { lock.releaseLock(); }
    agendarAtualizacaoPainel_();
    return { ok: true, versao: VERSAO_ROBO };
  } catch (err) {
    return { ok: false, erro: 'O robô não conseguiu ler ou gravar as dúvidas: ' + err };
  }
}
/** Respostas publicadas: só a pergunta e a resposta, nunca o nome. */
function lerDuvidasRespondidas_(dados) {
  const id = PropertiesService.getScriptProperties().getProperty('planilhaDuvidas');
  if (!id) return [];
  const v = SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getValues().slice(1);
  const turmasDoAno = {};
  dados.anos.forEach(a => a.turmas.forEach(t => turmasDoAno[t] = a.turmas));
  const out = [];
  v.forEach(l => {
    const pub = semAcento_(l[6]), resp = String(l[5] || '').trim(), turma = String(l[1]);
    if (!resp || (pub !== 'turma' && pub !== 'ano' && pub !== 'sim')) return;
    const quando = l[0] instanceof Date ? l[0].toISOString() : '';
    out.push({
      id: String(l[7] || (turma + '-' + quando)),
      turmas: pub === 'ano' ? (turmasDoAno[turma] || [turma]) : [turma],
      sobre: String(l[3] || '').replace(/^'/, ''),
      pergunta: String(l[4] || '').replace(/^'/, ''),
      resposta: resp,
      data: quando
    });
  });
  return out.reverse().slice(0, 200);
}

/* ================================================================== */
/* Atividade avaliativa (vale nota)                                    */
/* Doc "NN Avaliação" (ou "NN Atividade avaliativa") na pasta da      */
/* unidade. No topo, a linha opcional   Prazo: 30/11/2026              */
/* Depois, 20 questões no formato da Revisão (A a D + Resposta).       */
/* Cada aluno recebe 10 sorteadas; cada uma vale 1 ponto (nota 0 a 10). */
/* Só fazem a atividade os nomes da aba "Alunos" da planilha de notas. */
/* O app recebe as questões SEM o gabarito; quem corrige é o robô.     */
/* As notas vão para a planilha "GeoEstudos - Notas das atividades".   */
/* ================================================================== */
/** v38: texto de um Doc. O DocumentApp às vezes falha com Docs criados por outros apps ("Unexpected error… openById");
 *  nesse caso, exporta o texto pela API do Drive. */
function textoPlanoDoc_(id) {
  try { return DocumentApp.openById(id).getBody().getText(); }
  catch (e) {
    const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=text%2Fplain', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('DocumentApp: ' + e + ' · Drive: ' + r.getResponseCode());
    return r.getContentText('UTF-8').replace(/^\uFEFF/, '');
  }
}
function hashTexto_(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function lerAvaliacao_(texto, comEscrita) {
  const linhas = String(texto || '').split(/\r?\n/);
  let valor = 10, prazo = '', qtd = 10;
  const erros = [], resto = [];
  linhas.forEach(l0 => {
    const l = l0.replace(/ /g, ' ').trim();
    let m;
    if ((m = l.match(/^valor[^:]*:\s*([\d.,]+)/i))) { const v = parseFloat(m[1].replace(',', '.')); if (v > 0) valor = v; else erros.push('Valor inválido: "' + l + '"'); return; }
    if ((m = l.match(/^prazo[^:]*:\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/i))) {
      let a = m[3] ? parseInt(m[3], 10) : new Date().getFullYear(); if (a < 100) a += 2000;
      prazo = a + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); return;
    }
    if (/^prazo[^:]*:\s*$/i.test(l)) return;
    if (/^prazo[^:]*:/i.test(l)) { erros.push('Prazo não entendido: "' + l + '" (use dia/mês/ano, ex.: 30/11/2026)'); return; }
    if ((m = l.match(/^quest[õo]es\s+por\s+(?:aluno|sess[ãa]o|treino)[^:]*:\s*(\d+)/i))) { qtd = Math.max(1, parseInt(m[1], 10)); return; }
    resto.push(l0);
  });
  const r = lerRevisao_(resto.join('\n'));
  // v30: questões escritas só nas atividades de fixação; os pontos delas saem dos 10 da atividade
  const escs = r.perguntas.filter(p => p.esc);
  if (escs.length) {
    const soma = escs.reduce((t, p) => t + p.esc, 0), nObj = r.perguntas.length - escs.length;
    let motivo = '';
    if (!comEscrita) motivo = 'questão escrita só funciona nas atividades de fixação';
    else if (soma >= valor && nObj) motivo = 'as questões escritas somam ' + String(soma).replace('.', ',') + ' pontos e não sobra nada para as objetivas (a atividade vale ' + valor + ')';
    else if (soma > valor) motivo = 'as questões escritas somam mais que ' + valor + ' pontos';
    if (motivo) { erros.push('Questão escrita ficou de fora: ' + motivo + '.'); r.perguntas = r.perguntas.filter(p => !p.esc); }
  }
  const vistos = {};
  r.perguntas.forEach((p, i) => { const h = hashTexto_(p.q); if (vistos[h]) erros.push('Questão ' + (i + 1) + ' repete o enunciado de outra.'); vistos[h] = 1; });
  if (r.perguntas.length && r.perguntas.length < qtd) erros.push('O Doc tem ' + r.perguntas.length + ' questão(ões) completas, menos que as ' + qtd + ' por aluno. Cada aluno vai receber todas.');
  return { perguntas: r.perguntas, erros: erros.concat(r.erros), valor: valor, prazo: prazo, qtd: qtd };
}
function avaliacaoPublica_(docId, lido) {
  return {
    doc: docId, valor: lido.valor, prazo: lido.prazo, qtd: Math.min(lido.qtd, lido.perguntas.length),
    // alternativas em ordem alfabética: nem a ordem do Doc vai para o app
    qs: lido.perguntas.map(p => { const o = p.esc ? { h: hashTexto_(p.q), q: p.q, esc: p.esc } : { h: hashTexto_(p.q), q: p.q, a: p.a.slice().sort((x, y) => x.localeCompare(y, 'pt')) }; if (p.v) o.v = p.v; return o; })
  };
}
function chaveNome_(nome) { return semAcento_(nome).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
/** Procura a avaliação publicada (no arquivo de dados do app) pelo id do Doc. */
function avaliacaoPublicada_(docId) {
  let d = null;
  try { d = JSON.parse(lerCache_() || (arquivoDados_() ? arquivoDados_().getBlob().getDataAsString('UTF-8') : '{}')); } catch (e) { }
  let achou = null;
  ((d && d.anos) || []).forEach(a => (a.unidades || []).forEach(u => (u.caps || []).forEach(c => {
    if (c.aval && c.aval.doc === docId) achou = { ano: String(a.ano), id: String(c.n), rot: 'Cap. ' + c.n, titulo: c.titulo, aval: c.aval, turmas: a.turmas || [], oc: d.ocultos };
    if (c.fix && c.fix.doc === docId) achou = { ano: String(a.ano), id: String(c.n), rot: 'Fixação ' + c.n, titulo: c.titulo, aval: c.fix, turmas: a.turmas || [], oc: d.ocultos, fix: true };
  })));
  ((d && d.anos) || []).forEach(a => (a.unidades || []).forEach(u => (u.temas || []).forEach(t => {
    if (t.aval && t.aval.doc === docId) achou = { ano: String(a.ano), id: 't' + t.n, rot: 'Aprofundamento ' + t.n, titulo: t.titulo, aval: t.aval, turmas: a.turmas || [], oc: d.ocultos };
  })));
  return achou;
}
function encerrada_(prazo) { return !!prazo && Utilities.formatDate(new Date(), GEO.FUSO, 'yyyy-MM-dd') > prazo; }
function planilhaNotas_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('planilhaNotas');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { } }
  const ss = SpreadsheetApp.create('GeoEstudos - Notas das atividades (não apagar)');
  DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(GEO.PASTA_APP));
  ss.getSheets()[0].setName('Como funciona');
  ss.getSheets()[0].getRange(1, 1, 4, 1).setValues([
    ['Cada atividade avaliativa do app ganha uma aba nesta planilha, criada pelo robô quando chega o primeiro envio.'],
    ['Cada estudante só consegue enviar uma vez por atividade (mesmo nome na mesma turma). Uma segunda tentativa é recusada pelo app.'],
    ['Cada aluno recebe 10 questões sorteadas entre as do Doc. Cada questão vale 1 ponto: a nota vai de 0 a 10.'],
    ['Não apague nem renomeie as abas das atividades em andamento: o robô usa essas abas para saber quem já enviou.']]);
  ss.getSheets()[0].setColumnWidth(1, 900);
  props.setProperty('planilhaNotas', ss.getId());
  return ss;
}
function abaNotas_(info) {
  const ss = planilhaNotas_(), props = PropertiesService.getScriptProperties();
  const k = 'notas-' + info.aval.doc + (info.aval.teste ? '-teste' : ''), gid = props.getProperty(k);
  if (gid) { const sh = ss.getSheets().filter(x => String(x.getSheetId()) === gid)[0]; if (sh) return sh; }
  const base = info.ano + 'º ano · ' + info.rot + (info.aval.teste ? ' (teste)' : '');
  let nome = base, i = 2;
  while (ss.getSheetByName(nome)) nome = base + ' (' + (i++) + ')';
  const sh = ss.insertSheet(nome);
  const cab = ['Enviado em', 'Ano', 'Turma', 'Nome (na lista de alunos)', 'Nome digitado pelo aluno', 'Acertos', 'Nota', 'Tempo', 'Respostas (número da questão no Doc)', 'Chave', 'Saiu do app (vezes)', 'Tempo fora do app'];
  sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F').setWrap(true);
  sh.setFrozenRows(1);
  [17, 7, 7, 32, 26, 9, 7, 9, 60, 10].forEach((w, j) => sh.setColumnWidth(j + 1, w * 7));
  sh.hideColumns(10);
  props.setProperty(k, String(sh.getSheetId()));
  return sh;
}
function jaEnviou_(sh, chave) {
  const ult = sh.getLastRow();
  if (ult < 2) return false;
  return sh.getRange(2, 10, ult - 1, 1).getValues().some(l => String(l[0]) === chave);
}
function validarIdent_(b, info) {
  const turma = String(b.turma || ''), nome = textoSeguro_(b.nome, 70);
  // v36: professor (modo professor no app): faz como teste, sem nome de aluno, quantas vezes quiser; vai para a aba "(teste)", nunca para as notas
  if (b.profTok && tokenValido_(String(b.profTok))) {
    const t = info.turmas.indexOf(turma) >= 0 ? turma : (info.turmas[0] || '');
    return { turma: t, nome: 'Professor (teste)', oficial: '(teste do professor)', chave: 'professor|' + t + '|' + Date.now() + '|' + Math.floor(Math.random() * 1e6), prof: true };
  }
  if (info.turmas.indexOf(turma) < 0) return { erro: 'Escolha a sua turma.' };
  if (chaveNome_(nome).split(' ').filter(x => x.length > 1).length < 2) return { erro: 'Escreva o seu nome completo (nome e sobrenome).' };
  if (info.aval.teste) return { turma: turma, nome: nome, oficial: '(teste do professor)', chave: chaveNome_(nome) + '|' + turma + '|' + Date.now() };
  // v26: avaliativa oculta para esta turma (Painel › O que cada turma vê): ninguém da turma envia, mesmo trocando de turma no app
  if (info.oc && ocultoPara_(info.oc, info.ano, info.id, info.fix ? 'atividade' : 'aval', turma)) return { erro: 'Esta atividade não está disponível para a Turma ' + turma + '.' };
  const lista = alunosDaTurma_(turma);
  if (!lista.length) return { turma: turma, nome: nome, oficial: '(turma sem lista)', chave: chaveNome_(nome) + '|' + turma };
  const r = acharAluno_(nome, lista);
  if (r.erro) return { erro: r.erro.replace('#T', turma) };
  return { turma: turma, nome: nome, oficial: r.nome, chave: chaveNome_(r.nome) + '|' + turma };
}
/* Lista de alunos: aba "Alunos" da planilha de notas (fica só no Drive do professor, nunca vai para o app) */
const PALAVRAS_LIGA_ = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
const tokensNome_ = s => chaveNome_(s).split(' ').filter(x => x.length > 1 && !PALAVRAS_LIGA_[x]);
function abaAlunos_() {
  const ss = planilhaNotas_();
  let sh = ss.getSheetByName('Alunos');
  if (sh) return sh;
  sh = ss.insertSheet('Alunos', 1);
  sh.getRange(1, 1, 1, 2).setValues([['Turma', 'Nome completo do aluno']]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F');
  sh.setFrozenRows(1); sh.setColumnWidth(1, 80); sh.setColumnWidth(2, 380);
  sh.getRange(1, 4).setValue('Cole aqui a lista de cada turma: uma linha por aluno, com a turma (71, 72, 81...) e o nome completo como está na chamada. Só esses nomes conseguem fazer as atividades avaliativas no app. A lista fica só no seu Drive.').setWrap(true);
  sh.setColumnWidth(4, 420);
  return sh;
}
function alunosDaTurma_(turma) {
  const cache = CacheService.getScriptCache(), k = 'alunos|' + turma;
  const c = cache.get(k);
  if (c) { try { return JSON.parse(c); } catch (e) { } }
  const sh = abaAlunos_(), ult = sh.getLastRow();
  const lista = ult < 2 ? [] : sh.getRange(2, 1, ult - 1, 2).getValues()
    .filter(l => String(l[0]).replace(/\D/g, '') === String(turma) && String(l[1]).trim())
    .map(l => String(l[1]).replace(/\s+/g, ' ').trim());
  try { cache.put(k, JSON.stringify(lista), 300); } catch (e) { }
  return lista;
}
/** Acha o aluno na lista: todas as palavras digitadas precisam estar no nome da lista, e o primeiro nome tem de ser igual. */
function acharAluno_(digitado, lista) {
  const t = tokensNome_(digitado);
  const cand = lista.filter(n => {
    const ln = tokensNome_(n);
    return ln.length && ln[0] === t[0] && t.every(x => ln.indexOf(x) >= 0);
  });
  if (cand.length === 1) return { nome: cand[0] };
  if (cand.length > 1) {
    const exato = cand.filter(n => chaveNome_(n) === chaveNome_(digitado));
    if (exato.length === 1) return { nome: exato[0] };
    return { erro: 'Há mais de um estudante com esse nome na Turma #T. Escreva o seu nome completo, como está na chamada.' };
  }
  return { erro: 'Não encontramos este nome na lista da Turma #T. Escreva o seu nome completo, como está na chamada, e confira a turma.' };
}
/** Antes de começar: confere se o nome já enviou e se a atividade está aberta. */
function conferirAvaliacao_(b) {
  try {
    const info = avaliacaoPublicada_(String(b.doc || ''));
    if (!info) return { ok: false, erro: 'Esta atividade não está mais disponível.' };
    const prof = !!(b.profTok && tokenValido_(String(b.profTok)));
    if (!prof && encerrada_(info.aval.prazo)) return { ok: false, encerrada: true, erro: 'O prazo desta atividade terminou.' };
    const v = validarIdent_(b, info);
    if (v.erro) return { ok: false, erro: v.erro };
    const sh = abaNotas_(info);
    if (jaEnviou_(sh, v.chave)) return { ok: false, ja: true, erro: 'Já existe uma atividade enviada com este nome na Turma ' + v.turma + '. Cada estudante só pode fazer uma vez.' };
    return { ok: true };
  } catch (err) { return { ok: false, erro: 'Não foi possível conferir agora.' }; }
}
/** Recebe as respostas, corrige com o gabarito do Doc e grava a nota. Devolve só a nota. */
function receberAvaliacao_(b) {
  try {
    let info = avaliacaoPublicada_(String(b.doc || ''));
    if (!info) return { ok: false, erro: 'Esta atividade não está mais disponível.' };
    const v = validarIdent_(b, info);
    if (v.erro) return { ok: false, erro: v.erro };
    if (v.prof) info = Object.assign({}, info, { aval: Object.assign({}, info.aval, { teste: true, prazo: '' }) });   // teste do professor: aba "(teste)", sem prazo
    // tolerância: respostas guardadas sem internet até o prazo podem chegar no dia seguinte
    let enviadoEm = b.em ? new Date(b.em) : new Date();
    if (isNaN(enviadoEm) || new Date() - enviadoEm > 3 * 864e5) enviadoEm = new Date();   // no máximo 3 dias guardada no celular
    const diaEnvio = Utilities.formatDate(enviadoEm > new Date() ? new Date() : enviadoEm, GEO.FUSO, 'yyyy-MM-dd');
    if (info.aval.prazo && diaEnvio > info.aval.prazo) return { ok: false, encerrada: true, erro: 'O prazo desta atividade terminou.' };
    // limite por celular (contra envios em massa com nomes inventados)
    const cache = CacheService.getScriptCache();
    const dia = Utilities.formatDate(new Date(), GEO.FUSO, 'yyyyMMdd');
    const disp = String(b.aparelho || '').replace(/[^\w-]/g, '').slice(0, 40) || 'sem-id';
    const kA = 'aval|' + dia + '|' + disp, nA = parseInt(cache.get(kA) || '0', 10);
    if (nA >= 6 && !info.aval.teste) return { ok: false, erro: 'Muitos envios por este celular hoje. Fale com o professor.' };
    // gabarito: lido do Doc agora (nunca sai do robô)
    const lido = lerAvaliacao_(DocumentApp.openById(info.aval.doc).getBody().getText(), !!info.fix);
    const gab = {}, escQ = {};
    let escTotal = 0, nObj = 0;
    lido.perguntas.forEach((p, i) => {
      if (p.esc) { escQ[hashTexto_(p.q)] = { n: i + 1, pts: p.esc }; escTotal += p.esc; }
      else { gab[hashTexto_(p.q)] = { n: i + 1, certa: hashTexto_(p.a[p.c]) }; nObj++; }
    });
    const resp = (Array.isArray(b.resp) ? b.resp : []).slice(0, 60);
    const vistas = {}, escritas = {};
    let validas = 0, acertos = 0;
    const detalhe = [];
    resp.forEach(r => {
      const h = String(r.h || '');
      if (vistas[h]) return;
      if (escQ[h]) { vistas[h] = 1; escritas[h] = { t: escTexto_(r.t, 3000), p: null, c: '' }; detalhe.push({ n: escQ[h].n, esc: true, branco: !escritas[h].t }); return; }
      const g = gab[h];
      if (!g) return;
      vistas[h] = 1; validas++;
      const ok = String(r.r || '') === g.certa;
      if (ok) acertos++;
      detalhe.push({ n: g.n, ok: ok, branco: !r.r });
    });
    if (!validas && !Object.keys(escritas).length) return { ok: false, erro: 'As questões mudaram. Feche e abra a atividade de novo.' };
    // questões escritas em branco: zero automático; as respondidas esperam a correção do professor
    Object.keys(escQ).forEach(h => { if (!escritas[h]) escritas[h] = { t: '', p: null, c: '' }; if (!escritas[h].t) escritas[h].p = 0; });
    const temEsc = escTotal > 0;
    const pendente = Object.keys(escritas).some(h => escritas[h].p === null);
    const qtd = temEsc ? nObj : Math.max(validas, info.aval.qtd);
    const valorObj = info.aval.valor - escTotal;
    const obj = qtd ? Math.round(acertos * (valorObj / qtd) * 100) / 100 : 0;
    const nota = pendente ? '' : obj;   // com escrita em branco: nota já fechada (escrita = 0)
    const tok = Utilities.getUuid().replace(/-/g, '');
    const seg = Math.max(0, Math.min(36000, parseInt(b.tempo, 10) || 0));
    const tempo = Math.floor(seg / 60) + ' min ' + ('0' + (seg % 60)).slice(-2) + ' s';
    detalhe.sort((x, y) => x.n - y.n);
    const lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      const sh = abaNotas_(info);
      if (jaEnviou_(sh, v.chave)) return { ok: false, ja: true, erro: 'Já existe uma atividade enviada com este nome na Turma ' + v.turma + '. Cada estudante só pode fazer uma vez.' };
      const saidas = Math.max(0, Math.min(999, parseInt(b.saidas, 10) || 0)), fora = Math.max(0, Math.min(36000, parseInt(b.fora, 10) || 0));
      cabecalhoNotas_(sh);
      sh.appendRow([new Date(), info.ano + 'º', v.turma, v.oficial, v.nome, acertos + ' de ' + qtd, nota, tempo,
        detalhe.map(x => 'Q' + x.n + (x.esc ? (x.branco ? ' escrita em branco' : ' escrita') : x.branco ? ' –' : x.ok ? ' ✓' : ' ✗')).join(' · '), v.chave,
        saidas, Math.floor(fora / 60) + ' min ' + ('0' + (fora % 60)).slice(-2) + ' s',
        temEsc ? obj : '', temEsc && !pendente ? 0 : '', temEsc ? (pendente ? 'aguardando correção' : 'corrigida') : '',
        temEsc ? escritasLegiveis_(escritas, escQ) : '', JSON.stringify(temEsc ? { tok: tok, esc: escritas } : { tok: tok })]);
    } finally { lock.releaseLock(); }
    cache.put(kA, String(nA + 1), 21600);
    if (temEsc) return { ok: true, nota: pendente ? null : obj, obj: obj, objMax: valorObj, escPend: pendente, valor: info.aval.valor, tok: tok };
    return { ok: true, nota: nota, valor: info.aval.valor, tok: tok };
  } catch (err) {
    Logger.log('Avaliação: ' + err);
    return { ok: false, erro: 'Não foi possível enviar agora. Suas respostas continuam guardadas no celular.' };
  }
}

/* v30: colunas extras da aba de notas (saídas do app e questões escritas) */
const CAB_EXTRA_ = ['Saiu do app (vezes)', 'Tempo fora do app', 'Objetivas (pontos)', 'Escrita (pontos)', 'Situação', 'Respostas escritas', 'Dados da correção (não editar)'];
function cabecalhoNotas_(sh) {
  if (sh.getLastColumn() >= 17 && String(sh.getRange(1, 17).getValue())) return;
  sh.getRange(1, 11, 1, CAB_EXTRA_.length).setValues([CAB_EXTRA_]).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#1D3F8F').setWrap(true);
  sh.setColumnWidth(16, 60 * 7);
  try { sh.hideColumns(17); } catch (e) { }
}
/** Texto escrito pelo aluno (ou comentário): mantém os parágrafos. */
function escTexto_(s, max) {
  return String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}
function escritasLegiveis_(escritas, escQ) {
  return Object.keys(escritas).map(h => 'Q' + ((escQ[h] || {}).n || '?') + (escritas[h].p != null ? ' (' + String(escritas[h].p).replace('.', ',') + ' pt)' : '') + ': ' + (escritas[h].t || '(em branco)') + (escritas[h].c ? '\n   Comentário: ' + escritas[h].c : '')).join('\n\n');
}
/** Linha da aba de notas pela chave secreta que o app recebeu ao enviar. */
function linhaPorTok_(sh, tok) {
  const ult = sh.getLastRow();
  if (ult < 2 || sh.getLastColumn() < 17) return null;
  const v = sh.getRange(2, 1, ult - 1, 17).getValues();
  for (let i = 0; i < v.length; i++) {
    let cor = {}; try { cor = JSON.parse(String(v[i][16] || '{}')); } catch (e) { }
    if (cor.tok === tok) return { linha: i + 2, nota: v[i][6] === '' ? null : Number(v[i][6]), cor: cor, situ: String(v[i][14] || '') };
  }
  return null;
}
/** Painel: lista as questões escritas de uma fixação, por turma, para o professor corrigir. */
function escListar_(b) {
  const info = avaliacaoPublicada_(String(b.doc || ''));
  if (!info) return { ok: false, erro: 'Esta atividade não está publicada no app.' };
  const lido = lerAvaliacao_(DocumentApp.openById(info.aval.doc).getBody().getText(), true);
  const qs = lido.perguntas.filter(p => p.esc).map(p => ({ h: hashTexto_(p.q), q: p.q, esc: p.esc, n: lido.perguntas.indexOf(p) + 1, e: p.e || '' }));
  const escTotal = qs.reduce((t, q) => t + q.esc, 0);
  const sh = abaNotas_(info), ult = sh.getLastRow(), alunos = [];
  if (ult >= 2 && sh.getLastColumn() >= 17) {
    sh.getRange(2, 1, ult - 1, 17).getValues().forEach((l, i) => {
      let cor = {}; try { cor = JSON.parse(String(l[16] || '{}')); } catch (e) { }
      if (!cor.esc) return;
      alunos.push({ linha: i + 2, turma: String(l[2]), nome: String(l[3] || l[4] || ''), quando: l[0] instanceof Date ? Utilities.formatDate(l[0], GEO.FUSO, 'dd/MM HH:mm') : String(l[0]),
        saidas: Number(l[10]) || 0, fora: String(l[11] || ''), obj: Number(l[12]) || 0, nota: l[6] === '' ? null : Number(l[6]), esc: cor.esc });
    });
  }
  return { ok: true, titulo: info.titulo, rot: info.rot, ano: info.ano, turmas: info.turmas, valor: info.aval.valor, objMax: info.aval.valor - escTotal, qs: qs, alunos: alunos };
}
/** Painel: grava os pontos (e o comentário) da questão escrita de um aluno; com tudo corrigido, fecha a nota. */
function escSalvar_(b) {
  const info = avaliacaoPublicada_(String(b.doc || ''));
  if (!info) return { ok: false, erro: 'Esta atividade não está publicada no app.' };
  const lido = lerAvaliacao_(DocumentApp.openById(info.aval.doc).getBody().getText(), true);
  const max = {}; lido.perguntas.forEach(p => { if (p.esc) max[hashTexto_(p.q)] = { pts: p.esc, n: lido.perguntas.indexOf(p) + 1 }; });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = abaNotas_(info), linha = parseInt(b.linha, 10);
    if (!(linha >= 2 && linha <= sh.getLastRow())) return { ok: false, erro: 'Envio não encontrado. Atualize a lista.' };
    const l = sh.getRange(linha, 1, 1, 17).getValues()[0];
    let cor = {}; try { cor = JSON.parse(String(l[16] || '{}')); } catch (e) { }
    if (!cor.esc) return { ok: false, erro: 'Este envio não tem questão escrita.' };
    Object.keys(b.cor || {}).forEach(h => {
      if (!cor.esc[h] || !max[h]) return;
      const p = Number(b.cor[h].p);
      if (b.cor[h].p === null || b.cor[h].p === '' || isNaN(p)) cor.esc[h].p = null;
      else cor.esc[h].p = Math.max(0, Math.min(max[h].pts, Math.round(p * 2) / 2));
      cor.esc[h].c = escTexto_(b.cor[h].c, 600);
    });
    const hs = Object.keys(cor.esc), pend = hs.some(h => cor.esc[h].p === null);
    const soma = hs.reduce((t, h) => t + (cor.esc[h].p || 0), 0), obj = Number(l[12]) || 0;
    const nota = pend ? '' : Math.round((obj + soma) * 100) / 100;
    sh.getRange(linha, 7).setValue(nota);
    sh.getRange(linha, 14, 1, 4).setValues([[pend ? '' : soma, pend ? 'aguardando correção' : 'corrigida', escritasLegiveis_(cor.esc, max), JSON.stringify(cor)]]);
    return { ok: true, nota: nota === '' ? null : nota, pend: pend };
  } finally { lock.releaseLock(); }
}

/* ================================================================== */
/* Modo professor                                                      */
/* A senha é digitada pelo professor na planilha de Configurações       */
/* (linha "Senha do modo professor"). Na rodada seguinte o robô guarda  */
/* só uma versão embaralhada (hash) e apaga a célula. O app nunca       */
/* conhece a senha: ele pergunta ao robô, que devolve uma chave de      */
/* acesso válida por 30 dias.                                           */
/* ================================================================== */
const PROF_DIAS = 30;
function hex_(bytes) { return bytes.map(b => ((b & 255) + 256).toString(16).slice(1)).join(''); }
function hashSenha_(senha, sal) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + '|' + senha, Utilities.Charset.UTF_8)); }
function segredoProf_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('profSegredo');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('profSegredo', s); }
  return s;
}
function prepararConfigProfessor_() {
  const sh = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getSheets()[0];
  const v = sh.getDataRange().getDisplayValues();
  if (!v.some(l => semAcento_(l[0]).indexOf('login do modo professor') === 0)) sh.appendRow(['Login do modo professor', 'prof.haroldomatos@gmail.com', 'Login para entrar no modo professor do app (pode trocar)']);
  if (!v.some(l => semAcento_(l[0]).indexOf('senha do modo professor') === 0)) sh.appendRow(['Senha do modo professor', '', 'Digite aqui a senha que quiser (mínimo 6 caracteres). Em até 5 minutos o robô guarda a senha embaralhada e apaga esta célula.']);
}
/** Lê a senha digitada na planilha, guarda só o hash e apaga a célula. */
function guardarSenhaProfessor_() {
  prepararConfigProfessor_();
  const sh = SpreadsheetApp.openById(GEO.PLANILHA_CONFIG).getSheets()[0];
  const v = sh.getDataRange().getDisplayValues();
  const props = PropertiesService.getScriptProperties();
  v.forEach((l, i) => {
    const k = semAcento_(l[0]);
    if (k.indexOf('login do modo professor') === 0) props.setProperty('profLogin', String(l[1] || '').trim().toLowerCase());
    if (k.indexOf('senha do modo professor') === 0) {
      const senha = String(l[1] || '');
      if (!senha || senha.indexOf('••') === 0) return;
      const cel = sh.getRange(i + 1, 2);
      if (senha.length < 6) { cel.setValue('').setNote('A senha precisa ter pelo menos 6 caracteres. Digite outra.'); return; }
      const sal = Utilities.getUuid();
      props.setProperty('profSal', sal);
      props.setProperty('profHash', hashSenha_(senha, sal));
      props.setProperty('profVersao', String(Date.now()));   // senha nova: as entradas antigas deixam de valer
      cel.setValue('•••••• (definida em ' + Utilities.formatDate(new Date(), GEO.FUSO, 'dd/MM/yyyy HH:mm') + ')').setNote('Senha guardada pelo robô. Para trocar, apague esta célula e digite a nova senha.');
    }
  });
}
function tokenProf_(exp) {
  const props = PropertiesService.getScriptProperties();
  const msg = exp + '.' + (props.getProperty('profVersao') || '0');
  return exp + '.' + hex_(Utilities.computeHmacSha256Signature(msg, segredoProf_())).slice(0, 40);
}
function tokenValido_(tok) {
  const exp = parseInt(String(tok || '').split('.')[0], 10);
  return !!exp && exp > Date.now() && tok === tokenProf_(exp);
}
function entrarProfessor_(b) {
  try {
    const props = PropertiesService.getScriptProperties();
    const cache = CacheService.getScriptCache();
    const disp = String(b.aparelho || '').replace(/[^\w-]/g, '').slice(0, 40) || 'sem-id';
    const kE = 'profErro|' + disp, nE = parseInt(cache.get(kE) || '0', 10);
    if (nE >= 5) return { ok: false, erro: 'Muitas tentativas. Espere 15 minutos e tente de novo.' };
    const hash = props.getProperty('profHash'), sal = props.getProperty('profSal');
    if (!hash) return { ok: false, erro: 'A senha ainda não foi definida. Digite-a na planilha de Configurações, na linha "Senha do modo professor", e espere 5 minutos.' };
    const login = String(b.login || '').trim().toLowerCase(), senha = String(b.senha || '');
    const loginOk = login === (props.getProperty('profLogin') || 'prof.haroldomatos@gmail.com');
    if (!loginOk || hashSenha_(senha, sal) !== hash) {
      cache.put(kE, String(nE + 1), 900);
      Utilities.sleep(800);
      return { ok: false, erro: 'Login ou senha incorretos.' };
    }
    cache.remove(kE);
    const exp = Date.now() + PROF_DIAS * 864e5;
    return { ok: true, token: tokenProf_(exp), expira: exp, painel: painelProfessor_() };
  } catch (err) { return { ok: false, erro: 'Não foi possível entrar agora.' }; }
}
function dadosProfessor_(tok) {
  if (!tokenValido_(tok)) return { ok: false, sair: true, erro: 'Sua entrada expirou. Entre de novo.' };
  try { return { ok: true, painel: painelProfessor_() }; } catch (err) { return { ok: false, erro: 'Não foi possível carregar o painel.' }; }
}
/** Atalhos e situação do app para o painel do professor. */
function painelProfessor_() {
  const props = PropertiesService.getScriptProperties();
  const pl = id => id ? 'https://docs.google.com/spreadsheets/d/' + id + '/edit' : '';
  const pasta = id => id ? 'https://drive.google.com/drive/folders/' + id : '';
  let duvId = ''; try { duvId = planilhaDuvidas_().getParent().getId(); } catch (e) { }
  let notasId = ''; try { notasId = planilhaNotas_().getId(); } catch (e) { }
  let inscId = ''; try { inscId = planilhaInscricoes_().getParent().getId(); } catch (e) { }
  let urlDia = ''; try { urlDia = pl(GEO.PLANILHA_CONFIG) + '#gid=' + abaDia_().getSheetId(); } catch (e) { }
  const planilhas = [
    { nome: 'Conteúdo', desc: 'Unidades, capítulos, períodos, aulas de aprofundamento', url: pl(GEO.PLANILHA_CONTEUDO) },
    { nome: 'Configurações e Mural', desc: 'Turmas, mensagem inicial, mural de avisos, senha', url: pl(GEO.PLANILHA_CONFIG) },
    { nome: 'Conteúdo Geográfico do Dia', desc: 'Postar na página inicial · inventário das postagens', url: urlDia },
    { nome: 'Dúvidas dos alunos', desc: 'Ler, responder e publicar', url: pl(duvId) },
    { nome: 'Notas e lista de alunos', desc: 'Atividades avaliativas e aba Alunos', url: pl(notasId) },
    { nome: 'Mensagens de incentivo', desc: 'Frases que aparecem ao marcar resumos e atividades', url: pl(GEO.PLANILHA_MENSAGENS) },
    { nome: 'Celulares com avisos', desc: 'Inscrições de notificação', url: pl(inscId) }
  ].filter(x => x.url);
  const pastas = [{ nome: 'App Geografia (pasta principal)', url: pasta(GEO.PASTA_APP), anos: [] }];
  const anos = DriveApp.getFolderById(GEO.PASTA_APP).getFolders();
  const listaAnos = [];
  while (anos.hasNext()) {
    const pa = anos.next(), ma = pa.getName().match(/([789])\s*º?\s*ano/i);
    if (!ma) continue;
    const un = [], it = pa.getFolders();
    while (it.hasNext()) {
      const pu = it.next(), mu = pu.getName().match(/unidade\s*(\d+)/i);
      if (!mu) continue;
      let temas = '';
      const st = pu.getFolders();
      while (st.hasNext()) { const pt = st.next(); if (/tema|aprofund/i.test(pt.getName())) temas = pasta(pt.getId()); }
      un.push({ n: parseInt(mu[1], 10), url: pasta(pu.getId()), temas: temas });
    }
    un.sort((a, b) => a.n - b.n);
    listaAnos.push({ ano: ma[1], url: pasta(pa.getId()), unidades: un });
  }
  listaAnos.sort((a, b) => a.ano - b.ano);
  let pdfs = ''; try { pdfs = pasta(pastaPdfs_().getId()); } catch (e) { }
  const agendas = CalendarApp.getAllCalendars().filter(c => c.getName().indexOf(GEO.PREFIXO_AGENDA) === 0)
    .map(c => ({ nome: c.getName(), url: 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(c.getId()) }))
    .sort((a, b) => a.nome < b.nome ? -1 : 1);
  let dados = null; try { dados = JSON.parse(lerCache_() || '{}'); } catch (e) { }
  const situacao = dados && dados.anos ? resumoTexto_(dados).split('\n') : [];
  return {
    versao: VERSAO_ROBO,
    atualizado: dados && dados.versao || '',
    situacao: situacao,
    planilhas: planilhas,
    pastaApp: pasta(GEO.PASTA_APP),
    anos: listaAnos,
    pdfs: pdfs,
    agendas: agendas,
    agendaGeral: 'https://calendar.google.com/calendar/u/0/r',
    robo: 'https://script.google.com/d/' + ScriptApp.getScriptId() + '/edit',
    notas: pl(notasId),
    duvidas: pl(duvId),
    config: pl(GEO.PLANILHA_CONFIG),
    dia: urlDia,
    minhaAgenda: agendaProfPainel_(),
    envios: (() => { try { return JSON.parse(props.getProperty('registroEnvios') || '[]').reverse(); } catch (e) { return []; } })(),
    inscritos: (() => { try { const c = {}; lerInscricoes_().forEach(s => s.turmas.forEach(t => { if (t !== 'PROF') c[t] = (c[t] || 0) + 1; })); return c; } catch (e) { return {}; } })(),
    conteudo: pl(GEO.PLANILHA_CONTEUDO)
  };
}

/* ------------------------------------------------------------------ */
/* v27: converter os Formulários Google de atividade em Docs de fixação */
/* ------------------------------------------------------------------ */
/* TEMPORÁRIO — só para a Unidade 4 de 2026. Em 2027 os formulários antigos
   serão apagados (livros novos) e as fixações serão escritas direto como
   Docs "NN Fixação". REMOVER no recesso: CONVERTER_UNIDADES,
   converterFormulariosEmDocs, videosDoFormulario_ (pastaFilha_ só se nada
   mais usar) e a pasta "Fixações convertidas dos formulários (temporário)".            */
/**
 * RODE UMA VEZ, à mão, no editor do Apps Script (menu ▸ Executar ▸ converterFormulariosEmDocs).
 * Na primeira vez o Google pede autorização para ler Formulários: aceite.
 *
 * Lê todos os formulários do seu Drive com nome no padrão das atividades
 * (ex.: "7 ANO | U4 C13 Atividade | Região Nordeste", "GEO 8 U2C5 | Atividade | África")
 * e escreve, para cada um, um Google Doc no formato do GeoEstudos:
 *   App Geografia › "Fixações convertidas dos formulários (temporário)" › "7º ano" › "Unidade 4" › "13 Fixação"
 * O robô não lê essa pasta como conteúdo (o nome não é de um ano); só vale depois de copiar o Doc para a pasta da unidade.
 * Nada é apagado nem alterado nos formulários. Rodar de novo não duplica: pula o que já existe.
 * Ao final, o registro (Execuções) lista o que foi convertido e o que precisa de revisão.
 */
const CONVERTER_UNIDADES = [4];   // só estas unidades são convertidas (as outras ficam para 2027)
function converterFormulariosEmDocs() {
  // Pede a permissão de Formulários de forma explícita. Na janela do Google, marque
  // "Ver e gerenciar seus formulários" (ou "Selecionar tudo") e clique em Continuar.
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, [
    'https://www.googleapis.com/auth/forms',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/documents',
    'https://www.googleapis.com/auth/script.external_request'
  ]);
  const raiz = pastaFilha_(DriveApp.getFolderById(GEO.PASTA_APP), 'Fixações convertidas dos formulários (temporário)');
  const it = DriveApp.searchFiles("mimeType = 'application/vnd.google-apps.form' and trashed = false");
  const rel = [];
  while (it.hasNext()) {
    const f = it.next(), nome = f.getName();
    const m = nome.match(/(?:^|\D)([789])\s*(?:º|o)?\s*ANO\b|GEO\s*([789])\b/i);
    const u = nome.match(/U\s*(\d)\s*-?\s*C\s*(\d{1,2})/i);
    if (!m || !u || !/atividade/i.test(nome)) continue;
    const ano = m[1] || m[2], uni = u[1], cap = u[2];
    if (CONVERTER_UNIDADES.indexOf(+uni) < 0) continue;
    const pasta = pastaFilha_(pastaFilha_(raiz, ano + 'º ano'), 'Unidade ' + uni);
    const alvo = cap + ' Fixação';
    if (pasta.getFilesByName(alvo).hasNext()) { rel.push('já existia: ' + ano + 'º ano · ' + alvo); continue; }
    let form;
    try { form = FormApp.openById(f.getId()); } catch (e) { rel.push('NÃO ABRIU: ' + nome + ' (' + e.message + ')'); continue; }
    const videos = videosDoFormulario_(f.getId());   // links do YouTube (interface oficial do Forms); [] se não der
    let kv = 0;
    const doc = DocumentApp.create(alvo), corpo = doc.getBody();
    const cab = x => !x || /^atividade$/i.test(x) || /U\s*\d\s*-?\s*C\s*\d/i.test(x) || /ANO$|^GEO\b/i.test(x);
    let segs = nome.split('|').map(x => x.trim()).filter(x => !cab(x));
    if (!segs.length) segs = nome.split(/\s+-\s+|\|/).map(x => x.trim()).filter(x => !cab(x));
    const tit = segs.pop() || nome;
    corpo.appendParagraph(alvo + ' – ' + tit).setHeading(DocumentApp.ParagraphHeading.HEADING1);
    corpo.appendParagraph('Prazo: ');
    corpo.appendParagraph('Convertido do formulário: ' + f.getUrl());
    const desc = (form.getDescription() || '').trim();
    if (desc) corpo.appendParagraph(desc);
    let n = 0, revisar = 0;
    form.getItems().forEach(item => {
      const tipo = item.getType(), T = FormApp.ItemType;
      const enun = (item.getTitle() || '').trim(), ajuda = (item.getHelpText() || '').trim();
      if (tipo === T.SECTION_HEADER || tipo === T.PAGE_BREAK) { if (enun) corpo.appendParagraph('— ' + enun + ' —'); return; }
      if (tipo === T.IMAGE) { corpo.appendParagraph('[imagem: ' + (enun || 'sem título') + ' — copie do formulário original]'); revisar++; return; }
      if (tipo === T.VIDEO) {
        const url = videos[kv++] || '';
        if (url) corpo.appendParagraph('Vídeo: ' + url + (enun ? '  (' + enun + ')' : ''));
        else { corpo.appendParagraph('Vídeo: ?  ← REVISAR: copie o link do vídeo "' + (enun || 'sem título') + '" do formulário original'); revisar++; }
        return;
      }
      if (/\b(nome|turma|n[uú]mero da chamada|nº da chamada|e-?mail)\b/i.test(enun) && (tipo === T.TEXT || tipo === T.LIST || tipo === T.MULTIPLE_CHOICE)) return; // identificação: o app já pede
      n++;
      const L = 'ABCDEFGHIJ';
      if (tipo === T.MULTIPLE_CHOICE || tipo === T.LIST || tipo === T.CHECKBOX) {
        const ch = tipo === T.MULTIPLE_CHOICE ? item.asMultipleChoiceItem().getChoices() : tipo === T.LIST ? item.asListItem().getChoices() : item.asCheckboxItem().getChoices();
        corpo.appendParagraph(n + '. ' + enun + (tipo === T.CHECKBOX ? ' (marque todas as corretas)' : ''));
        if (ajuda) corpo.appendParagraph(ajuda);
        const certas = [];
        ch.forEach((c, k) => { corpo.appendParagraph(L[k] + ') ' + c.getValue()); try { if (c.isCorrectAnswer()) certas.push(L[k]); } catch (e) {} });
        if (!certas.length) { corpo.appendParagraph('Resposta: ?  ← REVISAR: o formulário não tinha resposta marcada'); revisar++; }
        else corpo.appendParagraph((tipo === T.CHECKBOX || certas.length > 1 ? 'Respostas: ' : 'Resposta: ') + certas.join(', '));
        if (ch.length > 4 && tipo !== T.CHECKBOX) { corpo.appendParagraph('← REVISAR: mais de 4 alternativas'); revisar++; }
      } else if (tipo === T.TEXT) {
        corpo.appendParagraph(n + '. ' + enun); if (ajuda) corpo.appendParagraph(ajuda);
        corpo.appendParagraph('Resposta curta: ?  ← REVISAR: escreva as respostas aceitas, separadas por /'); revisar++;
      } else if (tipo === T.PARAGRAPH_TEXT) {
        corpo.appendParagraph(n + '. ' + enun); if (ajuda) corpo.appendParagraph(ajuda);
        let pts = ''; try { pts = item.asParagraphTextItem().getPoints(); } catch (e) {}
        corpo.appendParagraph('Escrita: ' + (pts || '?') + ' pontos');
      } else {
        corpo.appendParagraph(n + '. ' + enun + '  ← REVISAR: tipo de pergunta "' + tipo + '" não tem equivalente no app'); revisar++;
      }
      corpo.appendParagraph('');
    });
    doc.saveAndClose();
    const arq = DriveApp.getFileById(doc.getId());
    pasta.addFile(arq); DriveApp.getRootFolder().removeFile(arq);
    rel.push('convertido: ' + ano + 'º ano · U' + uni + ' · ' + alvo + ' (' + n + ' questões' + (revisar ? ', ' + revisar + ' para revisar' : '') + ')');
  }
  rel.sort();
  Logger.log('Pasta: ' + raiz.getUrl() + '\n' + rel.join('\n'));
  return rel;
}
/** Links do YouTube dos vídeos do formulário, na ordem em que aparecem (Google Forms API). */
function videosDoFormulario_(id) {
  try {
    const r = UrlFetchApp.fetch('https://forms.googleapis.com/v1/forms/' + id, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { Logger.log('Vídeos não lidos (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200)); return []; }
    return (JSON.parse(r.getContentText()).items || []).filter(i => i.videoItem && i.videoItem.video).map(i => i.videoItem.video.youtubeUri || '');
  } catch (e) { Logger.log('Vídeos não lidos: ' + e.message); return []; }
}
function pastaFilha_(pai, nome) { const i = pai.getFoldersByName(nome); return i.hasNext() ? i.next() : pai.createFolder(nome); }
