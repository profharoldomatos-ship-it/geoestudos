/**
 * GeoNotas — controle de notas do Prof. Haroldo Matos
 * Robô (Google Apps Script). A tela fica no GitHub Pages (pasta geonotas/ do
 * repositório geoestudos) e conversa com este robô. Ele lê e grava nas planilhas
 * "Controle [turma] | Geografia | 2026". As fórmulas continuam na planilha:
 * o app só grava em células de lançamento (sem fórmula) e lê os resultados.
 */

const VERSAO_ROBO = 'v21'; // numeração própria do robô do GeoNotas (veja geonotas/NOVIDADES.md)

const CONFIG = {
  ANO: 2026,
  PERIODO: 4, // período em lançamento: abas "NOTAS 4P" e "CADERNOS 4P"
  DIAS_SESSAO: 30, // depois disso, pede a senha de novo
  // chamada: período letivo em curso, horário semanal (1 = segunda … 5 = sexta; cada item é um tempo de aula)
  INICIO: '2026-10-09',
  FIM: '2026-12-23',
  HORARIO: { 1: ['81', '82', '91', '82', '81'], 4: ['71', '72', '71', '72'], 5: ['91', '92', '92'] },
  FERIADOS: { '2026-11-02': 'Finados', '2026-11-15': 'Proclamação da República', '2026-11-20': 'Dia da Consciência Negra', '2026-12-25': 'Natal' },
  // pastas dos formulários de atividade do período em curso (FORMULÁRIOS › ano › período 4)
  PASTAS_FORM: {
    '7': '1z970ApbgEkh0zedIzEcUhC0ieQzCS_rl',
    '8': '14ZZcg9T-JVZEnCoN40raShLMRIKQ4r2K',
    '9': '1aNJVfoW2M246ghRdqWxOT6AArexNu7Cs'
  },
  TURMAS: {
    '71': '19SK9aXF8Lg76aKwuIfs4Yqp9kouH3sSpPB-tx4hXUHg',
    '72': '1XhOcxuW0EKI3okjfiHzf_umGNcPfMoYwDi9keM5McBE',
    '81': '1V17IcX8JYjKOGqlSHB-62x85XqNkTYoVXZZyPDCgf7w',
    '82': '1LBDOXI0xfecIC2t4NJcSPbbC85tKqUakCI5Tj7vENn0',
    '91': '1yso3AaFqHBfCWpHdGaTTN9FsL8liGkjJ_r6jDFF3j2U',
    '92': '1K7Cg7Do-ATOTaLABcbLRsF1TAfE7aqBfaJcGy-V8dIE'
  }
};

/* Ano, período e planilhas em uso ficam guardados pelo próprio robô quando você roda
   ativarNovoAno() ou novoPeriodo(): assim não é preciso editar CONFIG acima para isso.
   (INICIO, FIM, HORARIO, FERIADOS e PASTAS_FORM continuam sendo editados no CONFIG.) */
(function () {
  try {
    const s = PropertiesService.getScriptProperties().getProperty('cfg_ano');
    if (s) { const c = JSON.parse(s); ['ANO', 'PERIODO', 'TURMAS'].forEach(k => { if (c[k]) CONFIG[k] = c[k]; }); }
  } catch (e) { /* segue com o CONFIG do código */ }
})();

/* =====================================================================
   SENHA DO GEONOTAS
   Para criar ou trocar a senha: escreva-a entre as aspas abaixo, escolha
   a função "definirSenha" no menu do editor e clique em Executar.
   Depois APAGUE a senha daqui (deixe '') e salve. O robô guarda só uma
   versão embaralhada, e trocar a senha encerra todas as entradas.
   ===================================================================== */
const SENHA_NOVA = '';

function definirSenha() {
  if (!SENHA_NOVA || SENHA_NOVA.length < 8) throw new Error('Escreva em SENHA_NOVA uma senha com pelo menos 8 caracteres.');
  const sal = Utilities.getUuid();
  const P = PropertiesService.getScriptProperties();
  P.setProperty('senha_sal', sal);
  P.setProperty('senha_hash', hash_(SENHA_NOVA, sal));
  encerrarTodasAsEntradas();
  Logger.log('Senha definida. Agora apague SENHA_NOVA do código (deixe \'\') e salve.');
}

/** Desconecta todos os aparelhos (útil se perder o celular). */
function encerrarTodasAsEntradas() {
  const P = PropertiesService.getScriptProperties();
  Object.keys(P.getProperties()).filter(k => k.indexOf('tok_') === 0).forEach(k => P.deleteProperty(k));
}

function hash_(senha, sal) {
  let h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + '|' + senha, Utilities.Charset.UTF_8);
  for (let i = 0; i < 1000; i++) h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h.concat(Utilities.newBlob(sal).getBytes()));
  return Utilities.base64Encode(h);
}

function sessaoValida_(token) {
  if (!token || typeof token !== 'string') throw new Error('SESSAO');
  const exp = Number(PropertiesService.getScriptProperties().getProperty('tok_' + token) || 0);
  if (!exp || exp < Date.now()) throw new Error('SESSAO');
}

/* ---------- ponto de entrada: a tela (no GitHub) conversa com o robô por aqui ---------- */

function doGet() {
  return json_({ ok: true, app: 'GeoNotas', robo: VERSAO_ROBO, msg: 'Robô do GeoNotas funcionando.' });
}

function doPost(e) {
  let q = {};
  try { q = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, erro: 'Pedido inválido.' }); }
  try {
    switch (q.acao) {
      case 'entrar': return json_({ ok: true, token: entrar_(q.senha) });
      case 'sair':
        if (q.token) PropertiesService.getScriptProperties().deleteProperty('tok_' + q.token);
        return json_({ ok: true });
      case 'config':
        sessaoValida_(q.token);
        return json_({ ok: true, ano: CONFIG.ANO, periodo: CONFIG.PERIODO, turmas: Object.keys(CONFIG.TURMAS), robo: VERSAO_ROBO,
          chamada: { inicio: CONFIG.INICIO, fim: CONFIG.FIM, horario: CONFIG.HORARIO, feriados: CONFIG.FERIADOS } });
      case 'dados':
        sessaoValida_(q.token);
        return json_({ ok: true, dados: readSheet_(sheetFor_(q.turma, q.kind), q.kind), saidas: saidas_(q.turma) });
      case 'formularios':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: listarFormularios_(q.turma), auto: ultimaAutomatica_() });
      case 'previa':
        sessaoValida_(q.token);
        return json_({ ok: true, previa: previaImport_(q.turma, q.form, q.todas), auto: ultimaAutomatica_() });
      case 'importar':
        sessaoValida_(q.token);
        return json_({ ok: true, gravadas: gravarImport_(q.turma, q.cols, q.itens, q.form, q.processados) });
      case 'obs':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: obsListar_(q.turma, q.nome) });
      case 'obsAdd':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: obsAdd_(q.turma, q.nome, q.texto) });
      case 'obsDel':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: obsDel_(q.turma, q.nome, q.linha) });
      case 'chamada':
        sessaoValida_(q.token);
        return json_({ ok: true, chamada: chamadaLer_(q.turma), saidas: saidas_(q.turma) });
      case 'chamadaSalvar':
        sessaoValida_(q.token);
        return json_({ ok: true, chamada: chamadaSalvar_(q.turma, q.data, q.itens, q.na, q.aulas) });
      case 'gabs':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: gabsLer_() });
      case 'gabSalvar':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: gabSalvar_(q.g) });
      case 'gabExcluir':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: gabExcluir_(q.id) });
      case 'respostas':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: respLer_(q.turma) });
      case 'respSalvar':
        sessaoValida_(q.token);
        return json_(Object.assign({ ok: true }, respSalvar_(q)));
      case 'desemp':
        sessaoValida_(q.token);
        return json_({ ok: true, lista: desempLer_(q.turma) });
      case 'desempSalvar':
        sessaoValida_(q.token);
        return json_(Object.assign({ ok: true }, desempSalvar_(q.turma, q.nome, q.row, q.col, q.niveis)));
      case 'saida':
        sessaoValida_(q.token);
        return json_({ ok: true, saidas: saidaSalvar_(q.turma, q.nome, q.data) });
      case 'salvar':
        sessaoValida_(q.token);
        return json_({ ok: true, linha: saveCell_(q.turma, q.kind, q.row, q.col, q.value, q.nome) });
      default:
        return json_({ ok: false, erro: 'Ação desconhecida.' });
    }
  } catch (err) {
    const m = String(err && err.message || err);
    return json_(m === 'SESSAO' ? { ok: false, sessao: false, erro: 'Entre de novo com a senha.' } : { ok: false, erro: m });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function entrar_(senha) {
  const P = PropertiesService.getScriptProperties();
  const sal = P.getProperty('senha_sal'), alvo = P.getProperty('senha_hash');
  if (!sal || !alvo) throw new Error('A senha ainda não foi criada no editor (função definirSenha).');
  // bloqueio contra tentativas: 5 erros seguidos travam a entrada por 15 minutos
  const C = CacheService.getScriptCache();
  const erros = Number(C.get('erros') || 0);
  if (erros >= 5) throw new Error('Muitas tentativas erradas. Aguarde 15 minutos.');
  if (hash_(String(senha || ''), sal) !== alvo) {
    C.put('erros', String(erros + 1), 900);
    throw new Error('Senha incorreta.');
  }
  C.remove('erros');
  const token = Utilities.getUuid() + Utilities.getUuid();
  P.setProperty('tok_' + token, String(Date.now() + CONFIG.DIAS_SESSAO * 864e5));
  const agora = Date.now(), todas = P.getProperties();
  Object.keys(todas).forEach(k => { if (k.indexOf('tok_') === 0 && Number(todas[k]) < agora) P.deleteProperty(k); });
  return token;
}

/** Grava um valor numa célula de lançamento e devolve a linha recalculada. */
function saveCell_(turma, kind, row, col, value, expectedName) {
  row = Number(row); col = Number(col);
  if (!(row > 0 && col > 2)) throw new Error('Célula inválida.');
  if (!(value === '' || value === null || typeof value === 'boolean' || typeof value === 'number')) throw new Error('Valor inválido.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheetFor_(turma, kind);
    const nome = String(sh.getRange(row, 2).getDisplayValue()).trim();
    if (!nome || nome !== expectedName) {
      throw new Error('A planilha mudou (linha ' + row + ' agora é "' + nome + '"). Atualize o app.');
    }
    const cell = sh.getRange(row, col);
    if (cell.getFormula()) throw new Error('Esta célula tem fórmula na planilha e não pode ser editada pelo app.');
    if (value === '' || value === null) cell.clearContent();
    else cell.setValue(value);
    SpreadsheetApp.flush();
    return readRow_(sh, row);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- importação das notas dos formulários (Google Formulários) ---------- */

/** Rode uma vez no editor depois de colar este código, para autorizar a leitura dos formulários. */
function autorizarFormularios() {
  Object.keys(CONFIG.PASTAS_FORM).forEach(a => Logger.log(a + 'º ano: ' + DriveApp.getFolderById(CONFIG.PASTAS_FORM[a]).getName()));
  const f = DriveApp.getFolderById(CONFIG.PASTAS_FORM['9']).getFilesByType(MimeType.GOOGLE_FORMS);
  if (f.hasNext()) Logger.log('Formulário lido: ' + FormApp.openById(f.next().getId()).getTitle());
}

function anoDaTurma_(turma) { return String(turma).charAt(0); }

/* Registro do que já foi importado, por formulário:
   ids = respostas já processadas (não aparecem de novo); rs = alunos que já receberam a nota (por turma). */
function registro_(formId) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('imp_' + formId) || '') || { ids: {}, rs: {} }; }
  catch (e) { return { ids: {}, rs: {} }; }
}
function salvarRegistro_(formId, reg) {
  PropertiesService.getScriptProperties().setProperty('imp_' + formId, JSON.stringify(reg));
}

