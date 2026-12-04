/**
 * GeoNotas — controle de notas do Prof. Haroldo Matos
 * Robô (Google Apps Script). A tela fica no GitHub Pages (pasta geonotas/ do
 * repositório geoestudos) e conversa com este robô. Ele lê e grava nas planilhas
 * "Controle [turma] | Geografia | 2026". As fórmulas continuam na planilha:
 * o app só grava em células de lançamento (sem fórmula) e lê os resultados.
 */

const VERSAO_ROBO = 'v13'; // numeração própria do robô do GeoNotas (veja geonotas/NOVIDADES.md)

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
        return json_({ ok: true, dados: readSheet_(sheetFor_(q.turma, q.kind), q.kind) });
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
        return json_({ ok: true, chamada: chamadaLer_(q.turma) });
      case 'chamadaSalvar':
        sessaoValida_(q.token);
        return json_({ ok: true, chamada: chamadaSalvar_(q.turma, q.data, q.itens, q.na, q.aulas) });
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
  (itens || []).forEach(x => { if (x && x.aluno && OK[x.reg]) novas.push([data, String(x.aluno).trim(), x.reg, Number(aulas) || 0, '']); });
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
