// Avisos, tema claro/escuro, busca, animações e barra inferior no celular
function toast(msg, tipo='erro', rotulo, acao) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id='toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className='toast '+tipo;
  t.appendChild(document.createElement('span')).textContent = msg;
  if (rotulo) { const b=t.appendChild(document.createElement('button')); b.textContent=rotulo; b.onclick=()=>{t.remove();acao();}; }
  box.appendChild(t); setTimeout(()=>t.remove(), rotulo?30000:4000);
}
window.alert = m => toast(m);

function alternarTema() {
  const claro = document.body.classList.toggle('claro');
  localStorage.setItem('ff_tema', claro?'claro':'escuro');
}

function iniciarInterface() {
  iniciarExtras();
  iniciarControle();
  iniciarColunaDia();
  if (localStorage.getItem('ff_tema')==='claro') document.body.classList.add('claro');

  // Busca nas tabelas de compras e despesas
  ['tabelaCompras','tabelaDespesas'].forEach(id => {
    const corpo = document.getElementById(id), wrap = corpo.closest('.table-wrap');
    const busca = document.createElement('input');
    busca.className='form-input busca'; busca.placeholder='🔎 Buscar…';
    wrap.before(busca);
    const filtrar = () => corpo.querySelectorAll('tr').forEach(tr => tr.hidden = !tr.textContent.toLowerCase().includes(busca.value.toLowerCase()));
    busca.oninput = filtrar;
    new MutationObserver(filtrar).observe(corpo, {childList:true});
  });

  // Valores do topo "contam" até o novo número
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ['summaryRenda','summaryGastos','summarySaldo','summaryCartoes'].forEach(id => {
      const el = document.getElementById(id); let atual = 0, rodando = false;
      const obs = new MutationObserver(() => {
        if (rodando) return;
        const alvo = Number(el.textContent.replace(/[^\d,-]/g,'').replace(',','.'))||0;
        if (alvo===atual) return;
        const de = atual, t0 = performance.now(); atual = alvo; rodando = true;
        const passo = t => {
          const p = Math.min(1,(t-t0)/500);
          el.textContent = formatBRL(de+(atual-de)*(1-Math.pow(1-p,3)));
          if (p<1) requestAnimationFrame(passo); else setTimeout(()=>rodando=false);
        };
        requestAnimationFrame(passo);
      });
      obs.observe(el,{childList:true});
    });
  }
}