/** Formulários de atividade do ano da turma (só a pasta, sem subpastas), com quantas respostas novas há. */
function listarFormularios_(turma) {
  const pasta = CONFIG.PASTAS_FORM[anoDaTurma_(turma)];
  if (!pasta) throw new Error('Pasta de formulários não configurada para a turma ' + turma + '.');
  const it = DriveApp.getFolderById(pasta).getFilesByType(MimeType.GOOGLE_FORMS), lista = [];
  while (it.hasNext()) {
    const f = it.next(), t = f.getName(), m = t.match(/\bC\s*(\d{1,2})\b/i);
    let novas = null;
    try {
      const reg = registro_(f.getId());
      novas = lerRespostas_(FormApp.openById(f.getId()), turma).resp.filter(x => !reg.ids[x.id]).length;
    } catch (e) {}
    lista.push({ id: f.getId(), titulo: t, cap: m ? Number(m[1]) : null, novas });
  }
  return lista.sort((a, b) => (a.cap || 99) - (b.cap || 99));
}

function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
const LIGA_ = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
function tokens_(s) { return norm_(s).split(' ').filter(t => t && !LIGA_[t]); }

/** Compara o nome digitado com a lista: devolve o aluno mais provável e o grau de certeza. */
function casarNome_(digitado, alunos) {
  const tk = tokens_(digitado);
  if (!tk.length) return { r: null, certeza: 'nenhum' };
  const pont = alunos.map(a => {
    const at = tokens_(a.nome);
    let hit = 0;
    tk.forEach(t => { if (at.some(x => x === t || (t.length >= 3 && x.indexOf(t) === 0) || (x.length >= 3 && t.indexOf(x) === 0))) hit++; });
    const primeiro = at[0] === tk[0] || (tk[0].length >= 3 && at[0] && at[0].indexOf(tk[0]) === 0);
    return { r: a.r, s: hit / tk.length + (primeiro ? 0.5 : 0) + hit * 0.01 };
  }).sort((a, b) => b.s - a.s);
  const m = pont[0], seg = pont[1] || { s: 0 };
  if (!m || m.s < 0.5) return { r: null, certeza: 'nenhum' };
  // certo: primeiro nome confere, todas as palavras batem e nenhum colega empata
  const certo = m.s >= 1.5 && m.s - seg.s >= 0.3;
  return { r: m.r, certeza: certo ? 'certo' : 'duvida' };
}

function pontosItem_(item) {
  const T = FormApp.ItemType, t = item.getType();
  const conv = { MULTIPLE_CHOICE: 'asMultipleChoiceItem', CHECKBOX: 'asCheckboxItem', LIST: 'asListItem', TEXT: 'asTextItem',
    PARAGRAPH_TEXT: 'asParagraphTextItem', SCALE: 'asScaleItem', DATE: 'asDateItem', TIME: 'asTimeItem', GRID: null };
  for (const k in conv) { if (t === T[k] && conv[k]) { try { return item[conv[k]]().getPoints() || 0; } catch (e) { return 0; } } }
  return 0;
}

/** Colunas da aba de notas do período para um capítulo: a marcação da atividade e, se houver, a nota. */
function colunasCap_(dados, cap) {
  const re = new RegExp('\\bC(AP\\.?)?\\s*' + cap + '\\b', 'i');
  const marca = dados.columns.find(c => !c.calc && re.test(c.leaf) && !/^NOTA/i.test(c.leaf));
  if (!marca) return null;
  const i = dados.columns.indexOf(marca), prox = dados.columns[i + 1];
  const nota = prox && !prox.calc && !prox.check && /^NOTA/i.test(prox.leaf) ? prox : null;
  return { marca: { c: marca.c, label: marca.label, check: marca.check }, nota: nota ? { c: nota.c, label: nota.label } : null };
}

/** Respostas da turma (em ordem de envio), com nota 0–10. */
function lerRespostas_(form, turma) {
  const itens = form.getItems();
  const itNome = itens.find(i => /nome/i.test(i.getTitle())), itTurma = itens.find(i => /turma/i.test(i.getTitle()));
  if (!itNome) throw new Error('O formulário não tem uma pergunta de NOME.');
  const total = itens.reduce((s, i) => s + pontosItem_(i), 0);
  // v13: questões de parágrafo com pontos são corrigidas à mão no Forms (valem 0 até a correção)
  const escIds = {}; itens.forEach(i => { if (i.getType() === FormApp.ItemType.PARAGRAPH_TEXT && pontosItem_(i) > 0) escIds[i.getId()] = 1; });
  // só respostas deste período: os formulários são reaproveitados de um ano para o outro
  // e ainda guardam as respostas das turmas antigas (aceita até 30 dias antes do início)
  const desde = new Date(CONFIG.INICIO + 'T00:00:00'); desde.setDate(desde.getDate() - 30);
  const resp = form.getResponses().filter(rp => rp.getTimestamp() >= desde)
    .sort((a, b) => a.getTimestamp() - b.getTimestamp()).map(rp => {
    const ir = rp.getItemResponses();
    const val = it => { const x = it && ir.find(y => y.getItem().getId() === it.getId()); return x ? String(x.getResponse()).trim() : ''; };
    const nome = val(itNome), tur = val(itTurma), digTur = (tur.match(/\d/g) || []).join('');
    let pts = 0, ptsEsc = 0;
    rp.getGradableItemResponses().forEach(g => { const v = Number(g.getScore()) || 0; pts += v; if (escIds[g.getItem().getId()]) ptsEsc += v; });
    return { id: rp.getId(), nome, turma: tur, mesmaTurma: digTur === String(turma) ? true : (digTur.length >= 2 ? false : null),
      quando: rp.getTimestamp().toISOString(), nota: total ? Math.round(pts / total * 100) / 10 : null, pontos: pts,
      notaObj: total ? Math.round((pts - ptsEsc) / total * 100) / 10 : null };   // v13: nota sem a questão escrita
  }).filter(x => x.mesmaTurma !== false);
  return { total, resp, temEsc: Object.keys(escIds).length > 0 };
}

/** Prévia da importação. Por padrão traz só as respostas ainda não processadas (todas=true traz tudo). */
function previaImport_(turma, formId, todas) {
  const form = FormApp.openById(formId), titulo = form.getTitle();
  const m = titulo.match(/\bC\s*(\d{1,2})\b/i);
  if (!m) throw new Error('Não achei o capítulo (ex.: C13) no título do formulário.');
  const cap = Number(m[1]);
  const sh = sheetFor_(turma, 'notas'), dados = readSheet_(sh, 'notas');
  const cols = colunasCap_(dados, cap);
  if (!cols) throw new Error('Não achei na aba ' + sh.getName() + ' da turma ' + turma + ' a coluna da atividade do capítulo ' + cap + '.');
  const alunos = dados.rows.map(r => ({ r: r.r, nome: r.nome }));
  const lidas = lerRespostas_(form, turma), reg = registro_(formId), jaRs = reg.rs[turma] || {};
  let resp = lidas.resp;
  const jaImportadas = resp.filter(x => reg.ids[x.id]).length;
  resp.forEach(x => {
    x.feita = !!reg.ids[x.id];
    const c = casarNome_(x.nome, alunos);
    x.r = c.r;
    x.certeza = x.mesmaTurma === null && c.certeza === 'certo' ? 'duvida' : c.certeza;
    // aluno que já recebeu a nota desta atividade: um envio novo dele é repetido (vale o primeiro)
    const nomeR = x.r && (alunos.find(a => a.r === x.r) || {}).nome;
    if (!x.feita && nomeR && jaRs[norm_(nomeR)]) x.certeza = 'repetido';
  });
  if (!todas) resp = resp.filter(x => !x.feita);
  const atual = {};
  dados.rows.forEach(r => atual[r.r] = { marca: r.cells[cols.marca.c].v, nota: cols.nota ? r.cells[cols.nota.c].v : null });
  return { titulo, cap, total: lidas.total, cols, alunos, respostas: resp, atual, jaImportadas, todas: !!todas };
}

/** Grava as notas: marca a atividade e, se houver coluna, a nota. Registra as respostas processadas. */
function gravarImport_(turma, cols, itens, formId, processados) {
  if (!cols || !cols.marca || !Array.isArray(itens)) throw new Error('Pedido inválido.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheetFor_(turma, 'notas'); let n = 0;
    const reg = formId ? registro_(formId) : null;
    if (reg && !reg.rs[turma]) reg.rs[turma] = {};
    itens.forEach(x => {
      const r = Number(x.r); if (!(r > 0)) return;
      if (String(sh.getRange(r, 2).getDisplayValue()).trim() !== x.nome) throw new Error('A planilha mudou (linha ' + r + '). Atualize o app e importe de novo.');
      if (x.soRegistro) { if (reg) reg.rs[turma][norm_(x.nome)] = 1; return; }
      const m = sh.getRange(r, Number(cols.marca.c));
      if (!m.getFormula()) m.setValue(cols.marca.check ? true : x.nota);
      if (cols.nota && typeof x.nota === 'number') {
        const c = sh.getRange(r, Number(cols.nota.c));
        if (!c.getFormula()) c.setValue(x.nota);
      }
      if (reg) reg.rs[turma][norm_(x.nome)] = 1;
      n++;
    });
    SpreadsheetApp.flush();
    if (reg) { (processados || []).forEach(id => { if (id) reg.ids[id] = 1; }); salvarRegistro_(formId, reg); }
    return n;
  } finally { lock.releaseLock(); }
}

/* ---------- importação automática (de hora em hora) ----------
   Grava sozinha só as respostas com nome conferido com segurança e turma informada.
   As duvidosas ficam esperando a conferência no app. */
function importarAutomatico() {
  const log = [];
  const app = fixacoesDoApp_();                          // v11: envios das Atividades de Fixação feitas no GeoEstudos
  const regApp = registroApp_();
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    let forms = [];
    try { forms = listarFormularios_(turma).filter(f => f.cap); } catch (e) { log.push(turma + ': ' + e.message); }
    const ano = anoDaTurma_(turma), envApp = (app.envios[ano] || []).filter(x => x.turma === turma && !regApp.ids[x.id]);
    const pend = (app.pend[ano] || []).filter(x => x.turma === turma);
    const caps = {};
    forms.filter(f => f.novas).forEach(f => caps[f.cap] = 1);
    envApp.forEach(x => caps[x.cap] = 1);
    Object.keys(caps).map(Number).forEach(cap => {
      try { importarCap_(turma, cap, forms.filter(f => f.cap === cap && f.novas), envApp.filter(x => x.cap === cap), regApp, log, pend.filter(x => x.cap === cap)); }
      catch (e) { log.push(turma + ' · cap. ' + cap + ': ' + e.message); }
    });
    // depois do prazo (+3 dias para envios guardados sem internet chegarem): quem não enviou fica com zero
    Object.keys(app.prazos[ano] || {}).forEach(cap => {
      try { zerarQuemNaoEnviou_(turma, Number(cap), app.prazos[ano][cap], log, pend.filter(x => x.cap === Number(cap))); } catch (e) { log.push(turma + ' · cap. ' + cap + ' (zero): ' + e.message); }
    });
  });
  salvarRegistroApp_(regApp);
  try { atualizarCorrigidas_(log); } catch (e) { log.push('Correções do Forms: ' + e.message); }
  PropertiesService.getScriptProperties().setProperty('auto_ultima', JSON.stringify({ quando: new Date().toISOString(), log: log.slice(0, 40) }));
  Logger.log(log.join('\n') || 'Nada novo para importar.');
}

