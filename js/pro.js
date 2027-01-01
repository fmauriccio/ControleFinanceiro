// Orçamento, reserva, parcelas futuras, conta, confirmações, "Desfazer" e ajustes de celular
(function () {
  const $ = id => document.getElementById(id);
  const soma = l => l.reduce((s, v) => s + v, 0);
  const el = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => k.startsWith('on') ? e[k] = v : e.setAttribute(k, v));
    e.append(...filhos);
    return e;
  };
  const botao = (texto, classe, acao) => el('button', { type: 'button', class: 'btn ' + classe, onclick: acao }, texto);
  const mesReal = () => hojeLocal().slice(0, 7);
  const somaMes = (mes, n) => {
    const [y, m] = mes.split('-').map(Number), d = new Date(y, m - 1 + n, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  };

  document.head.append(el('style', {}, `
    .hero{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--accent-green);border-radius:12px;padding:20px 24px;margin-bottom:20px}
    .hero.negativo{border-left-color:var(--accent-red)}
    .hero small{display:block;color:var(--text-muted);font-size:13px}
    .hero strong{font-size:clamp(28px,6vw,40px);letter-spacing:-.02em}
    .bloco{margin-bottom:20px}
    .bloco-topo{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}
    .orc{margin-bottom:12px;font-size:13px}.orc div:first-child{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px}
    .campo{display:grid;grid-template-columns:1fr 140px;gap:10px;align-items:center;margin-bottom:8px;font-size:14px}
    .dlg{position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}
    .dlg>div{background:var(--bg-card);color:var(--text-primary);border:1px solid var(--border);border-radius:14px;padding:22px;width:100%;max-width:440px;max-height:85vh;overflow:auto}
    .dlg h3{margin:0 0 12px;font-size:18px}.dlg p{color:var(--text-secondary);font-size:14px;margin:0 0 14px}
    .dlg .acoes{display:flex;justify-content:flex-end;gap:10px;margin-top:16px;flex-wrap:wrap}
    .dlg hr{border:0;border-top:1px solid var(--border);margin:18px 0}
    .fab,.menu-conta{display:none}
    #userChip{cursor:pointer}
    @media(max-width:768px){
      .topbar{flex-wrap:nowrap!important;white-space:nowrap}.topbar{padding-left:10px!important;padding-right:10px!important}.topbar h1{font-size:16px;white-space:normal;line-height:1.15}.topbar-actions{display:none!important}
      .fab{display:block;position:fixed;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));width:56px;height:56px;border-radius:50%;border:0;background:var(--accent-green);color:#fff;font-size:30px;z-index:90;box-shadow:0 6px 18px rgba(0,0,0,.3)}
      .content{padding-bottom:150px!important}
      .menu-conta{display:flex;flex-direction:column;gap:8px;padding:12px}
      .sidebar{overflow-y:auto}
    }`));

  // ---------- Janelas no visual do app ----------
  function janela(titulo, ...conteudo) {
    const fundo = el('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo });
    const fechar = () => { fundo.remove(); document.removeEventListener('keydown', tecla); fundo.aoFechar?.(); };
    const tecla = e => { if (e.key === 'Escape') fechar(); };
    fundo.onclick = e => { if (e.target === fundo) fechar(); };
    document.addEventListener('keydown', tecla);
    fundo.append(el('div', {}, el('h3', {}, titulo), ...conteudo));
    document.body.append(fundo);
    return { fundo, fechar };
  }
  window.confirmar = (texto, rotulo = 'Excluir') => new Promise(resolve => {
    let resposta = false;
    const acoes = el('div', { class: 'acoes' });
    const j = janela('Confirmar', el('p', {}, texto), acoes);
    j.fundo.aoFechar = () => resolve(resposta);
    const nao = botao('Cancelar', 'btn-secondary', j.fechar);
    acoes.append(nao, botao(rotulo, 'btn-danger', () => { resposta = true; j.fechar(); }));
    nao.focus();
  });

  // ---------- Excluir com "Desfazer" ----------
  const ok = r => { if (r.error) throw r.error; return r; };
  const ler = async (tabela, coluna, valor) => ok(await sb.from(tabela).select('*').eq(coluna, valor)).data;
  function exclusao(tabela, pergunta) {
    return async id => {
      if (!await confirmar(pergunta)) return;
      showLoading(true);
      try {
        const copia = [[tabela, await ler(tabela, 'id', id)]];
        if (tabela === 'cartoes') {
          copia.push(['compras', await ler('compras', 'cartao_id', id)]);
          ok(await sb.from('compras').delete().eq('cartao_id', id));
        }
        ok(await sb.from(tabela).delete().eq('id', id));
        await loadState(); renderAll();
        toast('Excluído.', 'ok', 'Desfazer', async () => {
          try {
            for (const [t, linhas] of copia) if (linhas.length) ok(await sb.from(t).insert(linhas));
            await loadState(); renderAll(); toast('Restaurado.', 'ok');
          } catch (e) { console.error(e); toast('Não foi possível restaurar.'); }
        });
      } catch (e) { console.error(e); showLoading(false); toast('Não foi possível excluir.'); }
    };
  }
  window.deleteDespesa = exclusao('despesas', 'Excluir esta despesa?');
  window.deleteCompra = exclusao('compras', 'Excluir esta compra?');
  window.deleteCartao = exclusao('cartoes', 'Excluir este cartão e todas as compras dele?');
  window.deleteMembro = exclusao('membros', 'Remover este membro?');
  window.deleteMeta = exclusao('metas', 'Excluir esta meta?');
  window.deleteRendaExtra = exclusao('rendas_extras', 'Remover esta renda extra?');

  // ---------- Orçamento e reserva (colunas novas em "preferencias") ----------
  let orcamento = {}, reserva = 0, pronto = false;
  async function carregar() {
    const r = await sb.from('preferencias').select('*').maybeSingle();
    pronto = !r.error && (!r.data || 'orcamento' in r.data);
    orcamento = r.data?.orcamento || {};
    reserva = Number(r.data?.reserva) || 0;
  }
  async function gravar(dados) {
    if (!pronto) { toast('Rode o arquivo 04_orcamento.sql no Supabase para salvar.'); return false; }
    const r = await sb.from('preferencias').upsert({ user_id: currentUser.id, ...dados });
    if (r.error) { console.error(r.error); toast('Não foi possível salvar.'); return false; }
    return true;
  }

  function gastoPorCategoria() {
    const g = {};
    getDespesasMes().forEach(d => { const k = d.categoria || 'Outros'; g[k] = (g[k] || 0) + d.valor; });
    getComprasParaMes().forEach(c => { const k = c.categoria || 'Outros'; g[k] = (g[k] || 0) + c.valorParcela; });
    return g;
  }
  const nomesCategorias = () => [...new Set(getCategorias().map(c => c.nome ?? c))];

  function editarOrcamento() {
    const campos = nomesCategorias().map((nome, i) => {
      const input = el('input', { type: 'number', min: '0', step: '0.01', class: 'form-input', id: 'orc' + i, value: orcamento[nome] || '' });
      return { nome, input, linha: el('div', { class: 'campo' }, el('label', { for: 'orc' + i }, nome), input) };
    });
    const acoes = el('div', { class: 'acoes' });
    const j = janela('Limite mensal por categoria', el('p', {}, 'Deixe em branco para não acompanhar.'), ...campos.map(c => c.linha), acoes);
    acoes.append(botao('Cancelar', 'btn-secondary', j.fechar), botao('Salvar', 'btn-primary', async () => {
      const novo = {};
      campos.forEach(c => { const v = parseFloat(c.input.value); if (v > 0) novo[c.nome] = v; });
      if (await gravar({ orcamento: novo })) { orcamento = novo; j.fechar(); renderDashboard(); }
    }));
  }

  function bloco(pagina, id, antesDe) {
    let b = $(id);
    if (!b) {
      b = el('div', { class: 'card bloco', id });
      const p = $(pagina);
      antesDe ? antesDe.after(b) : p.append(b);
    }
    b.replaceChildren();
    return b;
  }
  const topo = (titulo, ...extra) => el('div', { class: 'bloco-topo' }, el('div', { class: 'card-title', style: 'margin:0' }, titulo), ...extra);
  const texto = t => el('p', { style: 'color:var(--text-muted);font-size:13px;margin:0' }, t);

  function desenharDashboard() {
    const renda = getRendaTotal(), gastos = getTotalDesp() + getTotalComp(), sobra = renda - gastos;
    const [y, m] = state.currentMonth.split('-').map(Number);
    const total = new Date(y, m, 0).getDate(), atual = mesReal();
    const dias = state.currentMonth < atual ? 0 : state.currentMonth > atual ? total : total - Number(hojeLocal().slice(8, 10));
    set('kpiDias', dias + 'd');
    if (!(renda > 0)) {
      set('kpiPoupanca', '—'); set('kpiSaude', '—'); set('kpiSaudeDesc', 'Sem renda neste mês');
    }

    let hero = $('hero');
    if (!hero) { hero = el('div', { id: 'hero' }); $('page-dashboard').prepend(hero); }
    hero.className = 'hero' + (sobra < 0 ? ' negativo' : '');
    hero.replaceChildren(
      el('div', {}, el('small', {}, (sobra < 0 ? 'Você passou da renda em ' : 'Você ainda pode gastar em ') + getMonthLabel(state.currentMonth)),
        el('strong', { style: 'color:var(--accent-' + (sobra < 0 ? 'red' : 'green') + ')' }, formatBRL(Math.abs(sobra)))),
      el('small', {}, renda > 0 ? `Renda ${formatBRL(renda)} menos gastos ${formatBRL(gastos)}` : 'Cadastre a renda para acompanhar'));

    const g = gastoPorCategoria(), limites = Object.entries(orcamento);
    const b = bloco('page-dashboard', 'blocoOrcamento', $('vencimentos')?.closest('.grid-2') || $('alertsContainer'));
    b.append(topo('Orçamento por categoria', botao(limites.length ? 'Editar limites' : 'Definir limites', 'btn-secondary btn-sm', editarOrcamento)));
    if (!limites.length) b.append(texto('Defina um limite e acompanhe o quanto já foi usado no mês.'));
    limites.forEach(([nome, limite]) => {
      const gasto = g[nome] || 0, pct = gasto / limite * 100;
      const cor = pct >= 100 ? 'red' : pct >= 80 ? 'yellow' : 'green';
      const aviso = pct >= 100 ? ' · limite atingido' : pct >= 80 ? ' · perto do limite' : '';
      b.append(el('div', { class: 'orc' },
        el('div', {}, el('span', {}, nome + aviso), el('span', {}, `${formatBRL(gasto)} de ${formatBRL(limite)} (${Math.floor(pct)}%)`)),
        el('div', { class: 'progress-bar' }, el('div', { class: 'progress-fill', style: `width:${Math.min(100, pct)}%;background:var(--accent-${cor})` }))));
    });
  }

  // ---------- Reserva de emergência ----------
  function mediaGastos() {
    const valores = [];
    for (let i = 0; i < 24 && valores.length < 3; i++) {
      const m = somaMes(mesReal(), -i), v = getTotalDesp(m) + getTotalComp(m);
      if (v > 0) valores.push(v);
    }
    return valores.length ? { media: soma(valores) / valores.length, n: valores.length } : null;
  }
  function desenharReserva() {
    let b = $('blocoReserva');
    if (!b) { b = el('div', { class: 'card bloco', id: 'blocoReserva' }); $('page-metas').prepend(b); }
    const input = el('input', { type: 'number', min: '0', step: '0.01', class: 'form-input', id: 'valorReserva', value: reserva || '', style: 'max-width:200px' });
    const m = mediaGastos();
    const meses = m && reserva > 0 ? reserva / m.media : null;
    b.replaceChildren(topo('Reserva de emergência'),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px' },
        el('label', { for: 'valorReserva' }, 'Quanto você tem guardado'), input,
        botao('Salvar', 'btn-primary btn-sm', async () => {
          const v = Math.max(0, parseFloat(input.value) || 0);
          if (await gravar({ reserva: v })) { reserva = v; desenharReserva(); }
        })),
      el('strong', { style: 'font-size:24px' }, meses === null ? '—' : (Math.floor(meses * 10) / 10).toLocaleString('pt-BR') + ' meses'),
      texto(m ? `Média de gastos de ${formatBRL(m.media)} (${m.n} ${m.n > 1 ? 'meses' : 'mês'} com lançamentos).` : 'Ainda não há gastos para calcular a média.'));
  }

  // ---------- Parcelas e assinaturas nos próximos 12 meses ----------
  function desenharParcelas() {
    const meses = Array.from({ length: 12 }, (_, i) => somaMes(mesReal(), i + 1));
    const b = bloco('page-relatorios', 'blocoParcelas');
    const canvas = el('canvas', { id: 'chartParcelas', role: 'img', 'aria-label': 'Parcelas e assinaturas dos cartões comparadas à renda nos próximos 12 meses' });
    const lista = meses.map(m => [m, soma(getComprasParaMes(m).filter(c => !pagoState[c.id + '_' + m]).map(c => c.valorParcela)), getRendaTotal(m)]);
    b.append(topo('Cartões já comprometidos: próximos 12 meses'), el('div', { style: 'height:260px' }, canvas),
      el('details', { style: 'margin-top:10px;font-size:13px' }, el('summary', {}, 'Ver valores'),
        ...lista.map(([m, v, r]) => el('div', { style: 'display:flex;justify-content:space-between;padding:4px 0' },
          el('span', {}, getMonthLabel(m)), el('span', {}, formatBRL(v) + (r > 0 ? ` (${Math.round(v / r * 100)}% da renda)` : ''))))));
    destroyChart('chartParcelas');
    charts.chartParcelas = new Chart(canvas, { data: { labels: meses.map(getMonthLabel), datasets: [
      { type: 'bar', label: 'Parcelas e assinaturas', data: lista.map(x => x[1]), backgroundColor: '#3b82f6', borderRadius: 6 },
      { type: 'line', label: 'Renda', data: lista.map(x => x[2]), borderColor: '#10b981', pointRadius: 2 }
    ] }, options: { ...chartOpts(), maintainAspectRatio: false } });
  }

  // ---------- Conta: senha, backup e exclusão ----------
  const TABELAS = ['membros', 'despesas', 'cartoes', 'compras', 'metas', 'rendas_extras', 'preferencias', 'vida_metas', 'vida_notas'];
  async function baixarBackup() {
    try {
      const dados = { gerado_em: new Date().toISOString() };
      for (const t of TABELAS) {
        dados[t] = [];
        for (let i = 0; ; i += 1000) {
          const r = await sb.from(t).select('*').order(t === 'preferencias' ? 'user_id' : t === 'vida_notas' ? 'mes' : 'id').range(i, i + 999);
          if (r.error && t.startsWith('vida_')) break;   // 07_metas.sql ainda não rodado
          ok(r);
          dados[t].push(...r.data);
          if (r.data.length < 1000) break;
        }
      }
      const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' })), download: 'familyfinance-backup-' + hojeLocal() + '.json' });
      a.click(); URL.revokeObjectURL(a.href);
      return true;
    } catch (e) { console.error(e); toast('Não foi possível gerar o backup.'); return false; }
  }
  function excluirConta() {
    const input = el('input', { class: 'form-input', id: 'confirmaExclusao', autocomplete: 'off' });
    const acoes = el('div', { class: 'acoes' });
    const j = janela('Excluir conta',
      el('p', {}, 'Apaga todos os seus dados e o seu login. Não tem como desfazer. Baixe o backup antes.'),
      el('label', { for: 'confirmaExclusao' }, 'Digite EXCLUIR para confirmar'), input, acoes);
    const apagar = botao('Excluir minha conta', 'btn-danger', async () => {
      apagar.disabled = true;
      const r = await sb.rpc('excluir_minha_conta');
      if (r.error) { console.error(r.error); apagar.disabled = false; toast('Não foi possível excluir. Confira se o 05_excluir_conta.sql foi rodado.'); return; }
      Object.keys(localStorage).filter(k => k.startsWith('ff_') && k !== 'ff_tema').forEach(k => localStorage.removeItem(k));
      await sb.auth.signOut({ scope: 'local' });
      location.reload();
    });
    apagar.disabled = true;
    input.oninput = () => { apagar.disabled = input.value.trim() !== 'EXCLUIR'; };
    acoes.append(botao('Cancelar', 'btn-secondary', j.fechar), botao('Baixar backup', 'btn-secondary', baixarBackup), apagar);
  }
  // ---------- Notificações de vencimento ----------
  const suportaAviso = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const inscricaoAtual = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
  async function chamarAvisos(acao) {
    const r = await sb.functions.invoke('avisos', { body: { acao } });
    if (r.error) throw r.error;
    return r.data;
  }
  // Lembra a escolha de cada conta neste aparelho: 'sim' reativa sozinho, 'nao' não convida de novo
  const escolha = () => 'ff_avisos_' + currentUser.id;
  async function inscrever() {
    const { chave } = await chamarAvisos('chave');
    const reg = await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const bytes = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const nova = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    ok(await sb.from('push_inscricoes').upsert({ endpoint: nova.endpoint, user_id: currentUser.id, inscricao: nova.toJSON() }));
    localStorage.setItem(escolha(), 'sim');
  }
  let tentou = false;
  async function conviteAvisos() {
    if (!currentUser || !suportaAviso() || Notification.permission === 'denied') return;
    const ligado = Notification.permission === 'granted' && !!(await inscricaoAtual());
    const quer = localStorage.getItem(escolha());
    if (!ligado && quer === 'sim' && Notification.permission === 'granted' && !tentou) {
      tentou = true;
      try { await inscrever(); $('conviteAvisos')?.remove(); return; } catch (e) { console.error(e); }
    }
    $('conviteAvisos')?.remove();
    if (ligado || quer === 'nao') return;
    const caixa = el('div', { class: 'card bloco', id: 'conviteAvisos' }, el('p', { style: 'margin:0 0 10px' }, 'Quer ser avisado antes de uma conta vencer?'));
    caixa.append(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
      botao('Ativar avisos', 'btn-primary btn-sm', async () => { if (await ativarAvisos()) caixa.remove(); }),
      botao('Agora não', 'btn-secondary btn-sm', () => { localStorage.setItem(escolha(), 'nao'); caixa.remove(); })));
    $('hero')?.after(caixa);
  }
  async function ativarAvisos() {
    // o pedido de permissão precisa ser a primeira coisa após o toque (exigência do iPhone)
    if (await Notification.requestPermission() !== 'granted') return toast('Permita as notificações nas configurações do aparelho.');
    try {
      await inscrever();
      toast('Notificações ativadas neste aparelho.', 'ok');
      return true;
    } catch (e) { console.error(e); toast('Não foi possível ativar. Confira a função "avisos" e o 06_notificacoes.sql.'); }
  }
  async function desativarAvisos() {
    try {
      const atual = await inscricaoAtual();
      if (!atual) return;
      await sb.from('push_inscricoes').delete().eq('endpoint', atual.endpoint);
      await atual.unsubscribe();
    } catch (e) { console.error(e); }
  }
  function secaoAvisos() {
    const caixa = el('div', { style: 'display:flex;flex-direction:column;gap:8px' }, el('strong', {}, 'Avisos de vencimento'));
    if (!suportaAviso()) {
      caixa.append(el('p', {}, 'Este navegador não permite notificações. No iPhone, adicione o app à Tela de Início e abra por lá.'));
      return caixa;
    }
    const estado = el('p', { style: 'margin:0' }, 'Verificando…'), acoes = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' });
    caixa.append(estado, acoes);
    const desenhar = async () => {
      const ligado = Notification.permission === 'granted' && !!(await inscricaoAtual());
      estado.textContent = ligado ? 'Ativados neste aparelho: todo dia às 9h, se houver algo a vencer ou atrasado.' : 'Desativados neste aparelho.';
      acoes.replaceChildren(...(ligado ? [
        botao('Enviar teste', 'btn-primary btn-sm', async () => {
          try {
            const r = await chamarAvisos('teste');
            toast(r.enviados ? 'Teste enviado.' : 'Nenhum aparelho recebeu. Desative e ative de novo.', r.enviados ? 'ok' : 'erro');
          } catch (e) { console.error(e); toast('Falha ao enviar o teste.'); }
        }),
        botao('Desativar', 'btn-secondary btn-sm', async () => { localStorage.setItem(escolha(), 'nao'); await desativarAvisos(); desenhar(); })
      ] : [botao('Ativar neste aparelho', 'btn-primary btn-sm', async () => { await ativarAvisos(); desenhar(); })]));
    };
    desenhar();
    return caixa;
  }
  // Ao sair, este aparelho para de receber avisos da conta
  const sair = window.doLogout;
  window.doLogout = async (...a) => { if (suportaAviso()) await Promise.race([desativarAvisos(), new Promise(r => setTimeout(r, 3000))]); return sair(...a); };

  window.abrirConta = function () {
    const senha = (id, rotulo) => [el('label', { for: id }, rotulo), el('input', { type: 'password', id, class: 'form-input', autocomplete: 'new-password', style: 'margin-bottom:10px' })];
    const [l1, s1] = senha('novaSenha', 'Nova senha'), [l2, s2] = senha('novaSenha2', 'Repita a nova senha');
    janela('Minha conta', l1, s1, l2, s2,
      botao('Trocar senha', 'btn-primary', async () => {
        if (s1.value.length < 8) return toast('Use pelo menos 8 caracteres.');
        if (s1.value !== s2.value) return toast('As senhas não são iguais.');
        const r = await sb.auth.updateUser({ password: s1.value });
        if (r.error) return toast('Não foi possível trocar a senha: ' + r.error.message);
        s1.value = s2.value = ''; toast('Senha alterada.', 'ok');
      }),
      el('hr'), secaoAvisos(),
      el('hr'), botao('Baixar backup completo', 'btn-secondary', baixarBackup),
      el('hr'), botao('Excluir minha conta', 'btn-danger', excluirConta));
  };

  // ---------- Celular: botão "+" e conta no menu ----------
  function adicionar() {
    const itens = [['Nova despesa', () => openModalDespesa()], ['Compra no cartão', () => openModalCompra()], ['Importar fatura', () => abrirImportacao()]];
    const pagina = document.querySelector('.page.active')?.id;
    const extra = { 'page-renda': 'Adicionar renda ou membro', 'page-cartoes': 'Novo cartão', 'page-metas': 'Nova meta financeira', 'page-vida': 'Nova meta' }[pagina];
    if (extra) itens.unshift([extra, () => openModalByPage()]);
    const caixa = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const j = janela('Adicionar', caixa);
    itens.forEach(([t, f]) => caixa.append(botao(t, 'btn-secondary', () => { j.fechar(); f(); })));
  }
  document.querySelector('.main, main')?.append(el('button', { type: 'button', class: 'fab', 'aria-label': 'Adicionar', onclick: adicionar }, '+'));
  document.querySelector('.sidebar')?.append(el('div', { class: 'menu-conta' },
    botao('Minha conta', 'btn-secondary', () => { closeSidebar(); abrirConta(); }),
    botao('Tema claro/escuro', 'btn-secondary', () => alternarTema()),
    botao('Sair', 'btn-danger', () => doLogout())));
  const chip = $('userChip');
  if (chip) { chip.tabIndex = 0; chip.role = 'button'; chip.title = 'Minha conta'; chip.onclick = () => abrirConta(); chip.onkeydown = e => { if (e.key === 'Enter') abrirConta(); }; }

  // ---------- Pagamentos: o que está marcado como pago sai do comprometido ----------
  // Cada compra/mês tem sua marca; a fatura está paga quando todas as compras dela estão.
  const chaveFatura = (cartao, mes) => 'CART_' + cartao + '_' + mes;
  const itensFatura = (cartao, mes) => getComprasParaMes(mes).filter(c => c.cartaoId === cartao);
  function preparar(cartao, mes) {   // marcações antigas, feitas só na fatura
    const itens = itensFatura(cartao, mes);
    if (despPagoState[chaveFatura(cartao, mes)] && itens.every(c => pagoState[c.id + '_' + mes] === undefined))
      itens.forEach(c => { pagoState[c.id + '_' + mes] = true; });
    return itens;
  }
  function sincronizar() {
    const meses = new Set(mesesAte(somaMes(mesReal(), 1)).concat(state.currentMonth));
    state.cartoes.forEach(c => meses.forEach(m => {
      const itens = preparar(c.id, m);
      if (itens.length) despPagoState[chaveFatura(c.id, m)] = itens.every(x => pagoState[x.id + '_' + m]);
    }));
  }
  function guardar() {
    localStorage.setItem('ff_pago', JSON.stringify(pagoState));
    localStorage.setItem('ff_despPago', JSON.stringify(despPagoState));
    salvarPrefs();
    renderAll();
  }
  function marcarFatura(cartao, mes, pago) {
    preparar(cartao, mes).forEach(c => { pagoState[c.id + '_' + mes] = pago; });
    despPagoState[chaveFatura(cartao, mes)] = pago;
    guardar();
  }
  window.togglePagoCartaoDesp = cartao => {
    const mes = state.currentMonth, itens = preparar(cartao, mes);
    marcarFatura(cartao, mes, !(itens.length && itens.every(c => pagoState[c.id + '_' + mes])));
  };
  window.togglePagoCompra = id => {
    const mes = state.currentMonth, compra = state.compras.find(c => c.id === id);
    if (!compra) return;
    preparar(compra.cartaoId, mes);
    pagoState[id + '_' + mes] = !pagoState[id + '_' + mes];
    despPagoState[chaveFatura(compra.cartaoId, mes)] = itensFatura(compra.cartaoId, mes).every(c => pagoState[c.id + '_' + mes]);
    guardar();
  };
  window.pagar = (tipo, id, mes) => {
    const marcar = pago => {
      if (tipo === 'cartao') return marcarFatura(id, mes, pago);
      despPagoState['D_' + id + '_' + mes] = pago; guardar();
    };
    marcar(true);
    toast('Marcado como pago.', 'ok', 'Desfazer', () => marcar(false));
  };

  // Comprometido = tudo o que ainda não foi marcado como pago, de meses passados e futuros
  window.getLimiteComprometido = cartao => {
    const atual = mesReal();
    let ultimo = somaMes(atual, 1);
    state.compras.filter(c => c.cartaoId === cartao).forEach(c => {
      // assinatura fixa conta até o mês atual (ou o mês em que começa); parcelada, até a última parcela
      const fim = c.tipo === 'fixa' || c.parcelas >= 999 ? (c.mesInicio > atual ? c.mesInicio : atual) : somaMes(c.mesInicio, c.parcelas - 1);
      if (fim > ultimo) ultimo = fim;
    });
    let centavos = 0;
    mesesAte(ultimo).forEach(m => preparar(cartao, m).forEach(c => {
      const fixa = c.tipo === 'fixa' || c.parcelas >= 999;
      if (fixa && m > atual && m !== c.mesInicio) return;
      if (!pagoState[c.id + '_' + m]) centavos += Math.round(c.valorParcela * 100);
    }));
    return centavos / 100;
  };

  // Quita de uma vez o que ficou para trás
  window.pagarAnteriores = async () => {
    const itens = proximosVencimentos().filter(v => v.mes < mesReal());
    const total = formatBRL(soma(itens.map(v => v.valor)));
    if (!await confirmar(`Marcar como pagas ${itens.length} pendências de meses anteriores, somando ${total}? Faça isso só se já foram pagas.`, 'Marcar como pagas')) return;
    const antes = [{ ...pagoState }, { ...despPagoState }];
    itens.forEach(({ alvo: [tipo, id, mes] }) => {
      if (tipo === 'despesa') { despPagoState['D_' + id + '_' + mes] = true; return; }
      preparar(id, mes).forEach(c => { pagoState[c.id + '_' + mes] = true; });
      despPagoState[chaveFatura(id, mes)] = true;
    });
    guardar();
    toast('Pendências anteriores marcadas como pagas.', 'ok', 'Desfazer', () => { [pagoState, despPagoState] = antes; guardar(); });
  };

  function desenharCartoes() {
    const mes = state.currentMonth;
    [...($('creditCardsGrid')?.children || [])].forEach((caixa, i) => {
      const c = state.cartoes[i], acoes = caixa.querySelector('button[onclick^="editCartao"]')?.parentElement;
      if (!c || !acoes) return;
      const excedeu = getLimiteComprometido(c.id) - c.limite;
      const disp = [...caixa.querySelectorAll('span')].find(s => s.textContent.startsWith('Disponível real'));
      if (disp && excedeu > 0.004) disp.textContent = 'Excedeu o limite em ' + formatBRL(excedeu);
      const itens = preparar(c.id, mes);
      if (!itens.length) return;
      const paga = itens.every(x => pagoState[x.id + '_' + mes]);
      const falta = soma(itens.filter(x => !pagoState[x.id + '_' + mes]).map(x => x.valorParcela));
      const rotulo = paga ? '✓ Paga · desfazer' : falta < soma(itens.map(x => x.valorParcela)) - 0.004 ? 'Pagar restante ' + formatBRL(falta) : 'Marcar fatura paga';
      acoes.style.flexWrap = 'wrap';
      acoes.prepend(botao(rotulo, (paga ? 'btn-secondary' : 'btn-primary') + ' btn-sm', () => window.togglePagoCartaoDesp(c.id)));
    });
  }

  function desenharSituacao() {
    const mes = state.currentMonth;
    const contas = getDespesasMes(mes).map(d => [d.valor, !!despPagoState['D_' + d.id + '_' + mes]])
      .concat(getComprasParaMes(mes).map(c => [c.valorParcela, !!pagoState[c.id + '_' + mes]]));
    if (!contas.length) return;
    const pago = soma(contas.filter(x => x[1]).map(x => x[0])), falta = soma(contas.filter(x => !x[1]).map(x => x[0]));
    $('hero')?.lastElementChild.append(el('div', { style: 'margin-top:6px;color:var(--text-primary)' }, `Já pago: ${formatBRL(pago)} · Falta pagar: ${formatBRL(falta)}`));
  }

  // Marcações feitas em outro aparelho aparecem ao voltar para o app
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !currentUser) return;
    await carregarPrefs(); renderAll();
  });

  // ---------- Liga tudo ao app ----------
  const depois = (nome, fn) => { const original = window[nome]; window[nome] = function (...a) { const r = original.apply(this, a); fn(); return r; }; };
  const carregarOriginal = window.loadState;
  window.loadState = async function () { await carregarOriginal(); try { await carregar(); } catch (e) { console.error(e); } };
  const tudo = window.renderAll;
  window.renderAll = () => { sincronizar(); tudo(); };
  depois('renderCartoes', desenharCartoes);
  depois('renderDashboard', () => { desenharDashboard(); desenharSituacao(); conviteAvisos().catch(e => console.error(e)); });
  depois('renderMetas', desenharReserva);
  depois('renderRelatorios', desenharParcelas);
})();