// ---------- Celular, acessibilidade e controle do mês ----------
const CSS_EXTRA = `
:root{--text-muted:#8b95b1}
body.claro{--text-muted:#5c647a}
:focus-visible{outline:3px solid var(--accent-blue);outline-offset:2px}
.mes-topo{display:none;align-items:center;gap:6px}
.cat-linha{display:grid;grid-template-columns:minmax(90px,150px) 1fr auto;gap:12px;align-items:center;padding:8px 0;font-size:13px}
.cat-linha .progress-bar{margin:0}
.cat-linha small{display:block;text-align:right;color:var(--text-muted)}
@media (pointer:coarse){
  .btn,.form-input,.form-select,.toggle-btn,.auth-tab{min-height:44px}
  .edit-btn,.del-btn,.check-btn,.month-nav-btn,.modal-close,.hamburger{width:44px;height:44px}
  .card-filter-btn{min-height:40px}
}
@media (max-width:1024px){ .mes-topo{display:flex} .topbar{flex-wrap:wrap;gap:8px;padding:12px 16px} .topbar-actions{flex-wrap:wrap} .main,.content,.card{min-width:0} #userChip{display:none} }
@media (max-width:640px){
  .form-input,.form-select{font-size:16px}
  .main,.content,.card{min-width:0}
  .card{padding:16px}
  .month-summary-bar{display:grid;grid-template-columns:1fr 1fr;padding:14px;gap:12px}
  .month-summary-value{font-size:17px}
  .topbar>div:first-child{width:100%}
  .mes-topo{margin-left:auto}
  .topbar-actions{width:100%}
  .topbar-actions .btn{flex:1}
  .topbar-actions [onclick^="abrirImportacao"],.topbar-actions [onclick="openModalDespesa()"]{display:none}
  .modal-overlay{padding:0;align-items:flex-end}
  .modal,.modal.modal-larga{max-width:100%;max-height:92dvh;border-radius:16px 16px 0 0;padding:18px}
  .filter-row>*{flex:1 1 140px;width:auto!important}
  table.empilha,table.empilha tbody,table.empilha tr,table.empilha td{display:block;width:100%}
  table.empilha thead{display:none}
  table.empilha tr{border:1px solid var(--border);border-radius:12px;padding:8px 12px;margin-bottom:10px}
  table.empilha tr[hidden]{display:none}
  table.empilha td{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 0!important;border:0!important;text-align:right!important;background:none!important}
  table.empilha td::before{content:attr(data-rotulo);color:var(--text-muted);font-size:11px;text-transform:uppercase;text-align:left}
  .fat-tabela{max-height:none}
  .fat-tabela .form-input,.fat-tabela .form-select,.fat-tabela .f-desc,.fat-tabela .f-valor{min-width:0;flex:1;max-width:70%}
  .fat-tabela .f-parc .form-input{flex:none;width:64px}
  .cat-linha{grid-template-columns:1fr auto}
  .cat-linha .progress-bar{grid-column:1/-1;order:3}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;

// Cada célula ganha o nome da coluna, para a tabela virar cartões no celular
function prepararTabelas() {
  document.querySelectorAll('table').forEach(t => {
    const nomes = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    if (!nomes.length) return;
    t.classList.add('empilha');
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td,i) => {
      td.dataset.rotulo = td.colSpan > 1 ? '' : (nomes[i] || '');
    }));
  });
}

// Liga rótulos aos campos e nomeia botões que só têm ícone
function nomearControles() {
  document.querySelectorAll('.form-group').forEach(g => {
    const l = g.querySelector('.form-label'), c = g.querySelector('input:not([type=hidden]),select');
    if (l && c?.id) l.htmlFor = c.id;
  });
  const nomes = {'✏️':'Editar','🗑️':'Excluir','✕':'Fechar','◀':'Mês anterior','▶':'Próximo mês','○':'Marcar como pago','✅':'Desmarcar pago','☰':'Abrir menu','🌓':'Alternar tema'};
  document.querySelectorAll('button').forEach(b => { const n = nomes[b.textContent.trim()]; if (n) b.ariaLabel = n; });
  const outros = {filterAno:'Filtrar por ano',filterCategoria:'Filtrar por categoria',filterTipo:'Filtrar por tipo',filterPessoa:'Filtrar por pessoa',relAno:'Ano do relatório',cartaoAnoFilter:'Ano das faturas',fatTodos:'Marcar todos'};
  document.querySelectorAll('input,select').forEach(c => {
    if (c.type==='hidden' || c.labels.length) return;
    c.ariaLabel = outros[c.id] || c.closest('td')?.dataset.rotulo || c.placeholder || c.dataset.k || 'Campo';
  });
  document.querySelectorAll('.nav-item').forEach(n => { n.tabIndex = 0; n.role = 'button'; });
}

// Lançamentos do mês (despesas + cartões)
function lancamentosDoMes(mes) {
  return [
    ...getDespesasMes(mes).map(d => ({ origem:d.pessoa||'Despesa', desc:d.desc, categoria:d.categoria||'Outros', parcela:'', valor:d.valor })),
    ...getComprasParaMes(mes).map(c => ({ origem:state.cartoes.find(x=>x.id===c.cartaoId)?.nome||'Cartão', desc:c.desc, categoria:c.categoria||'Outros',
      parcela: c.parcelas>1 && c.parcelas<999 ? getParcAtual(c,mes)+'/'+c.parcelas : '', valor:c.valorParcela }))
  ];
}

function renderCategoriasMes() {
  const [y,m] = state.currentMonth.split('-').map(Number);
  const ant = new Date(y, m-2, 1), mesAnt = ant.getFullYear()+'-'+String(ant.getMonth()+1).padStart(2,'0');
  const somar = mes => lancamentosDoMes(mes).reduce((o,l) => (o[l.categoria]=(o[l.categoria]||0)+l.valor, o), {});
  const atual = somar(state.currentMonth), antes = somar(mesAnt);
  const lista = Object.entries(atual).sort((a,b)=>b[1]-a[1]), maior = lista[0]?.[1] || 1;
  set('categoriasMes', lista.length ? lista.map(([nome,v]) => {
    const d = v - (antes[nome]||0);
    return `<div class="cat-linha"><span>${nome}</span><div class="progress-bar"><div class="progress-fill" style="width:${Math.max(0,v/maior*100)}%;background:var(--accent-blue)"></div></div>
      <span><strong>${formatBRL(v)}</strong><small>${Math.abs(d)<0.005 ? 'igual ao mês anterior' : (d>0?'▲ ':'▼ ')+formatBRL(Math.abs(d))+' vs. mês anterior'}</small></span></div>`;
  }).join('') : '<div class="empty-state">Sem gastos neste mês</div>');
}

function exportarMes() {
  const campo = v => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g,'""') + '"'; };
  const linhas = [['Origem','Descrição','Categoria','Parcela','Valor'].join(';'),
    ...lancamentosDoMes(state.currentMonth).map(l => [campo(l.origem),campo(l.desc),campo(l.categoria),campo(l.parcela),l.valor.toFixed(2).replace('.',',')].join(';'))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff'+linhas.join('\r\n')], {type:'text/csv;charset=utf-8'}));
  a.download = 'gastos-'+state.currentMonth+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
}

function iniciarExtras() {
  document.head.appendChild(document.createElement('style')).textContent = CSS_EXTRA;

  document.querySelector('.topbar>div').insertAdjacentHTML('beforeend',
    '<div class="mes-topo"><button class="month-nav-btn" onclick="navMonth(-1)">◀</button><strong id="mesTopo"></strong><button class="month-nav-btn" onclick="navMonth(1)">▶</button></div>');
  const rotulo = document.getElementById('monthLabel');
  const copiar = () => document.getElementById('mesTopo').textContent = rotulo.textContent;
  new MutationObserver(copiar).observe(rotulo, {childList:true}); copiar();

  document.getElementById('alertsContainer').insertAdjacentHTML('afterend',
    '<div class="card" style="margin-bottom:20px"><div class="card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">Gastos do mês por categoria <button class="btn btn-secondary btn-sm" onclick="exportarMes()">⬇️ Exportar CSV</button></div><div id="categoriasMes"></div></div>');
  const original = window.renderDashboard;
  window.renderDashboard = () => { original(); renderCategoriasMes(); };

  let agendado = false;
  const ajustar = () => { agendado = false; prepararTabelas(); nomearControles(); };
  new MutationObserver(() => { if (!agendado) { agendado = true; requestAnimationFrame(ajustar); } })
    .observe(document.body, {childList:true, subtree:true});
  ajustar();

  document.querySelectorAll('.modal').forEach(m => { m.role='dialog'; m.ariaModal='true'; });
  document.addEventListener('keydown', e => {
    if (e.key==='Escape') document.querySelectorAll('.modal-overlay.open').forEach(m=>m.classList.remove('open'));
    if ((e.key==='Enter'||e.key===' ') && e.target.classList?.contains('nav-item')) { e.preventDefault(); e.target.click(); }
  });
}

// ---------- Sincronização, vencimentos, previsão e limpeza de fatura ----------
let prefsProntas = false, fila = Promise.resolve();

function salvarPrefs() {
  if (!prefsProntas) return;
  const linha = { user_id: currentUser.id, pago: pagoState, desp_pago: despPagoState, categorias: categoriasCustom };
  const falhou = () => toast('Não foi possível salvar na sua conta. Verifique a internet e marque de novo.');
  fila = fila.then(() => sb.from('preferencias').upsert(linha)).then(r => { if (r?.error) falhou(); }).catch(falhou);
}

async function carregarPrefs() {
  // outra conta no mesmo aparelho não herda as marcações da anterior
  const dono = localStorage.getItem('ff_dono');
  if (dono && dono !== currentUser.id) {
    pagoState = {}; despPagoState = {}; categoriasCustom = [];
    ['ff_pago','ff_despPago','ff_cats'].forEach(k => localStorage.removeItem(k));
  }
  localStorage.setItem('ff_dono', currentUser.id);
  await fila;
  const { data, error } = await sb.from('preferencias').select('*').maybeSingle();
  if (error) return;   // SQL 03 ainda não rodado
  prefsProntas = true;
  if (!data) return salvarPrefs();               // primeira vez: envia o que está neste aparelho
  pagoState = data.pago; despPagoState = data.desp_pago;
  categoriasCustom = data.categorias.map(c => ({ nome: limpo(c.nome), emoji: limpo(c.emoji) }));
}

const proximoMes = mes => { const [y,m] = mes.split('-').map(Number); return m===12 ? (y+1)+'-01' : y+'-'+String(m+1).padStart(2,'0'); };
// Meses desde o primeiro lançamento até o mês "fim": nada fica para trás sem ser marcado como pago
function mesesAte(fim) {
  const inicios = state.compras.map(c => c.mesInicio).concat(state.despesas.map(d => d.mes)).filter(m => /^\d{4}-\d{2}$/.test(m));
  let mes = inicios.sort()[0] || fim;
  const meses = [];
  for (; mes <= fim && meses.length < 240; mes = proximoMes(mes)) meses.push(mes);
  return meses;
}
const despesaPaga = (d, mes) => !!despPagoState['D_'+d.id+'_'+mes];
const compraPaga = (c, mes) => !!pagoState[c.id+'_'+mes];
const aPagar = mes => getDespesasMes(mes).filter(d => !despesaPaga(d,mes)).reduce((s,d) => s+d.valor, 0)
  + getComprasParaMes(mes).filter(c => !compraPaga(c,mes)).reduce((s,c) => s+c.valorParcela, 0);

function proximosVencimentos() {
  const hoje = new Date(hojeLocal()+'T12:00:00'), atual = hojeLocal().slice(0,7), itens = [];
  mesesAte(proximoMes(atual)).forEach(mes => {
    const [y,m] = mes.split('-').map(Number), ultimo = new Date(y, m, 0).getDate();
    const add = (dia, nome, valor, alvo) => {
      if (!dia && mes > atual) return;
      const data = new Date(y, m-1, Math.min(dia||ultimo, ultimo), 12);
      const dias = Math.round((data-hoje)/86400000);
      if (mes < atual || !dia || dias <= 15) itens.push({ nome, valor, dias, data, mes, alvo, semDia: !dia });
    };
    getDespesasMes(mes).filter(x => !despesaPaga(x,mes)).forEach(x => add(x.diaVenc, x.desc, x.valor, ['despesa', x.id, mes]));
    state.cartoes.forEach(c => {
      const total = getComprasParaMes(mes).filter(x => x.cartaoId===c.id && !compraPaga(x,mes)).reduce((s,x) => s+x.valorParcela, 0);
      if (total > 0) add(c.vencimento, 'Fatura '+c.nome, total, ['cartao', c.id, mes]);
    });
  });
  return itens.sort((a,b) => a.data-b.data);
}

let verTodasPendencias = false;
function renderControle() {
  const linha = (a,b,c) => `<div class="linha-ctrl"><span>${a}<small>${b}</small></span><strong>${c}</strong></div>`;
  const venc = proximosVencimentos(), atual = hojeLocal().slice(0,7);
  const anteriores = venc.filter(v => v.mes < atual).length;
  const situacao = v => v.semDia ? 'Sem dia definido · '+getMonthLabel(v.mes)
    : (v.dias<0 ? 'Atrasado há '+(-v.dias)+'d' : v.dias===0 ? 'Vence hoje' : 'Vence em '+v.dias+'d')+' · '+v.data.toLocaleDateString('pt-BR');
  let html = venc.slice(0, verTodasPendencias ? venc.length : 8).map(v => linha(v.nome, situacao(v),
    formatBRL(v.valor)+` <button class="btn btn-secondary btn-sm" onclick="pagar('${v.alvo[0]}','${v.alvo[1]}','${v.alvo[2]}')">Paguei</button>`)).join('');
  if (venc.length > 8) html += `<button class="btn btn-secondary btn-sm" style="margin-top:10px;margin-right:8px" onclick="verTodasPendencias=!verTodasPendencias;renderControle()">${verTodasPendencias ? 'Mostrar menos' : 'Ver todas ('+venc.length+')'}</button>`;
  if (anteriores) html += `<button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="pagarAnteriores()">Marcar ${anteriores} de meses anteriores como pagas</button>`;
  set('vencimentos', html || '<div class="empty-state">Nada pendente nem vencendo nos próximos 15 dias</div>');

  let mes = atual;
  const meses = [];
  for (let i=0;i<6;i++) { mes = proximoMes(mes); meses.push(mes); }
  // mês sem nada a pagar (tudo marcado) sai da lista
  set('previsao', meses.filter(m => aPagar(m) > 0).map(m => {
    const sobra = getRendaTotal(m)-getTotalDesp(m)-getTotalComp(m);
    const fim = getComprasParaMes(m).filter(c => c.tipo!=='fixa' && c.parcelas>1 && c.parcelas<999 && getParcAtual(c,m)===c.parcelas);
    return linha(getMonthLabel(m), 'Sobra prevista: '+formatBRL(sobra)+(fim.length ? ' · Terminam: '+fim.map(c => c.desc+' ('+formatBRL(c.valorParcela)+')').join(', ') : ''), formatBRL(aPagar(m)));
  }).join('') || '<div class="empty-state">Nada a pagar nos próximos 6 meses</div>');
}

function abrirLimpeza() {
  if (!state.cartoes.length) return alert('Nenhum cartão cadastrado.');
  const sel = document.getElementById('limparCartao');
  sel.innerHTML = state.cartoes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');
  if (filtroCartaoAtivo) sel.value = filtroCartaoAtivo;
  document.getElementById('limparMes').value = state.currentMonth;
  listarLimpeza(); openModal('modalLimpar');
}

function itensLimpeza() {
  const mes = document.getElementById('limparMes').value, cartao = document.getElementById('limparCartao').value;
  return mes ? getComprasParaMes(mes).filter(c => c.cartaoId===cartao && c.tipo!=='fixa' && c.parcelas<999) : [];
}

function listarLimpeza() {
  const itens = itensLimpeza();
  set('limparLista', itens.map(c => `<div class="linha-ctrl"><span>${c.desc}<small>${c.parcelas>1 ? 'Parcelada em '+c.parcelas+'x: sai de TODOS os meses' : 'À vista'}</small></span><strong>${formatBRL(c.valorParcela)}</strong></div>`).join('') || '<div class="empty-state">Nada para apagar</div>');
  const b = document.getElementById('limparOk');
  b.textContent = 'Apagar '+itens.length+' compra(s)'; b.disabled = !itens.length;
}

async function limparFatura() {
  const itens = itensLimpeza();
  if (!await confirmar('Apagar '+itens.length+' compra(s)? Assinaturas fixas são mantidas.', 'Apagar')) return;
  const copia = itens.map(c => toDB.compra(c));
  const { error } = await sb.from('compras').delete().in('id', itens.map(c => c.id));
  if (error) return;
  closeModal('modalLimpar'); await loadState(); renderAll();
  toast(copia.length+' compra(s) apagada(s).', 'ok', 'Desfazer', async () => {
    await sb.from('compras').insert(copia); await loadState(); renderAll();
  });
}

function iniciarControle() {
  document.head.appendChild(document.createElement('style')).textContent =
    '.linha-ctrl{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--border);font-size:13px}.linha-ctrl small{display:block;color:var(--text-muted);margin-top:2px}.linha-ctrl strong{white-space:nowrap}';
  document.getElementById('alertsContainer').insertAdjacentHTML('afterend',
    '<div class="grid-2"><div class="card"><div class="card-title">⏰ Próximos vencimentos</div><div id="vencimentos"></div></div><div class="card"><div class="card-title">🔮 Próximos 6 meses</div><div id="previsao"></div></div></div>');
  document.querySelector('[onclick="openModalCompraFixa()"]').insertAdjacentHTML('afterend', '<button class="btn btn-danger" onclick="abrirLimpeza()">🧹 Limpar fatura</button>');
  document.body.insertAdjacentHTML('beforeend', `<div class="modal-overlay" id="modalLimpar"><div class="modal" role="dialog" aria-modal="true">
    <div class="modal-title">🧹 Limpar fatura <button class="modal-close" onclick="closeModal('modalLimpar')">✕</button></div>
    <div class="form-row"><div class="form-group"><label class="form-label">Cartão</label><select class="form-select" id="limparCartao" onchange="listarLimpeza()"></select></div>
    <div class="form-group"><label class="form-label">Mês</label><input type="month" class="form-input" id="limparMes" onchange="listarLimpeza()"></div></div>
    <div id="limparLista"></div><button class="btn btn-danger" style="width:100%;margin-top:14px" id="limparOk" onclick="limparFatura()"></button></div></div>`);

  // Depois das ações que mudam marcações ou categorias, salva na conta
  ['togglePagoCompra','togglePagoDespesa','togglePagoCartaoDesp','adicionarCategoria','removerCategoria'].forEach(nome => {
    const f = window[nome];
    window[nome] = (...a) => { f(...a); salvarPrefs(); renderControle(); };
  });
  const carregar = window.loadState;
  window.loadState = async () => { await carregarPrefs(); await carregar(); };
  const painel = window.renderDashboard;
  window.renderDashboard = () => { painel(); renderControle(); };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentUser && !document.querySelector('.modal-overlay.open')) loadState().then(renderAll);
  });
}

// ---------- Dia do vencimento direto na tela de Despesas ----------
async function salvarDia(campo, tipo, id) {
  const max = tipo === 'cartao' ? 28 : 31;
  const dia = campo.value === '' ? null : Number(campo.value);
  if (dia === null ? tipo === 'cartao' : !Number.isInteger(dia) || dia < 1 || dia > max) {
    alert('Informe um dia de 1 a ' + max + '.'); return renderDespesas();
  }
  let r;
  if (tipo === 'cartao') {
    const c = state.cartoes.find(x => x.id === id);
    const melhorDia = calcularCicloCartao({ ...c, vencimento: dia }).melhorDia;
    r = await sb.from('cartoes').update({ vencimento: dia, melhor_dia: melhorDia }).eq('id', id);
    if (!r.error) Object.assign(c, { vencimento: dia, melhorDia });
  } else {
    r = await sb.from('despesas').update({ dia_venc: dia }).eq('id', id);
    if (!r.error) state.despesas.find(x => x.id === id).diaVenc = dia;
  }
  if (r.error) return renderDespesas();
  toast('Dia do vencimento salvo.', 'ok'); renderAll();
}

function colunaDia() {
  const corpo = document.getElementById('tabelaDespesas');
  const cab = corpo.closest('table').querySelector('thead tr');
  if (!cab.querySelector('.th-dia')) cab.children[2].insertAdjacentHTML('afterend', '<th class="th-dia">Dia</th>');
  corpo.querySelectorAll('tr').forEach(tr => {
    if (tr.children.length === 1) { tr.children[0].colSpan = 9; return; }
    const m = tr.querySelector('.check-btn')?.getAttribute('onclick')?.match(/(togglePagoDespesa|togglePagoCartaoDesp)\('([^']+)'\)/);
    if (!m) return;
    const tipo = m[1] === 'togglePagoCartaoDesp' ? 'cartao' : 'despesa';
    const item = (tipo === 'cartao' ? state.cartoes : state.despesas).find(x => x.id === m[2]);
    const dia = tipo === 'cartao' ? item.vencimento : item.diaVenc;
    const td = document.createElement('td');
    const campo = td.appendChild(document.createElement('input'));
    campo.type = 'number'; campo.min = 1; campo.max = tipo === 'cartao' ? 28 : 31;
    campo.className = 'form-input campo-dia'; campo.value = dia || ''; campo.placeholder = '—';
    campo.ariaLabel = 'Dia do vencimento';
    campo.onchange = () => salvarDia(campo, tipo, m[2]);
    tr.children[2].after(td);
  });
}

function iniciarColunaDia() {
  document.head.appendChild(document.createElement('style')).textContent = '.campo-dia{width:72px;text-align:center;padding:6px 8px}';
  const original = window.renderDespesas;
  window.renderDespesas = () => { original(); colunaDia(); };
}