/* ---------- v13: questão escrita corrigida no Forms depois da importação ----------
   A nota importada antes da correção só tinha as objetivas (ex.: 5). Quando o professor corrige
   a questão escrita no Google Forms, a nota do formulário sobe; aqui ela é levada para a planilha.
   Só troca a nota se a célula ainda tem exatamente a nota importada sem a escrita (nunca mexe numa
   nota digitada à mão) e usa só o primeiro envio de cada aluno. */
function atualizarCorrigidas_(log) {
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    let forms = [];
    try { forms = listarFormularios_(turma).filter(f => f.cap); } catch (e) { return; }
    const sh = sheetFor_(turma, 'notas'), dados = readSheet_(sh, 'notas');
    const alunos = dados.rows.map(r => ({ r: r.r, nome: r.nome }));
    forms.forEach(f => {
      try {
        const cols = colunasCap_(dados, f.cap);
        if (!cols || !cols.nota) return;
        const lidas = lerRespostas_(FormApp.openById(f.id), turma);
        if (!lidas.temEsc) return;
        const reg = registro_(f.id), primeiro = {};
        lidas.resp.forEach(x => {
          if (!reg.ids[x.id] || x.mesmaTurma !== true) return;
          const c = casarNome_(x.nome, alunos);
          if (c.certeza !== 'certo' || !c.r || primeiro[c.r]) return;
          primeiro[c.r] = x;
        });
        Object.keys(primeiro).forEach(r => {
          const x = primeiro[r], row = dados.rows.find(z => z.r === Number(r)), cel = row && row.cells[cols.nota.c];
          if (!cel || !cel.ed || x.nota == null || x.notaObj == null) return;
          const atual = Number(String(cel.v).replace(',', '.'));
          if (String(cel.v) === '' || isNaN(atual)) return;
          if (Math.abs(atual - x.notaObj) > 0.051 || Math.abs(x.nota - atual) < 0.051) return;
          const c = sh.getRange(Number(r), Number(cols.nota.c));
          if (c.getFormula()) return;
          c.setValue(x.nota);
          log.push(turma + ' · cap. ' + f.cap + ': ' + row.nome + ' ' + String(atual).replace('.', ',') + ' → ' + String(x.nota).replace('.', ',') + ' (questão escrita corrigida no Forms)');
        });
      } catch (e) { log.push(turma + ' · ' + f.titulo + ': ' + e.message); }
    });
  });
  SpreadsheetApp.flush();
}
/** Para rodar à mão no editor: atualiza já as notas das questões escritas corrigidas no Forms. */
function atualizarCorrecoesDoForms() { const log = []; atualizarCorrigidas_(log); Logger.log(log.join('\n') || 'Nenhuma nota para atualizar.'); }

/** Junta formulário e app num capítulo: vale o PRIMEIRO envio de cada aluno, venha de onde vier. */
function importarCap_(turma, cap, forms, envApp, regApp, log, pend) {
  const sh = sheetFor_(turma, 'notas'), dados = readSheet_(sh, 'notas'), cols = colunasCap_(dados, cap);
  if (!cols) { log.push(turma + ' · cap. ' + cap + ': não achei a coluna da atividade na aba ' + sh.getName()); return; }
  const alunos = dados.rows.map(r => ({ r: r.r, nome: r.nome }));
  const atual = {}; dados.rows.forEach(r => atual[r.r] = { marca: r.cells[cols.marca.c].v, nota: cols.nota ? r.cells[cols.nota.c].v : null });
  const cand = [], regs = {};
  forms.forEach(f => {
    const p = previaImport_(turma, f.id, false);
    regs[f.id] = registro_(f.id);
    p.respostas.forEach(x => {
      if (x.certeza === 'certo' && x.mesmaTurma === true && x.r) cand.push({ fonte: f.id, id: x.id, r: x.r, nota: x.nota, quando: x.quando });
      else if (x.certeza === 'repetido') { regs[f.id].ids[x.id] = 1; }      // repetido: vale o primeiro, já lançado
    });
  });
  envApp.forEach(x => {
    const c = casarNome_(x.nome, alunos);
    if (c.certeza === 'certo' && c.r) cand.push({ fonte: 'app', id: x.id, r: c.r, nota: x.nota, quando: x.quando });
    else log.push(turma + ' · cap. ' + cap + ' (app): confira o nome "' + x.nome + '" — não achei na planilha com segurança');
  });
  (pend || []).forEach(x => { const c = casarNome_(x.nome, alunos); if (c.certeza === 'certo' && c.r) cand.push({ fonte: 'pend', r: c.r, quando: x.quando }); });
  cand.sort((a, b) => String(a.quando).localeCompare(String(b.quando)));
  const visto = {}, itens = [];
  cand.forEach(x => {
    if (x.fonte === 'pend') { visto[x.r] = 1; return; }       // envio do app ainda em correção: ele é o primeiro, os seguintes não valem
    const marcar = () => { if (x.fonte === 'app') regApp.ids[x.id] = 1; else regs[x.fonte].ids[x.id] = 1; };
    marcar();
    if (visto[x.r]) return;                     // segundo envio do mesmo aluno: não vale
    visto[x.r] = 1;
    const at = atual[x.r] || {}, temValor = cols.nota ? String(at.nota == null ? '' : at.nota) !== '' : at.marca === true;
    const nome = (alunos.find(a => a.r === x.r) || {}).nome;
    itens.push({ r: x.r, nome: nome, nota: x.nota, soRegistro: temValor });
    if (x.fonte !== 'app') { const rg = regs[x.fonte]; (rg.rs[turma] = rg.rs[turma] || {})[norm_(nome)] = 1; }
  });
  if (itens.length) gravarImport_(turma, cols, itens, null, null);
  Object.keys(regs).forEach(fid => salvarRegistro_(fid, regs[fid]));
  const novas = itens.filter(x => !x.soRegistro).length;
  if (novas) log.push(turma + ' · cap. ' + cap + ': ' + novas + ' nota(s)');
}

/** Envios das Atividades de Fixação do GeoEstudos (planilha "GeoEstudos - Notas das atividades") e os prazos (arquivo de dados do app). */
function fixacoesDoApp_() {
  const out = { envios: {}, prazos: {}, pend: {} };
  try {
    const it = DriveApp.getFilesByName('GeoEstudos - Notas das atividades (não apagar)');
    if (it.hasNext()) {
      SpreadsheetApp.open(it.next()).getSheets().forEach(sh => {
        const m = sh.getName().match(/^(\d)º ano · Fixação (\d+)(?!.*teste)/);
        if (!m || sh.getLastRow() < 2) return;
        const v = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(10, Math.min(15, sh.getLastColumn()))).getValues();
        v.forEach((l, k) => {
          if (!(l[0] instanceof Date)) return;
          if (l[6] === '' || l[6] == null) {
            // v12: questão escrita aguardando a correção do professor: a nota entra depois; até lá ninguém zera nem conta outro envio
            if (/aguardando/i.test(String(l[14] || ''))) (out.pend[m[1]] = out.pend[m[1]] || []).push({ cap: Number(m[2]), turma: String(l[2]),
              nome: String(l[3] && !/^\(/.test(String(l[3])) ? l[3] : l[4]), quando: l[0].toISOString() });
            return;
          }
          (out.envios[m[1]] = out.envios[m[1]] || []).push({ id: sh.getSheetId() + '|' + (l[9] || k), cap: Number(m[2]), turma: String(l[2]),
            nome: String(l[3] && !/^\(/.test(String(l[3])) ? l[3] : l[4]), nota: Number(l[6]), quando: l[0].toISOString() });
        });
      });
    }
  } catch (e) { Logger.log('Planilha de notas do app: ' + e.message); }
  try {
    const it = DriveApp.getFilesByName('GeoEstudos - dados do app (não apagar).json');
    if (it.hasNext()) {
      const d = JSON.parse(it.next().getBlob().getDataAsString('UTF-8'));
      (d.anos || []).forEach(a => (a.unidades || []).filter(u => Number(u.n) === CONFIG.PERIODO).forEach(u => (u.caps || []).forEach(c => {
        if (c.fix && !c.fix.teste && c.fix.prazo) (out.prazos[String(a.ano)] = out.prazos[String(a.ano)] || {})[c.n] = c.fix.prazo;
      })));
    }
  } catch (e) { Logger.log('Dados do app: ' + e.message); }
  return out;
}
function registroApp_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('imp_app') || '') || { ids: {}, zeros: {} }; } catch (e) { return { ids: {}, zeros: {} }; }
}
function salvarRegistroApp_(reg) {
  // guarda só o necessário (a propriedade tem limite de tamanho)
  PropertiesService.getScriptProperties().setProperty('imp_app', JSON.stringify({ ids: reg.ids, zeros: reg.zeros || {} }));
}
/** Três dias depois do prazo, quem não tem nada na atividade fica com 0 (uma vez só por turma e capítulo). */
function zerarQuemNaoEnviou_(turma, cap, prazo, log, pend) {
  const lim = new Date(prazo + 'T23:59:59'); lim.setDate(lim.getDate() + 3);
  if (new Date() < lim) return;
  const reg = registroApp_(), k = turma + '|' + cap + '|' + prazo;
  if ((reg.zeros || {})[k]) return;
  const sh = sheetFor_(turma, 'notas'), dados = readSheet_(sh, 'notas'), cols = colunasCap_(dados, cap);
  if (!cols) return;
  let n = 0;
  // quem enviou com questão escrita ainda não corrigida não fica com zero; se houver, espera a próxima rodada
  const emCorrecao = {}, lista = dados.rows.map(r => ({ r: r.r, nome: r.nome }));
  (pend || []).forEach(x => { const c = casarNome_(x.nome, lista); if (c.r) emCorrecao[c.r] = 1; });
  dados.rows.forEach(r => {
    if (emCorrecao[r.r]) return;
    const m = r.cells[cols.marca.c], nt = cols.nota ? r.cells[cols.nota.c] : null;
    const vazio = cols.nota ? String(nt.v == null ? '' : nt.v) === '' : m.v !== true && String(m.v == null ? '' : m.v) === '';
    if (!vazio) return;
    if (cols.nota) { const c = sh.getRange(r.r, Number(cols.nota.c)); if (!c.getFormula()) { c.setValue(0); n++; } }
    else { const c = sh.getRange(r.r, Number(cols.marca.c)); if (!c.getFormula()) { c.setValue(cols.marca.check ? false : 0); n++; } }
  });
  reg.zeros = reg.zeros || {}; reg.zeros[k] = new Date().toISOString(); salvarRegistroApp_(reg);
  if (n) log.push(turma + ' · cap. ' + cap + ': ' + n + ' zero(s) — não enviaram até ' + prazo);
}

/** Rode uma vez no editor para ligar a importação automática de hora em hora. */
function ligarImportacaoAutomatica() {
  desligarImportacaoAutomatica();
  ScriptApp.newTrigger('importarAutomatico').timeBased().everyHours(1).create();
  Logger.log('Importação automática ligada: de hora em hora.');
}
function desligarImportacaoAutomatica() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'importarAutomatico').forEach(t => ScriptApp.deleteTrigger(t));
}
function ultimaAutomatica_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('auto_ultima') || 'null'); } catch (e) { return null; }
}

/* ---------- observações sobre os alunos ----------
   Registro com data, numa aba OBSERVAÇÕES da planilha de controle da turma (criada se não existir). */
