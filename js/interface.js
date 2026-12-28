// Avisos, tema claro/escuro, busca, animações e barra inferior no celular
function toast(msg, tipo='erro', rotulo, acao) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id='toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className='toast '+tipo;
  t.appendChild(document.createElement('span')).textContent = msg;
  if (rotulo) { const b=t.appendChild(document.createElement('button')); b.textContent=rotulo; b.onclick=()=>{t.remove();acao();}; }
  box.appendChild(t); setTimeout(()=>t.remove(), rotulo?10000:4000);
}
window.alert = m => toast(m);

function alternarTema() {
  const claro = document.body.classList.toggle('claro');
  localStorage.setItem('ff_tema', claro?'claro':'escuro');
}

function iniciarInterface() {
  iniciarExtras();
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