function abaObs_(turma) {
  const id = CONFIG.TURMAS[turma];
  if (!id) throw new Error('Turma não configurada: ' + turma);
  const ss = SpreadsheetApp.openById(id);
  let sh = ss.getSheetByName('OBSERVAÇÕES');
  if (!sh) {
    sh = ss.insertSheet('OBSERVAÇÕES');
    sh.getRange(1, 1, 1, 3).setValues([['DATA', 'ALUNO', 'OBSERVAÇÃO']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 280); sh.setColumnWidth(3, 520);
    sh.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
    sh.getRange('C:C').setWrap(true);
  }
  return sh;
}
function obsListar_(turma, nome) {
  const sh = abaObs_(turma), n = sh.getLastRow();
  if (n < 2) return [];
  const alvo = String(nome || '').trim();
  return sh.getRange(2, 1, n - 1, 3).getValues()
    .map((v, i) => ({ linha: i + 2, quando: v[0] instanceof Date ? v[0].toISOString() : String(v[0]), aluno: String(v[1]).trim(), texto: String(v[2]) }))
    .filter(x => x.aluno === alvo && x.texto)
    .reverse();
}
function obsAdd_(turma, nome, texto) {
  texto = String(texto || '').trim().slice(0, 3000);
  if (!nome || !texto) throw new Error('Escreva a observação antes de salvar.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { abaObs_(turma).appendRow([new Date(), String(nome).trim(), texto]); }
  finally { lock.releaseLock(); }
  return obsListar_(turma, nome);
}
function obsDel_(turma, nome, linha) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = abaObs_(turma), r = Number(linha);
    if (!(r >= 2) || String(sh.getRange(r, 2).getValue()).trim() !== String(nome).trim()) throw new Error('A observação mudou de lugar na planilha. Atualize e tente de novo.');
    sh.deleteRow(r);
  } finally { lock.releaseLock(); }
  return obsListar_(turma, nome);
}

/* ---------- chamada ----------
   Aba CHAMADA da planilha da turma, uma linha por aluno por dia:
   DATA (dd/mm/aaaa) | ALUNO | REGISTRO (P, F, FJ) | AULAS (aulas dadas no dia) | OBSERVAÇÃO.
   Dia sem aula (todo ou parte): linha com ALUNO = "(SEM AULA)", REGISTRO = NA, AULAS = aulas não dadas, OBSERVAÇÃO = justificativa. */
const SEM_AULA_ = '(SEM AULA)';
const RETIRADO_ = 'RETIRADO DE SALA'; // v14: aluno presente que precisou ser levado à coordenação
function abaChamada_(turma) {
  const ss = SpreadsheetApp.openById(CONFIG.TURMAS[turma]);
  let sh = ss.getSheetByName('CHAMADA');
  if (!sh) {
    sh = ss.insertSheet('CHAMADA');
    sh.getRange(1, 1, 1, 5).setValues([['DATA', 'ALUNO', 'REGISTRO', 'AULAS', 'OBSERVAÇÃO']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.setColumnWidth(1, 100); sh.setColumnWidth(2, 300); sh.setColumnWidth(5, 360);
  }
  return sh;
}
function chamadaLer_(turma) {
  if (!CONFIG.TURMAS[turma]) throw new Error('Turma não configurada: ' + turma);
  const sh = abaChamada_(turma), n = sh.getLastRow();
  const reg = n < 2 ? [] : sh.getRange(2, 1, n - 1, 5).getDisplayValues().filter(r => r[0] && r[1]);
  const notas = readSheet_(sheetFor_(turma, 'notas'), 'notas');
  return { alunos: notas.rows.map(r => r.nome), registros: reg };
}
function chamadaSalvar_(turma, data, itens, na, aulas) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(String(data))) throw new Error('Data inválida.');
  const OK = { P: 1, F: 1, FJ: 1 };
  const novas = [];
  if (na && Number(na.aulas) > 0) novas.push([data, SEM_AULA_, 'NA', Number(na.aulas), String(na.obs || '').slice(0, 500)]);
  (itens || []).forEach(x => { if (x && x.aluno && OK[x.reg]) novas.push([data, String(x.aluno).trim(), x.reg, Number(aulas) || 0, x.ret && x.reg === 'P' ? RETIRADO_ : '']); });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = abaChamada_(turma), n = sh.getLastRow();
    const atuais = n < 2 ? [] : sh.getRange(2, 1, n - 1, 5).getDisplayValues().filter(r => r[0] && r[0] !== data);
    const todas = atuais.concat(novas).sort((a, b) => chave_(a[0]).localeCompare(chave_(b[0])));
    if (n >= 2) sh.getRange(2, 1, n - 1, 5).clearContent();
    if (todas.length) {
      sh.getRange(2, 1, todas.length, 1).setNumberFormat('@');
      sh.getRange(2, 1, todas.length, 5).setValues(todas);
    }
  } finally { lock.releaseLock(); }
  return chamadaLer_(turma);
}
function chave_(d) { const m = String(d).split('/'); return m.length === 3 ? m[2] + m[1] + m[0] : String(d); }




/* =====================================================================
   v18: NOTAS COM 1 CASA DECIMAL NAS PLANILHAS (rodar no editor do Apps Script)
   A v17 escrevia ROUND(…,1) com vírgula; nas planilhas em português a vírgula é a casa
   decimal, e isso quebrou as fórmulas (Nota 1 com #ERROR!, Média da Nota 2 e da recuperação
   divididas por 5,1 / 4,1). A v18 usa ROUND((…)*10)/10, que não depende de vírgula nem de
   ponto-e-vírgula.
   consertarArredondamento(): conserta as fórmulas que a v17 estragou e deixa as três colunas
     (Nota 1, Média da Nota 2, Média da recuperação paralela) com 1 casa. Pode rodar mais de
     uma vez sem estragar nada.
   desfazerArredondamento(): volta essas fórmulas ao original, sem arredondar.
   A FINAL, a Média regular e os Resultados não são arredondados.
   ===================================================================== */
const ALVOS_ARRED_ = [
  l => /^NOTA 1( › (NOTA|MÉDIA))?$/.test(l),
  l => /^MÉDIA NOTA 2/.test(l),
  l => /^MÉDIA RECUP/.test(l)
];
/* fórmula original a partir de qualquer versão arredondada (v17 estragada ou v18) */
function formulaOriginal_(f) {
  let m = f.match(/^=ROUND\(\((.*)\)\*10\)\/10$/i);                 // v18
  if (m) return '=' + m[1];
  m = f.match(/^=ROUND\((.*)\)$/i);                                  // v17: ROUND(orig,1) mal lido
  if (m) {
    const inner = m[1].replace(/[;,]\s*0$/, '');                      // ROUND(x;0) que a planilha completou
    if (/[.,]1$/.test(inner)) return '=' + inner.slice(0, -2);        // tira o ",1" que a v17 colou
  }
  return f;                                                          // nunca foi arredondada
}
function arredondarNotas() { consertarArredondamento(); }
function consertarArredondamento() { mexerArred_(true); }
function desfazerArredondamento() { mexerArred_(false); }
function mexerArred_(liga) {
  const log = [];
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    const sh = sheetFor_(turma, 'notas'), d = readSheet_(sh, 'notas');
    const cols = d.columns.filter(c => c.calc && ALVOS_ARRED_.some(t => t(String(c.label).replace(/\s+/g, ' ').trim())));
    let n = 0; const esperado = [];
    cols.forEach(c => {
      d.rows.forEach(r => {
        const cel = sh.getRange(r.r, c.c), f = cel.getFormula();
        if (!f) return;                                   // nota digitada (avaliação diferenciada, transferido): não mexe
        const orig = formulaOriginal_(f);
        const nova = liga ? '=ROUND((' + orig.slice(1) + ')*10)/10' : orig;
        if (nova !== f) { cel.setFormula(nova); n++; esperado.push([cel, nova]); }
      });
    });
    SpreadsheetApp.flush();
    // conferência 1: a planilha guardou exatamente a fórmula que mandamos?
    const difer = esperado.filter(([cel, nova]) => cel.getFormula().replace(/\s/g, '') !== nova.replace(/\s/g, ''));
    // conferência: nenhuma célula dessas colunas pode ficar com erro
    const erros = [];
    cols.forEach(c => d.rows.forEach(r => { const v = sh.getRange(r.r, c.c).getDisplayValue(); if (/^#/.test(v)) erros.push(sh.getRange(r.r, c.c).getA1Notation() + ' ' + v); }));
    log.push(turma + ': ' + n + ' fórmulas ' + (liga ? 'arredondadas' : 'restauradas') + (erros.length ? ' — ERRO em ' + erros.slice(0, 5).join(', ') : ' — sem erros') +
      (difer.length ? ' — ATENÇÃO: ' + difer.length + ' fórmulas ficaram diferentes, ex.: ' + difer[0][0].getA1Notation() + ' ' + difer[0][0].getFormula() : '') +
      ' (' + cols.map(c => c.label.replace(/\s+/g, ' ')).join(' · ') + ')');
  });
  Logger.log(log.join('\n'));
}
/* =====================================================================
   v19: PROJETO PATRIMÔNIO + RECUPERAÇÃO FINAL (rodar no editor: montarPatrimonioERF)
   NOTAS 4P, logo depois da FINAL:
     PROJ. PATRIM. (nota digitada) · RESULTADO 4P = MAX(FINAL; (FINAL + PATRIM)/2), 1 casa.
     O Patrimônio só entra se aumentar a nota; sem nota no projeto, fica a FINAL.
   RESULT. FINAIS: o 4º período passa a vir do RESULTADO 4P; e ganha
     RECUP. FINAL (nota digitada) · MÉDIA APÓS RF = (média final + RF)/2 · SITUAÇÃO.
   Pode rodar de novo sem estragar nada. No fim, o registro mostra o que fez em cada turma.
   ===================================================================== */
function montarPatrimonioERF() {
  const log = [];
  Object.keys(CONFIG.TURMAS).forEach(t => {
    try { log.push(t + ': ' + montarPatrimTurma_(t)); }
    catch (e) { log.push(t + ': ERRO — ' + e.message); }
  });
  Logger.log(log.join('\n'));
}
/* escreve fórmulas conferindo o resultado: se a planilha ler a vírgula como casa decimal, usa ";" */
function escreverFormulas_(rng, fs) {
  const semAspas = f => { let o = '', a = false; for (const ch of f) { if (ch === '"') a = !a; o += (!a && ch === ',') ? ';' : ch; } return o; };
  const limpa = f => String(f).replace(/\s/g, '').replace(/;/g, ',').toUpperCase();
  const tenta = conv => {
    rng.setFormulas(fs.map(l => l.map(f => f ? conv(f) : '')));
    SpreadsheetApp.flush();
    const lidas = rng.getFormulas(), disp = rng.getDisplayValues();
    return fs.every((l, i) => l.every((f, j) => !f || (limpa(lidas[i][j]) === limpa(f) && !/^#/.test(disp[i][j]))));
  };
  if (tenta(f => f)) return;
  if (tenta(semAspas)) return;
  throw new Error('a planilha não aceitou as fórmulas em ' + rng.getA1Notation() + ' (ex.: ' + rng.getFormulas()[0].find(Boolean) + ' → ' + rng.getDisplayValues()[0].find(Boolean) + ')');
}
function colLetra_(c) { let s = ''; for (; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; }
function cabecalho_(sh, linhaCab, col, texto, modelo) {
  const ult = sh.getMaxRows();
  if (modelo) sh.getRange(1, modelo, ult, 1).copyFormatToRange(sh, col, col, 1, ult);
  sh.getRange(linhaCab, col).setValue(texto);
}
function montarPatrimTurma_(turma) {
  const nB = sheetFor_(turma, 'notas'), ss = nB.getParent();
  const ini = primeiraLinha_(nB), lc = nB.getLastColumn();
  const cab = nB.getRange(1, 1, ini - 1, lc).getDisplayValues();
  let cF = 0, lF = 0;
  cab.forEach((r, i) => r.forEach((t, c) => { if (!cF && /^FINAL\b/i.test(String(t).trim())) { cF = c + 1; lF = i + 1; } }));
  if (!cF) throw new Error('não achei a coluna FINAL na aba ' + nB.getName());
  if (/^FINAL\s*1$/i.test(nB.getRange(lF, cF).getDisplayValue().trim())) nB.getRange(lF, cF).setValue('FINAL');
  const cP = cF + 1, cM = cF + 2, LF = colLetra_(cF), LP = colLetra_(cP), LM = colLetra_(cM);
  // alunos
  const nomes = nB.getRange(ini, 2, LINHAS_ALUNOS_, 1).getDisplayValues().map(r => r[0].trim());
  let n = nomes.findIndex(x => !x); if (n < 0) n = nomes.length;
  if (!n) throw new Error('sem alunos na aba ' + nB.getName());
  const fFin = nB.getRange(ini, cF, n, 1).getFormulas().map(r => r[0]);
  // coluna do Patrimônio: na 81 ela era uma fórmula =(FINAL+8)/2; vira a nota 8 digitada
  const pR = nB.getRange(ini, cP, n, 1), pF = pR.getFormulas(), pV = pR.getValues();
  let conv = 0;
  const pNovo = pV.map((v, i) => {
    const f = pF[i][0];
    if (!f) return [v[0]];
    const m = f.replace(/\s/g, '').match(/^=\(?[A-Z]+\d+\+([\d.]+)\)\/2$/i);
    if (!m) throw new Error('a coluna ' + LP + ' tem uma fórmula que não reconheço (' + f + '); conserte à mão e rode de novo');
    conv++; return [Number(m[1])];
  });
  if (conv) pR.setValues(pNovo);
  const tinhaP = String(nB.getRange(lF, cP).getDisplayValue()).trim(), tinhaM = String(nB.getRange(lF, cM).getDisplayValue()).trim();
  cabecalho_(nB, lF, cP, 'PROJ. PATRIM.', tinhaP ? 0 : cF);
  cabecalho_(nB, lF, cM, 'RESULTADO 4P', tinhaM ? 0 : cF);
  escreverFormulas_(nB.getRange(ini, cM, n, 1), fFin.map((f, i) => {
    const r = ini + i;
    return [f ? '=IF(' + LF + r + '="","",ROUND(MAX(' + LF + r + ',(' + LF + r + '+N(' + LP + r + '))/2),1))' : ''];
  }));
  const comPat = pNovo.filter(v => v[0] !== '' && v[0] !== null).length;
  // ---------- RESULT. FINAIS ----------
  const rs = sheetFor_(turma, 'final'), iR = primeiraLinha_(rs), lcR = rs.getLastColumn();
  const cabR = rs.getRange(iR - 1, 1, 1, lcR).getDisplayValues()[0].map(t => String(t).trim());
  const achaR = re => cabR.findIndex(t => re.test(t)) + 1;
  const c4 = achaR(/^4\s*º?\s*PER/i), cMF = achaR(/^M[ÉE]DIA FINAL$/i);
  if (!c4 || !cMF) throw new Error('não achei as colunas 4 PERÍODO e MÉDIA FINAL em ' + rs.getName());
  const cRF = achaR(/^RECUP/i) || cMF + 1, cAp = cRF + 1, cSit = cRF + 2;
  [[cRF, 'RECUP. FINAL'], [cAp, 'MÉDIA APÓS RF'], [cSit, 'SITUAÇÃO']].forEach(([c, t]) => cabecalho_(rs, iR - 1, c, t, cabR[c - 1] ? 0 : cMF));
  const nomesR = rs.getRange(iR, 2, LINHAS_ALUNOS_, 1).getDisplayValues().map(r => r[0].trim());
  let nR = nomesR.findIndex(x => !x); if (nR < 0) nR = nomesR.length;
  const f4 = rs.getRange(iR, c4, nR, 1).getFormulas().map(r => r[0]);
  const LMF = colLetra_(cMF), LRF = colLetra_(cRF), LAp = colLetra_(cAp);
  const aba = "'" + nB.getName() + "'";
  let lig = 0; const semPar = [];
  const novos4 = nomesR.slice(0, nR).map((nm, i) => {
    const k = nomes.slice(0, n).findIndex(x => norm_(x) === norm_(nm));
    if (k < 0 || !fFin[k]) { if (k < 0) semPar.push(nm); return [f4[i] || null]; }
    lig++; return ['=' + aba + '!' + LM + (ini + k)];
  });
  // só reescreve as linhas que têm par na aba de notas; as demais (notas digitadas) ficam como estão
  novos4.forEach((v, i) => { if (v[0] && v[0] !== f4[i] && /^='/.test(v[0])) rs.getRange(iR + i, c4).setFormula(v[0]); });
  SpreadsheetApp.flush();
  escreverFormulas_(rs.getRange(iR, cAp, nR, 2), nomesR.slice(0, nR).map((_, i) => {
    const r = iR + i, I = LMF + r, J = LRF + r, K = LAp + r;
    return ['=IF(' + J + '="","",(' + I + '+' + J + ')/2)',
      '=IF(' + I + '="","",IF(ROUND(' + I + ',2)>=7,"APROVADO",IF(' + J + '="","RECUPERAÇÃO FINAL",IF(ROUND(' + K + ',2)>=7,"APROVADO NA RF","REPROVADO"))))'];
  }));
  const sit = rs.getRange(iR, cSit, nR, 1).getDisplayValues().map(r => r[0]);
  const conta = t => sit.filter(x => x === t).length;
  return n + ' alunos; Patrimônio lançado para ' + comPat + (conv ? ' (' + conv + ' fórmulas da coluna ' + LP + ' viraram nota digitada)' : '') +
    '; RESULTADO 4P na coluna ' + LM + '; resultado ligado em ' + lig + ' linhas' + (semPar.length ? ' (sem par na aba de notas: ' + semPar.join(', ') + ')' : '') +
    '. Situação: ' + conta('APROVADO') + ' aprovados, ' + conta('RECUPERAÇÃO FINAL') + ' em recuperação final.';
}

/* =====================================================================
   v20: NOTAS DO 1º AO 3º PERÍODO CONFORME O GEDUC (rodar no editor: gravarPeriodosGEDUC)
   Médias finais de cada bimestre lidas no Fechamento Bimestral do GEDUC em 16/12/2026.
   Só grava onde a planilha estava diferente; o resto já batia.
   ===================================================================== */
const GEDUC_PERIODOS_ = [
  ['71', 'ANA CRYSTINA MARTINS DOS SANTOS', 1, 7], ['71', 'ANA CRYSTINA MARTINS DOS SANTOS', 2, 4],
  ['71', 'ISABELLE VITORIA SILVA DOS SANTOS', 2, 8],
  ['71', 'JESSIANY VITORIA MARINHO DOS SANTOS', 1, 7], ['71', 'JESSIANY VITORIA MARINHO DOS SANTOS', 2, 7],
  ['71', 'JUAN MIGUEL DA SILVA SANTOS', 1, 8.6],
  ['81', 'HELAYNE AUGUSTA DA SILVA DE SOUSA', 3, 7.3],
  ['91', 'ARTUR RIAN MARTINS DOS SANTOS', 1, 6], ['91', 'ARTUR RIAN MARTINS DOS SANTOS', 2, 6],
  ['92', 'MYKAELLY BEATRIZ DA CONCEICAO DE SOUSA AGUIAR', 1, 7]
];
function gravarPeriodosGEDUC() {
  const log = [];
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    const L = GEDUC_PERIODOS_.filter(x => x[0] === turma);
    const rs = sheetFor_(turma, 'final'), ini = primeiraLinha_(rs);
    const cab = rs.getRange(ini - 1, 1, 1, rs.getLastColumn()).getDisplayValues()[0].map(t => String(t).trim());
    const cP = [1, 2, 3].map(k => cab.findIndex(t => new RegExp('^' + k + '\\s*º?\\s*PER', 'i').test(t)) + 1);
    const c4 = cab.findIndex(t => /^4\s*º?\s*PER/i.test(t)) + 1, cMF = cab.findIndex(t => /^M[ÉE]DIA FINAL$/i.test(t)) + 1;
    const nomes = rs.getRange(ini, 2, LINHAS_ALUNOS_, 1).getDisplayValues().map(r => norm_(r[0]));
    const feitos = [], faltou = [];
    L.forEach(([, nome, p, v]) => {
      const i = nomes.indexOf(norm_(nome));
      if (i < 0 || !cP[p - 1]) { faltou.push(nome); return; }
      const cel = rs.getRange(ini + i, cP[p - 1]), antes = cel.getDisplayValue();
      cel.setValue(v); feitos.push(nome.split(' ')[0] + ' ' + p + 'º: ' + (antes || 'vazio') + ' → ' + v);
    });
    // média final: volta a ser calculada onde estava digitada
    let medias = 0;
    if (cMF && c4) nomes.forEach((n, i) => {
      if (!n) return;
      const cel = rs.getRange(ini + i, cMF);
      if (!cel.getFormula()) { cel.setFormula('=AVERAGE(' + colLetra_(cP[0]) + (ini + i) + ':' + colLetra_(c4) + (ini + i) + ')'); medias++; }
    });
    SpreadsheetApp.flush();
    log.push(turma + ': ' + (feitos.length ? feitos.join('; ') : 'nada a mudar') + (medias ? '; média final recalculada em ' + medias + ' aluno(s)' : '') + (faltou.length ? '; NÃO ACHEI: ' + faltou.join(', ') : ''));
  });
  Logger.log(log.join('\n'));
}

/* =====================================================================
   v21: SAÍDA DE ALUNOS (coluna SAÍDA na RESULT. FINAIS)
   Quem tem data na SAÍDA some da chamada, das notas e das contagens no app;
   a SITUAÇÃO mostra "SAIU". Nada é apagado.
   montarSaidas(): rode uma vez no editor — cria a coluna nas 6 turmas e registra
   as saídas de dezembro de 2026.
   ===================================================================== */
const SAIDAS_INICIAIS_ = [
  ['71', 'JESSIANY VITORIA MARINHO DOS SANTOS'], ['71', 'JAUDENLUCIO SILVA LEITE'],
  ['72', 'MYCHELL ENRIQUE DA CONCEICAO DE SOUSA AGUIAR'],
  ['92', 'HYAGO BRUNO ALVES E ALVES'], ['92', 'IDAILTON SILVA PIMENTA FILHO']
];
function montarSaidas() {
  const hoje = Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy'), log = [];
  Object.keys(CONFIG.TURMAS).forEach(t => {
    try {
      garantirSaida_(t);
      const L = SAIDAS_INICIAIS_.filter(x => x[0] === t).map(x => { saidaSalvar_(t, x[1], hoje); return x[1].split(' ')[0]; });
      const sit = colunasResultado_(t), v = sit.rs.getRange(sit.ini, sit.cSit, sit.n, 1).getDisplayValues().map(r => r[0]);
      log.push(t + ': coluna SAÍDA pronta' + (L.length ? '; saída registrada: ' + L.join(', ') : '') + '. Situação: ' +
        v.filter(x => x === 'APROVADO').length + ' aprovados, ' + v.filter(x => x === 'RECUPERAÇÃO FINAL').length + ' em recuperação final, ' + v.filter(x => x === 'SAIU').length + ' saíram.');
    } catch (e) { log.push(t + ': ERRO — ' + e.message); }
  });
  Logger.log(log.join('\n'));
}
function colunasResultado_(turma) {
  const rs = sheetFor_(turma, 'final'), ini = primeiraLinha_(rs);
  const cab = rs.getRange(ini - 1, 1, 1, rs.getLastColumn()).getDisplayValues()[0].map(t => String(t).trim());
  const acha = re => cab.findIndex(t => re.test(t)) + 1;
  const nomes = rs.getRange(ini, 2, LINHAS_ALUNOS_, 1).getDisplayValues().map(r => r[0].trim());
  let n = nomes.findIndex(x => !x); if (n < 0) n = nomes.length;
  return { rs, ini, n, nomes: nomes.slice(0, n), cMF: acha(/^M[ÉE]DIA FINAL$/i), cRF: acha(/^RECUP/i), cAp: acha(/^M[ÉE]DIA AP[ÓO]S/i), cSit: acha(/^SITUA/i), cSai: acha(/^SA[ÍI]DA$/i) };
}
function garantirSaida_(turma) {
  let k = colunasResultado_(turma);
  if (!k.cSit || !k.cMF || !k.cRF || !k.cAp) throw new Error('rode antes a montarPatrimonioERF (faltam as colunas da recuperação final)');
  if (!k.cSai) { cabecalho_(k.rs, k.ini - 1, k.cSit + 1, 'SAÍDA', k.cSit); k = colunasResultado_(turma); }
  k.rs.getRange(k.ini, k.cSai, LINHAS_ALUNOS_, 1).setNumberFormat('@');
  const L = c => colLetra_(c);
  escreverFormulas_(k.rs.getRange(k.ini, k.cSit, k.n, 1), k.nomes.map((_, i) => {
    const r = k.ini + i, I = L(k.cMF) + r, J = L(k.cRF) + r, K = L(k.cAp) + r, S = L(k.cSai) + r;
    return ['=IF(' + S + '<>"","SAIU",IF(' + I + '="","",IF(ROUND(' + I + ',2)>=7,"APROVADO",IF(' + J + '="","RECUPERAÇÃO FINAL",IF(ROUND(' + K + ',2)>=7,"APROVADO NA RF","REPROVADO")))))'];
  }));
  return k;
}
function saidas_(turma) {
  try {
    const k = colunasResultado_(turma), o = {};
    if (!k.cSai || !k.n) return o;
    const v = k.rs.getRange(k.ini, k.cSai, k.n, 1).getDisplayValues();
    k.nomes.forEach((nm, i) => { const d = String(v[i][0]).trim(); if (d) o[nm] = d; });
    return o;
  } catch (e) { return {}; }
}
function saidaSalvar_(turma, nome, data) {
  data = String(data || '').trim();
  if (data && !/^\d{2}\/\d{2}\/\d{4}$/.test(data)) throw new Error('Data inválida: use dd/mm/aaaa.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    let k = colunasResultado_(turma); if (!k.cSai) k = garantirSaida_(turma);
    const i = k.nomes.findIndex(x => norm_(x) === norm_(nome));
    if (i < 0) throw new Error('Não achei ' + nome + ' na aba ' + k.rs.getName() + '.');
    const cel = k.rs.getRange(k.ini + i, k.cSai);
    if (data) cel.setValue(data); else cel.clearContent();
    SpreadsheetApp.flush();
    return saidas_(turma);
  } finally { lock.releaseLock(); }
}

/* ---------- v15: gabaritos das atividades e respostas lidas pela câmera ----------
   Gabaritos: guardados pelo robô (valem para as duas turmas do mesmo ano escolar), por ano letivo.
   Respostas: aba RESPOSTAS de cada turma, uma linha por aluno × gabarito (a última leitura vale). */
function gabsChave_() { return 'gabs_' + CONFIG.ANO; }
function gabsLer_() {
  const s = PropertiesService.getScriptProperties().getProperty(gabsChave_());
  try { return s ? JSON.parse(s) : []; } catch (e) { return []; }
}
function gabsGravar_(l) {
  const txt = JSON.stringify(l);
  if (txt.length > 8500) throw new Error('Gabaritos demais guardados neste ano: exclua alguns antigos.');
  PropertiesService.getScriptProperties().setProperty(gabsChave_(), txt);
  return l;
}
function gabSalvar_(g) {
  g = g || {};
  const nq = Number(g.nq), alts = Number(g.alts) || 4, chave = String(g.chave || '').toUpperCase();
  if (!g.id || !String(g.nome || '').trim()) throw new Error('Gabarito sem nome.');
  if (!(nq >= 1 && nq <= 30)) throw new Error('O gabarito vai de 1 a 30 questões.');
  if (!new RegExp('^[' + 'ABCDE'.slice(0, alts) + ']{' + nq + '}$').test(chave)) throw new Error('Marque a resposta certa de todas as questões.');
  if (!/^[789]$/.test(String(g.ano))) throw new Error('Ano escolar inválido.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const l = gabsLer_().filter(x => x.id !== g.id);
    l.push({ id: String(g.id), nome: String(g.nome).trim().slice(0, 60), ano: String(g.ano), nq: nq, alts: alts, chave: chave,
      destino: String(g.destino || '').slice(0, 80), entregar: !!g.entregar, grupo: !!g.grupo, criado: g.criado || new Date().toISOString() });
    return gabsGravar_(l);
  } finally { lock.releaseLock(); }
}
function gabExcluir_(id) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { return gabsGravar_(gabsLer_().filter(x => x.id !== id)); } finally { lock.releaseLock(); }
}
const RESP_CAB_ = ['DATA', 'GABARITO', 'NOME DO GABARITO', 'ALUNO', 'RESPOSTAS', 'ACERTOS', 'QUESTÕES', 'NOTA', 'GRUPO'];
function abaResp_(turma) {
  const id = CONFIG.TURMAS[turma];
  if (!id) throw new Error('Turma não configurada: ' + turma);
  const ss = SpreadsheetApp.openById(id);
  let sh = ss.getSheetByName('RESPOSTAS');
  if (!sh) {
    sh = ss.insertSheet('RESPOSTAS');
    sh.getRange(1, 1, 1, RESP_CAB_.length).setValues([RESP_CAB_]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(3, 220); sh.setColumnWidth(4, 300);
    sh.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
    sh.getRange('E:E').setNumberFormat('@');
  }
  if (sh.getRange(1, 9).getValue() !== 'GRUPO') sh.getRange(1, 9).setValue('GRUPO').setFontWeight('bold');   // abas criadas pela v15
  return sh;
}
function respLer_(turma) {
  const sh = abaResp_(turma), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, RESP_CAB_.length).getValues().filter(v => v[1] && v[3]).map(v => ({
    quando: v[0] instanceof Date ? v[0].toISOString() : String(v[0]), gid: String(v[1]), gnome: String(v[2]),
    aluno: String(v[3]).trim(), resp: String(v[4]), acertos: Number(v[5]) || 0, nq: Number(v[6]) || 0, nota: Number(v[7]) || 0, grupo: String(v[8] || '') }));
}
/* q: turma, g {id,nome}, resp ("ABD-*..."), acertos, nq, nota, alvo {kind,col,row?}, entregue {col,row?}?,
   e um aluno (nome + alvo.row) ou um grupo: alunos [{nome,row}] e grupo ("Grupo 2"). O mesmo cartão vale para todos. */
function respSalvar_(q) {
  const g = q.g || {}, resp = String(q.resp || ''), grupo = String(q.grupo || '').slice(0, 30);
  const alunos = Array.isArray(q.alunos) && q.alunos.length ? q.alunos : [{ nome: q.nome, row: q.alvo && q.alvo.row }];
  if (!g.id || !/^[A-E\-\*]{1,30}$/.test(resp) || alunos.some(a => !String(a.nome || '').trim() || !(Number(a.row) > 0))) throw new Error('Leitura inválida.');
  const nota = Number(q.nota);
  if (!(nota >= 0 && nota <= 10)) throw new Error('Nota inválida.');
  const linhas = [];
  alunos.forEach(a => {
    const nome = String(a.nome).trim();
    let linha = null;
    if (q.entregue && q.entregue.col) linha = saveCell_(q.turma, q.alvo.kind, a.row, q.entregue.col, true, nome);
    if (q.alvo && q.alvo.col) linha = saveCell_(q.turma, q.alvo.kind, a.row, q.alvo.col, nota, nome);
    linhas.push(linha);
  });
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = abaResp_(q.turma), n = sh.getLastRow();
    const dados = n < 2 ? [] : sh.getRange(2, 2, n - 1, 3).getValues();
    alunos.forEach(a => {
      const nome = String(a.nome).trim();
      const i = dados.findIndex(v => String(v[0]) === String(g.id) && String(v[2]).trim() === nome);
      const lin = [new Date(), String(g.id), String(g.nome || ''), nome, resp, Number(q.acertos) || 0, Number(q.nq) || resp.length, nota, grupo];
      if (i >= 0) sh.getRange(i + 2, 1, 1, lin.length).setValues([lin]);
      else { sh.appendRow(lin); dados.push([String(g.id), '', nome]); }
    });
  } finally { lock.releaseLock(); }
  return { linha: linhas[linhas.length - 1], linhas: linhas };
}

/* ---------- v14: Desempenho pela rubrica ----------
   Aba "DESEMPENHO nP" (uma linha por aluno): os níveis de cada critério ficam guardados
   e o total vai para a coluna DESEMPENHO da aba NOTAS do período.
   Assiduidade, Participação e Responsabilidade: 2,5 · 1,5 · 0,5.
   Convivência: 2,5 · 1,5 · 0,5 · 0 (0 só com 2 ou mais retiradas de sala; 1 retirada limita a 1,5).
   Ajuste: −0,5 · 0 · +0,5. */
const DES_CAB_ = ['ALUNO', 'ASSIDUIDADE', 'PARTICIPAÇÃO', 'RESPONSABILIDADE', 'CONVIVÊNCIA', 'AJUSTE', 'TOTAL', 'RETIRADAS', 'FREQUÊNCIA', 'ATUALIZADO'];
function abaDesemp_(turma) {
  const id = CONFIG.TURMAS[turma];
  if (!id) throw new Error('Turma não configurada: ' + turma);
  const ss = SpreadsheetApp.openById(id), nome = 'DESEMPENHO ' + CONFIG.PERIODO + 'P';
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, DES_CAB_.length).setValues([DES_CAB_]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(1, 300);
    sh.getRange('J:J').setNumberFormat('dd/MM/yyyy HH:mm');
  }
  return sh;
}
function desempLer_(turma) {
  const sh = abaDesemp_(turma), n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  sh.getRange(2, 1, n - 1, DES_CAB_.length).getValues().forEach(v => {
    const nome = String(v[0]).trim(); if (!nome) return;
    out[nome] = { a: v[1], p: v[2], r: v[3], c: v[4], aj: Number(v[5]) || 0, t: v[6], ret: Number(v[7]) || 0, freq: v[8],
      quando: v[9] instanceof Date ? v[9].toISOString() : String(v[9] || '') };
  });
  return out;
}
function desempSalvar_(turma, nome, row, col, n) {
  nome = String(nome || '').trim(); n = n || {};
  const N3 = [2.5, 1.5, 0.5], NC = [2.5, 1.5, 0.5, 0], NA = [-0.5, 0, 0.5];
  const ok = (v, L) => L.indexOf(Number(v)) >= 0;
  if (!nome || !ok(n.a, N3) || !ok(n.p, N3) || !ok(n.r, N3) || !ok(n.c, NC) || !ok(n.aj || 0, NA)) throw new Error('Rubrica incompleta ou inválida.');
  const ret = Math.max(0, Number(n.ret) || 0);
  if (ret >= 2 && Number(n.c) !== 0) throw new Error('Com 2 ou mais retiradas de sala, a Convivência é 0.');
  if (ret === 1 && Number(n.c) > 1.5) throw new Error('Com 1 retirada de sala, a Convivência vai no máximo a 1,5.');
  if (Number(n.c) === 0 && ret < 2) throw new Error('Convivência 0 só com 2 ou mais retiradas de sala.');
  const total = Math.max(0, Math.min(10, Math.round((Number(n.a) + Number(n.p) + Number(n.r) + Number(n.c) + Number(n.aj || 0)) * 10) / 10));
  const linha = [nome, Number(n.a), Number(n.p), Number(n.r), Number(n.c), Number(n.aj || 0), total, ret, n.freq == null ? '' : String(n.freq), new Date()];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = abaDesemp_(turma), k = sh.getLastRow();
    const nomes = k < 2 ? [] : sh.getRange(2, 1, k - 1, 1).getValues().map(v => String(v[0]).trim());
    const i = nomes.indexOf(nome);
    if (i >= 0) sh.getRange(i + 2, 1, 1, linha.length).setValues([linha]);
    else sh.appendRow(linha);
  } finally { lock.releaseLock(); }
  return { linha: saveCell_(turma, 'notas', row, col, total, nome), lista: desempLer_(turma), total: total };
}

/* =====================================================================
   v14: VIRADA DE ANO E NOVO PERÍODO (rodar no editor do Apps Script)

   1) prepararAno()   → cria "Controle [turma] | Geografia | <ano seguinte>" para cada
      turma, a partir da planilha atual: mesmas abas, colunas e fórmulas, sem alunos e
      sem notas. As abas do 4º período viram as do 1º; capítulos renumerados a partir de 1.
      As planilhas atuais NÃO são alteradas. O registro (Executar → Ver registro) mostra
      os links das planilhas novas.
   2) Cole a lista de alunos de cada turma na coluna B (NOME) da aba NOTAS 1P da
      planilha nova (a coluna A já está numerada). Cadernos e Resultados puxam os nomes
      sozinhos. Ajuste no CONFIG as datas (INICIO, FIM), o HORARIO, os FERIADOS e as
      PASTAS_FORM do novo ano.
   3) ativarNovoAno() → o GeoNotas passa a usar as planilhas novas (1º período).
   4) No fim de cada período: novoPeriodo() → cria NOTAS/CADERNOS do período seguinte
      (mesmos alunos, notas em branco) e liga o período na aba de resultados.
   ===================================================================== */
const LINHAS_ALUNOS_ = 60; // linhas preparadas para alunos em cada aba

function prepararAno() {
  const novo = Number(CONFIG.ANO) + 1, criadas = {}, log = [];
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    const orig = DriveApp.getFileById(CONFIG.TURMAS[turma]);
    const nome = orig.getName().indexOf(String(CONFIG.ANO)) >= 0 ? orig.getName().replace(String(CONFIG.ANO), String(novo)) : 'Controle ' + turma + ' | Geografia | ' + novo;
    const pastas = orig.getParents();
    const copia = pastas.hasNext() ? orig.makeCopy(nome, pastas.next()) : orig.makeCopy(nome);
    const ss = SpreadsheetApp.openById(copia.getId());
    montarAno_(ss, turma);
    criadas[turma] = copia.getId();
    log.push(turma + ': ' + ss.getUrl());
  });
  PropertiesService.getScriptProperties().setProperty('prox_ano', JSON.stringify({ ANO: novo, TURMAS: criadas }));
  Logger.log('Planilhas de ' + novo + ' criadas (as de ' + CONFIG.ANO + ' não foram alteradas):\n' + log.join('\n') +
    '\n\nAgora cole a lista de alunos na coluna B da aba NOTAS 1P de cada uma e depois rode ativarNovoAno().');
}

function ativarNovoAno() {
  const P = PropertiesService.getScriptProperties(), s = P.getProperty('prox_ano');
  if (!s) throw new Error('Rode prepararAno() antes.');
  const c = JSON.parse(s);
  P.setProperty('cfg_ano', JSON.stringify({ ANO: c.ANO, PERIODO: 1, TURMAS: c.TURMAS }));
  P.deleteProperty('prox_ano');
  Logger.log('GeoNotas agora usa as planilhas de ' + c.ANO + ', 1º período. Lembre de ajustar INICIO, FIM, HORARIO, FERIADOS e PASTAS_FORM no CONFIG.');
}

/** Volta o GeoNotas para o CONFIG escrito no código (desfaz ativarNovoAno/novoPeriodo). */
function voltarAoConfigDoCodigo() { PropertiesService.getScriptProperties().deleteProperty('cfg_ano'); Logger.log('Usando o CONFIG do código.'); }

function novoPeriodo() {
  const p = Number(CONFIG.PERIODO);
  if (p >= 4) throw new Error('O 4º período é o último. Para o ano seguinte use prepararAno().');
  Object.keys(CONFIG.TURMAS).forEach(turma => {
    const ss = SpreadsheetApp.openById(CONFIG.TURMAS[turma]);
    const nA = ss.getSheetByName('NOTAS ' + p + 'P'), cA = ss.getSheetByName('CADERNOS ' + p + 'P');
    if (!nA) throw new Error('Turma ' + turma + ': não achei a aba NOTAS ' + p + 'P.');
    if (ss.getSheetByName('NOTAS ' + (p + 1) + 'P')) throw new Error('Turma ' + turma + ': a aba NOTAS ' + (p + 1) + 'P já existe.');
    const nomesNotas = nA.getRange(1, 1, nA.getLastRow(), 2).getDisplayValues();
    const nB = nA.copyTo(ss).setName('NOTAS ' + (p + 1) + 'P');
    let cB = null;
    if (cA) cB = cA.copyTo(ss).setName('CADERNOS ' + (p + 1) + 'P');
    const capIni = ultimoCap_(nA) + 1;
    limparNotas_(nB, cB, capIni, nomesNotas);
    if (cB) limparCadernos_(cB, nB, capIni);
    ligarResultado_(ss, nB, p + 1);
  });
  const P = PropertiesService.getScriptProperties(), c = JSON.parse(P.getProperty('cfg_ano') || '{}');
  P.setProperty('cfg_ano', JSON.stringify({ ANO: c.ANO || CONFIG.ANO, PERIODO: p + 1, TURMAS: c.TURMAS || CONFIG.TURMAS }));
  Logger.log('Criado o ' + (p + 1) + 'º período em todas as turmas. Ajuste INICIO, FIM e PASTAS_FORM no CONFIG.');
}

/* --- peças da virada --- */
function primeiraLinha_(sh) {
  const rg = sh.getRange(1, 1, Math.min(sh.getLastRow(), 15), 2), v = rg.getValues(), f = rg.getFormulas();
  for (let r = 0; r < v.length; r++) {
    if (v[r][0] !== '' && !isNaN(Number(v[r][0])) && Number(v[r][0]) >= 1) return r + 1;
    if (/^=IF\(/i.test(f[r][0])) return r + 1;   // numeração por fórmula (lista ainda vazia)
  }
  throw new Error('Aba ' + sh.getName() + ': não achei a primeira linha de alunos.');
}
function linhaModelo_(sh, ini) {
  // linha de aluno com mais fórmulas (alunos de avaliação diferenciada ficam sem fórmula)
  const n = Math.min(LINHAS_ALUNOS_, sh.getLastRow() - ini + 1), lc = sh.getLastColumn();
  const f = sh.getRange(ini, 1, n, lc).getFormulasR1C1();
  let melhor = 0, mx = -1;
  f.forEach((row, i) => { const k = row.filter(x => x).length; if (k > mx) { mx = k; melhor = i; } });
  return f[melhor];
}
function ultimoCap_(sh) {
  const ini = primeiraLinha_(sh), h = sh.getRange(1, 1, ini - 1, sh.getLastColumn()).getDisplayValues();
  let mx = 0; h.forEach(r => r.forEach(t => { const m = String(t).match(/\bC(?:AP\.?)?\s*(\d+)/i); if (m) mx = Math.max(mx, Number(m[1])); }));
  return mx;
}
function colPorCabecalho_(sh, re) {
  const ini = primeiraLinha_(sh), h = sh.getRange(1, 1, ini - 1, sh.getLastColumn()).getDisplayValues();
  let col = 0; h.forEach(r => r.forEach((t, c) => { if (re.test(String(t).trim())) col = c + 1; }));
  return col;
}
/* refaz as linhas de alunos: fórmulas da linha-modelo, demais células em branco */
function refazerLinhas_(sh, ini, nomes) {
  const lc = sh.getLastColumn(), mod = linhaModelo_(sh, ini), n = LINHAS_ALUNOS_;
  if (sh.getMaxRows() < ini + n) sh.insertRowsAfter(sh.getMaxRows(), ini + n - sh.getMaxRows());
  const corpo = sh.getRange(ini, 3, n, lc - 2);
  corpo.clearContent();
  for (let c = 3; c <= lc; c++) {
    const f = mod[c - 1];
    if (f) sh.getRange(ini, c, n, 1).setFormulasR1C1(Array.from({ length: n }, () => [f]));
  }
  sh.getRange(ini, 1, n, 1).setValues(Array.from({ length: n }, (_, i) => [i + 1]));
  sh.getRange(ini, 2, n, 1).setValues(Array.from({ length: n }, (_, i) => [nomes ? (nomes[i] || '') : '']));
}
function renumerarCaps_(sh, ini, capIni) {
  const lc = sh.getLastColumn(), rg = sh.getRange(1, 1, ini - 1, lc), v = rg.getValues();
  const ordem = []; v.forEach(r => r.forEach(t => { const m = String(t).match(/\bC(?:AP\.?)?\s*(\d+)/i); if (m && ordem.indexOf(Number(m[1])) < 0) ordem.push(Number(m[1])); }));
  ordem.sort((a, b) => a - b);
  const mapa = {}; ordem.forEach((c, i) => mapa[c] = capIni + i);
  const ult = v.length - 1; // linha de rótulos logo acima dos alunos
  const novo = v.map((r, i) => r.map((t, c) => {
    if (t instanceof Date) return '';                    // datas dos vistos ficam para preencher
    if (typeof t !== 'string') return t;
    let x = t.replace(/\b(C(?:AP\.?)?\s*)(\d+)/gi, (m0, a, n) => mapa[n] != null ? a + mapa[n] : m0);
    // "NOTA 13" só é nota de capítulo quando vem logo depois de "ATIV. C13" (não mexe em NOTA 1, 2, 3 dos blocos)
    if (i === ult && c > 0 && /\bC(?:AP\.?)?\s*\d+/i.test(String(r[c - 1])))
      x = x.replace(/^(NOTA\s+)(\d+)$/i, (m0, a, n) => mapa[n] != null ? a + mapa[n] : m0);
    return x;
  }));
  // só reescreve células sem fórmula (cabeçalhos mesclados mantêm o valor na 1ª célula)
  const f = rg.getFormulas();
  novo.forEach((r, i) => r.forEach((t, c) => { if (!f[i][c] && t !== v[i][c]) sh.getRange(i + 1, c + 1).setValue(t); }));
}
function limparNotas_(nB, cB, capIni, nomesAnt) {
  const ini = primeiraLinha_(nB);
  let nomes = null;
  if (nomesAnt) { // novo período: mesmos alunos, na mesma ordem
    const i0 = nomesAnt.findIndex(r => r[0] !== '' && !isNaN(Number(r[0])) && Number(r[0]) >= 1 && String(r[1]).trim());
    nomes = []; for (let i = i0; i < nomesAnt.length && String(nomesAnt[i][1]).trim(); i++) nomes.push(String(nomesAnt[i][1]).trim());
  }
  refazerLinhas_(nB, ini, nomes);
  renumerarCaps_(nB, ini, capIni);
  // Caderno: buscar pelo NOME na aba de cadernos (não pela linha) para nunca desalinhar
  if (cB) {
    const colCad = colPorCabecalho_(nB, /^CADERNO$/i), colNotaCad = colPorCabecalho_(cB, /^NOTA/i);
    if (colCad && colNotaCad) {
      const L = cB.getRange(1, colNotaCad).getA1Notation().replace(/\d+/g, ''), nm = cB.getName();
      nB.getRange(ini, colCad, LINHAS_ALUNOS_, 1).setFormulas(Array.from({ length: LINHAS_ALUNOS_ }, (_, i) =>
        ['=IFERROR(VLOOKUP(B' + (ini + i) + ",'" + nm + "'!B:" + L + ',' + (colNotaCad - 1) + ',0),"")']));
    }
  }
}
function limparCadernos_(cB, nB, capIni) {
  const ini = primeiraLinha_(cB), iniN = primeiraLinha_(nB);
  refazerLinhas_(cB, ini, null);
  renumerarCaps_(cB, ini, capIni);
  // nomes e números vêm da aba de notas do mesmo período
  cB.getRange(ini, 1, LINHAS_ALUNOS_, 2).setFormulas(Array.from({ length: LINHAS_ALUNOS_ }, (_, i) =>
    ["=IF('" + nB.getName() + "'!B" + (iniN + i) + '="","",' + (i + 1) + ')', "=IF('" + nB.getName() + "'!B" + (iniN + i) + '="","",\'' + nB.getName() + "'!B" + (iniN + i) + ')']));
}
function ligarResultado_(ss, nB, per) {
  const rs = ss.getSheets().filter(s => /^RESULT/i.test(s.getName()))[0];
  if (!rs) return;
  const colFin = colPorCabecalho_(nB, /^FINAL\b/i);
  if (!colFin) throw new Error(ss.getName() + ': não achei a coluna FINAL na aba ' + nB.getName());
  const L = nB.getRange(1, colFin).getA1Notation().replace(/\d+/g, ''), ini = primeiraLinha_(rs);
  const cab = rs.getRange(ini - 1, 1, 1, rs.getLastColumn()).getDisplayValues()[0];
  const colP = cab.findIndex(t => new RegExp('^\\s*' + per + '\\s*º?\\s*PER', 'i').test(t)) + 1;
  if (!colP) throw new Error(ss.getName() + ': não achei a coluna ' + per + ' PERÍODO no resultado.');
  rs.getRange(ini, colP, LINHAS_ALUNOS_, 1).setFormulas(Array.from({ length: LINHAS_ALUNOS_ }, (_, i) =>
    ['=IFERROR(VLOOKUP(B' + (ini + i) + ",'" + nB.getName() + "'!B:" + L + ',' + (colFin - 1) + ',0),"")']));
}
function montarAno_(ss, turma) {
  const sheets = ss.getSheets(), nome = s => s.getName();
  const n4 = sheets.filter(s => /^NOTAS \dP$/i.test(nome(s))).sort((a, b) => nome(b).localeCompare(nome(a)))[0];
  const c4 = sheets.filter(s => /^CADERNOS \dP$/i.test(nome(s))).sort((a, b) => nome(b).localeCompare(nome(a)))[0];
  const rs = sheets.filter(s => /^RESULT/i.test(nome(s)))[0];
  if (!n4 || !rs) throw new Error(ss.getName() + ': faltam as abas de notas ou de resultado.');
  // fica só o que serve de modelo; chamada, observações e desempenho são recriados pelo robô
  sheets.forEach(s => { if (s !== n4 && s !== c4 && s !== rs) ss.deleteSheet(s); });
  n4.setName('NOTAS 1P'); if (c4) c4.setName('CADERNOS 1P');
  limparNotas_(n4, c4, 1, null);
  if (c4) limparCadernos_(c4, n4, 1);
  // resultado: nomes da aba NOTAS 1P; períodos 2 a 4 ligados por novoPeriodo()
  const ini = primeiraLinha_(rs), iniN = primeiraLinha_(n4), lc = rs.getLastColumn();
  const cab = rs.getRange(ini - 1, 1, 1, lc).getDisplayValues()[0];
  const col = re => cab.findIndex(t => re.test(String(t).trim())) + 1;
  const cP = [1, 2, 3, 4].map(p => col(new RegExp('^' + p + '\\s*º?\\s*PER', 'i'))), cS = col(/^SOMA/i), c28 = col(/PARA\s*28/i), cM = col(/M[ÉE]DIA FINAL/i);
  if (rs.getMaxRows() < ini + LINHAS_ALUNOS_) rs.insertRowsAfter(rs.getMaxRows(), ini + LINHAS_ALUNOS_ - rs.getMaxRows());
  rs.getRange(ini, 1, LINHAS_ALUNOS_, lc).clearContent();
  const N = "'" + n4.getName() + "'!";
  rs.getRange(ini, 1, LINHAS_ALUNOS_, 2).setFormulas(Array.from({ length: LINHAS_ALUNOS_ }, (_, i) =>
    ['=IF(' + N + 'B' + (iniN + i) + '="","",' + (i + 1) + ')', '=IF(' + N + 'B' + (iniN + i) + '="","",' + N + 'B' + (iniN + i) + ')']));
  const A = c => rs.getRange(1, c).getA1Notation().replace(/\d+/g, '');
  const faixa = r => A(cP[0]) + r + ':' + A(cP[3]) + r;
  const f = (c, fn) => { if (c) rs.getRange(ini, c, LINHAS_ALUNOS_, 1).setFormulas(Array.from({ length: LINHAS_ALUNOS_ }, (_, i) => [fn(ini + i)])); };
  f(cS, r => '=IF(B' + r + '="","",SUM(' + faixa(r) + '))');
  f(c28, r => '=IF(B' + r + '="","",28-' + A(cS) + r + ')');
  f(cM, r => '=IF(B' + r + '="","",IFERROR(AVERAGE(' + faixa(r) + '),""))');
  ligarResultado_(ss, n4, 1);
  if (rs.getName() !== 'RESULT. FINAIS ' + turma) rs.setName('RESULT. FINAIS ' + turma);
}

/* ---------- leitura genérica, guiada pelos cabeçalhos ---------- */

function sheetFor_(turma, kind) {
  const id = CONFIG.TURMAS[turma];
  if (!id) throw new Error('Turma não configurada: ' + turma);
  const ss = SpreadsheetApp.openById(id);
  let sh = null;
  if (kind === 'notas') sh = ss.getSheetByName('NOTAS ' + CONFIG.PERIODO + 'P');
  else if (kind === 'cadernos') sh = ss.getSheetByName('CADERNOS ' + CONFIG.PERIODO + 'P');
  else if (kind === 'final') sh = ss.getSheets().filter(s => /^RESULT/i.test(s.getName()))[0] || null;
  if (!sh) throw new Error('Aba não encontrada (' + kind + ') na planilha da turma ' + turma + '.');
  return sh;
}

function firstStudentRow_(vals) {
  for (let r = 0; r < vals.length; r++) {
    const n = vals[r][0], nome = String(vals[r][1]).trim();
    if (nome && n !== '' && !isNaN(Number(n)) && Number(n) >= 1) return r;
  }
  return -1;
}

function readSheet_(sh, kind) {
  const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  const rng = sh.getRange(1, 1, lastRow, lastCol);
  const vals = rng.getValues();
  const disp = rng.getDisplayValues();
  const form = rng.getFormulas();
  const dvs = rng.getDataValidations();

  const first = firstStudentRow_(vals);
  if (first < 0) throw new Error('Não encontrei a lista de alunos na aba ' + sh.getName());

  // cabeçalhos: todas as linhas acima do 1º aluno, com células mescladas preenchidas
  const hdr = disp.slice(0, first).map(r => r.slice());
  if (first > 0) {
    sh.getRange(1, 1, first, lastCol).getMergedRanges().forEach(m => {
      const r0 = m.getRow() - 1, c0 = m.getColumn() - 1;
      const v = hdr[r0][c0];
      for (let r = r0; r < r0 + m.getNumRows() && r < first; r++)
        for (let c = c0; c < c0 + m.getNumColumns(); c++) hdr[r][c] = v;
    });
  }

  // alunos: do 1º até o primeiro nome vazio
  const rowsIdx = [];
  for (let r = first; r < vals.length; r++) {
    if (!String(vals[r][1]).trim()) break;
    rowsIdx.push(r);
  }

  const CHECK = SpreadsheetApp.DataValidationCriteria.CHECKBOX;
  const columns = [];
  for (let c = 2; c < lastCol; c++) {
    const parts = [];
    for (let r = 0; r < first; r++) {
      const t = String(hdr[r][c] || '').trim();
      if (t && parts[parts.length - 1] !== t) parts.push(t);
    }
    let nForm = 0, nCheck = 0, nFilled = 0;
    rowsIdx.forEach(r => {
      if (form[r][c]) nForm++;
      const dv = dvs[r][c];
      if ((dv && dv.getCriteriaType() === CHECK) || typeof vals[r][c] === 'boolean') nCheck++;
      if (disp[r][c] !== '') nFilled++;
    });
    if (!parts.length && !nFilled) continue; // coluna solta, vazia
    const leaf = parts.length ? parts[parts.length - 1] : 'Nota (calc.)';
    columns.push({
      c: c + 1,
      parts: parts,
      group: parts.length > 1 ? parts.slice(0, -1).join(' › ') : '',
      leaf: leaf,
      label: parts.length ? parts.join(' › ') : leaf,
      calc: nForm > 0 && nForm >= rowsIdx.length / 2,
      check: nCheck > 0 && nCheck >= rowsIdx.length / 2
    });
  }

  // rótulos repetidos (ex.: várias colunas "NOTA" após cada atividade) ganham o nome da coluna anterior
  const count = {};
  columns.forEach(c => count[c.label] = (count[c.label] || 0) + 1);
  const base = columns.map(c => ({ leaf: c.leaf, group: c.group, top: c.parts[0] || c.leaf }));
  columns.forEach((c, i) => {
    if (count[c.label] > 1 && i > 0) {
      const prev = base[i - 1];
      // mesmo grupo: "NOTA · ATIV. C12"; grupo diferente: "MÉDIA (NOTA 2)"
      c.leaf = prev.group === base[i].group && prev.group
        ? c.leaf + ' · ' + prev.leaf
        : c.leaf + ' (' + prev.top + ')';
      c.label = (c.group ? c.group + ' › ' : '') + c.leaf;
    }
  });

  const rows = rowsIdx.map(r => rowObj_(r + 1, vals[r], disp[r], form[r], columns));
  return {
    kind: kind,
    sheet: sh.getName(),
    columns: columns,
    rows: rows,
    fetchedAt: new Date().toISOString()
  };
}

function rowObj_(rowNum, v, d, f, columns) {
  const cells = {};
  columns.forEach(col => {
    const i = col.c - 1;
    cells[col.c] = { v: typeof v[i] === 'boolean' ? v[i] : d[i], ed: !f[i] };
  });
  return { r: rowNum, n: d[0], nome: String(d[1]).trim(), cells: cells };
}

function readRow_(sh, rowNum) {
  const lastCol = sh.getLastColumn();
  const rng = sh.getRange(rowNum, 1, 1, lastCol);
  const v = rng.getValues()[0], d = rng.getDisplayValues()[0], f = rng.getFormulas()[0];
  const cells = {};
  for (let i = 2; i < lastCol; i++) cells[i + 1] = { v: typeof v[i] === 'boolean' ? v[i] : d[i], ed: !f[i] };
  return { r: rowNum, n: d[0], nome: String(d[1]).trim(), cells: cells };
}
