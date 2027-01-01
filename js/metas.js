// Aba "Metas": Roda da Vida (12 áreas) e metas por membro ou família
(function () {
  const $ = id => document.getElementById(id);
  const el = (tag, attrs = {}, ...filhos) => {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => k.startsWith('on') ? e[k] = v : e.setAttribute(k, v));
    e.append(...filhos);
    return e;
  };
  const svg = (tag, attrs = {}, ...filhos) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    e.append(...filhos);
    return e;
  };
  const botao = (t, classe, acao) => el('button', { type: 'button', class: 'btn btn-sm ' + classe, onclick: acao }, t);
  const ok = r => { if (r.error) throw r.error; return r.data; };

  const DIMENSOES = [
    ['Pessoal', '#3b82f6'], ['Profissional', '#f59e0b'], ['Relacionamentos', '#ec4899'], ['Qualidade de Vida', '#10b981']];
  const AREAS = [
    ['saude', 'Saúde e disposição', 'Saúde', 'Energia física, sono, alimentação e autocuidado.'],
    ['intelecto', 'Desenvolvimento intelectual', 'Intelecto', 'Estudos, leituras, repertório e aprendizado contínuo.'],
    ['emocional', 'Equilíbrio emocional', 'Emocional', 'Estresse, humor e saúde mental.'],
    ['proposito', 'Realização e propósito', 'Propósito', 'Sentido do trabalho, carreira e direção de longo prazo.'],
    ['financas', 'Recursos financeiros', 'Finanças', 'Renda, organização, reservas e liberdade financeira.'],
    ['contribuicao', 'Contribuição social', 'Contribuição', 'Impacto positivo na comunidade ou na área de atuação.'],
    ['familia', 'Família', 'Família', 'Vínculos, presença e dinâmica familiar.'],
    ['amor', 'Desenvolvimento amoroso', 'Amor', 'Parceria, intimidade ou satisfação com a fase atual.'],
    ['social', 'Vida social', 'Social', 'Amizades, convivência e rede de apoio.'],
    ['lazer', 'Criatividade, hobbies e diversão', 'Lazer', 'Lazer, descanso e projetos fora da obrigação.'],
    ['plenitude', 'Plenitude e felicidade', 'Plenitude', 'Contentamento com o momento atual.'],
    ['espiritual', 'Espiritualidade', 'Espiritual', 'Conexão com valores, fé ou sentido maior.']
  ].map(([id, nome, curto, sobre], i) => ({ id, nome, curto, sobre, dim: DIMENSOES[Math.floor(i / 3)][0], cor: DIMENSOES[Math.floor(i / 3)][1] }));
  const area = id => AREAS.find(a => a.id === id) || AREAS[0];

  let metas = [], notas = [], pronto = false, quem = 'familia', filtroArea = '', filtroSituacao = 'abertas';
  async function carregar() {
    const [m, n] = await Promise.all([sb.from('vida_metas').select('*').order('prazo'), sb.from('vida_notas').select('*').order('mes')]);
    pronto = !m.error && !n.error;
    metas = m.data || []; notas = n.data || [];
  }

  document.head.append(el('style', {}, `
    .vd-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
    .vd-chips button[aria-pressed=true]{background:var(--accent-green);color:#fff;border-color:var(--accent-green)}
    .vd-duas{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px;margin-bottom:20px}
    .vd-roda{width:100%;max-width:520px;display:block;margin:0 auto}
    .vd-roda text{fill:var(--text-secondary);font-size:13px}
    .vd-linha{display:grid;grid-template-columns:110px 1fr 28px;gap:8px;align-items:center;font-size:13px;margin-bottom:6px}
    .vd-barra{height:7px;border-radius:4px;background:var(--border);overflow:hidden}.vd-barra i{display:block;height:100%}
    .vd-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px}
    .vd-meta h4{margin:6px 0;font-size:16px;overflow-wrap:anywhere}
    .vd-meta small{color:var(--text-muted)}
    .vd-selo{font-size:12px;font-weight:600}
    .vd-passo{display:flex;gap:8px;align-items:flex-start;font-size:14px;margin:6px 0;cursor:pointer;overflow-wrap:anywhere}
    .vd-acoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
    .vd-campo{display:block;margin-bottom:12px;font-size:13px}.vd-campo>*{margin-top:4px;width:100%}
    @media(max-width:900px){.vd-duas{grid-template-columns:1fr}.vd-roda text{font-size:18px}}`));

  // ---------- Menu e página ----------
  const itemAntigo = $('nav-metas');
  itemAntigo.lastChild.textContent = ' Metas Financeiras';
  PAGE_TITLES.metas = 'Metas Financeiras';
  PAGE_TITLES.vida = 'Metas';
  const icone = svg('svg', { class: 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    svg('circle', { cx: 12, cy: 12, r: 9 }), svg('path', { d: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4' }));
  itemAntigo.after(el('div', { class: 'nav-item', id: 'nav-vida', onclick: () => { showPage('vida'); carregar().then(desenhar).catch(e => console.error(e)); } }, el('div', { class: 'icon' }, icone), ' Metas'));
  $('page-metas').after(el('div', { class: 'page', id: 'page-vida' }));

  // ---------- Regras ----------
  const pessoas = () => [{ id: 'familia', nome: 'Família' }, ...state.membros.map(m => ({ id: m.id, nome: m.nome }))];
  const nomeDe = id => pessoas().find(p => p.id === id)?.nome || 'Membro removido';
  const dataBR = d => d.split('-').reverse().join('/');
  const diasAte = d => Math.round((Date.parse(d) - Date.parse(hojeLocal())) / 86400000);
  const progresso = m => m.concluida_em ? 100 : m.passos.length ? Math.round(m.passos.filter(p => p.feito).length / m.passos.length * 100) : 0;
  function situacao(m) {
    if (m.concluida_em) return ['Concluída em ' + dataBR(m.concluida_em), 'green'];
    const d = diasAte(m.prazo);
    if (d < 0) return ['Atrasada há ' + -d + (d === -1 ? ' dia' : ' dias'), 'red'];
    if (d <= 2) return [d === 0 ? 'Vence hoje' : d === 1 ? 'Vence amanhã' : 'Vence em 2 dias', 'yellow'];
    return ['No prazo · faltam ' + d + ' dias', 'blue'];
  }
  async function gravar(acao) {
    if (!pronto) { toast('Rode o arquivo 07_metas.sql no Supabase para usar as metas.'); return false; }
    try { ok(await acao()); await carregar(); desenhar(); return true; }
    catch (e) { console.error(e); toast('Não foi possível salvar.'); return false; }
  }
  const atualizar = (m, dados) => gravar(() => sb.from('vida_metas').update(dados).eq('id', m.id));

  // ---------- Janelas ----------
  function janela(titulo, ...conteudo) {
    const fundo = el('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo });
    const fechar = () => { fundo.remove(); document.removeEventListener('keydown', tecla); };
    const tecla = e => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', tecla);
    fundo.append(el('div', {}, el('h3', {}, titulo), ...conteudo));
    document.body.append(fundo);
    return fechar;
  }
  const campo = (rotulo, controle) => el('label', { class: 'vd-campo' }, rotulo, controle);
  const lista = (opcoes, valor) => {
    const s = el('select', { class: 'form-input' }, ...opcoes.map(([v, t]) => el('option', { value: v }, t)));
    s.value = valor;
    return s;
  };

  function editarMeta(meta, areaInicial) {
    const m = meta || { responsavel: quem, area: areaInicial || 'saude', titulo: '', motivo: '', inicio: hojeLocal(), prazo: '', passos: [] };
    const titulo = el('input', { class: 'form-input', maxlength: '120', value: m.titulo, placeholder: 'Ex.: caminhar 3 vezes por semana' });
    const resp = lista(pessoas().map(p => [p.id, p.nome]), m.responsavel);
    const qual = lista(AREAS.map(a => [a.id, a.dim + ' · ' + a.nome]), m.area);
    const motivo = el('textarea', { class: 'form-input', rows: '2', maxlength: '500' }); motivo.value = m.motivo || '';
    const inicio = el('input', { type: 'date', class: 'form-input', value: m.inicio });
    const prazo = el('input', { type: 'date', class: 'form-input', value: m.prazo });
    const passos = el('textarea', { class: 'form-input', rows: '4', placeholder: 'Um passo por linha' }); passos.value = m.passos.map(p => p.t).join('\n');
    const acoes = el('div', { class: 'acoes' });
    const fechar = janela(meta ? 'Editar meta' : 'Nova meta', campo('O que você quer alcançar?', titulo), campo('De quem é', resp), campo('Área da vida', qual),
      campo('Por que isso importa? (opcional)', motivo), campo('Início', inicio), campo('Prazo', prazo), campo('Passos para chegar lá (opcional)', passos), acoes);
    acoes.append(botao('Cancelar', 'btn-secondary', () => fechar()), botao('Salvar', 'btn-primary', async () => {
      if (!titulo.value.trim() || !inicio.value || !prazo.value) return toast('Preencha o que quer alcançar, o início e o prazo.');
      if (prazo.value < inicio.value) return toast('O prazo não pode ser antes do início.');
      const feitos = new Set(m.passos.filter(p => p.feito).map(p => p.t));
      const dados = { titulo: titulo.value.trim(), responsavel: resp.value, area: qual.value, motivo: motivo.value.trim() || null, inicio: inicio.value, prazo: prazo.value,
        passos: passos.value.split('\n').map(t => t.trim()).filter(Boolean).map(t => ({ t, feito: feitos.has(t) })) };
      if (await gravar(() => meta ? sb.from('vida_metas').update(dados).eq('id', meta.id) : sb.from('vida_metas').insert({ id: uid(), user_id: currentUser.id, ...dados }))) fechar();
    }));
    titulo.focus();
  }

  async function excluirMeta(m) {
    if (!await confirmar('Excluir a meta "' + m.titulo + '"?')) return;
    if (await gravar(() => sb.from('vida_metas').delete().eq('id', m.id)))
      toast('Meta excluída.', 'ok', 'Desfazer', () => gravar(() => sb.from('vida_metas').insert(m)));
  }

  const avaliacoes = () => notas.filter(n => n.responsavel === quem);   // já vêm em ordem de mês
  function avaliar() {
    const mes = hojeLocal().slice(0, 7), ultima = avaliacoes().at(-1)?.notas || {};
    const controles = AREAS.map(a => {
      const valor = ultima[a.id] ?? 5, mostra = el('strong', {}, String(valor));
      const r = el('input', { type: 'range', min: '0', max: '10', step: '1', value: valor, 'aria-label': a.nome });
      r.oninput = () => { mostra.textContent = r.value; };
      return { a, r, linha: el('div', { class: 'vd-campo' }, el('div', {}, a.nome + ': ', mostra), el('small', {}, a.sobre), r) };
    });
    const acoes = el('div', { class: 'acoes' });
    const fechar = janela('Como está cada área? · ' + nomeDe(quem), el('p', {}, 'Dê uma nota de 0 a 10 para a sua satisfação hoje.'), ...controles.map(c => c.linha), acoes);
    acoes.append(botao('Cancelar', 'btn-secondary', () => fechar()), botao('Salvar avaliação', 'btn-primary', async () => {
      const dados = { user_id: currentUser.id, responsavel: quem, mes, notas: Object.fromEntries(controles.map(c => [c.a.id, Number(c.r.value)])) };
      if (await gravar(() => sb.from('vida_notas').upsert(dados))) fechar();
    }));
  }

  // ---------- Roda ----------
  const ponto = (r, graus) => { const a = (graus - 90) * Math.PI / 180; return [(r * Math.cos(a)).toFixed(2), (r * Math.sin(a)).toFixed(2)]; };
  const fatia = (r, i) => `M0 0 L${ponto(r, i * 30)} A${r} ${r} 0 0 1 ${ponto(r, i * 30 + 30)} Z`;
  function roda(atual, anterior) {
    const R = 150, g = svg('svg', { class: 'vd-roda', viewBox: '-280 -184 560 368', role: 'img',
      'aria-label': 'Roda da Vida. ' + AREAS.map(a => a.nome + ': ' + (atual?.[a.id] ?? 'sem nota')).join('; ') });
    AREAS.forEach((a, i) => {
      g.append(svg('path', { d: fatia(R, i), fill: a.cor, 'fill-opacity': '.08' }));
      if (atual?.[a.id] > 0) g.append(svg('path', { d: fatia(R * atual[a.id] / 10, i), fill: a.cor, 'fill-opacity': '.8' }, svg('title', {}, a.nome + ': ' + atual[a.id])));
      if (anterior?.[a.id] > 0) {
        const r = R * anterior[a.id] / 10;
        g.append(svg('path', { d: `M${ponto(r, i * 30)} A${r} ${r} 0 0 1 ${ponto(r, i * 30 + 30)}`, fill: 'none', stroke: 'var(--text-primary)', 'stroke-width': '2', 'stroke-dasharray': '4 3' }));
      }
      const [x, y] = ponto(R + 14, i * 30 + 15);
      g.append(svg('text', { x, y: Number(y) + 4, 'text-anchor': Number(x) > 0 ? 'start' : 'end' }, a.curto + (atual ? ' ' + (atual[a.id] ?? '-') : '')));
    });
    [2, 4, 6, 8, 10].forEach(n => g.append(svg('circle', { r: R * n / 10, fill: 'none', stroke: 'var(--border)' })));
    return g;
  }

  // ---------- Tela ----------
  const cartao = (titulo, ...filhos) => el('div', { class: 'card' }, ...(titulo ? [el('div', { class: 'card-title' }, titulo)] : []), ...filhos);
  const texto = t => el('p', { style: 'color:var(--text-muted);font-size:13px;margin:6px 0 10px' }, t);

  function cartaoMeta(m) {
    const a = area(m.area), [rotulo, cor] = situacao(m), pct = progresso(m);
    const passos = m.passos.map((p, i) => {
      const c = el('input', { type: 'checkbox' }); c.checked = p.feito;
      c.onchange = () => atualizar(m, { passos: m.passos.map((x, j) => j === i ? { ...x, feito: c.checked } : x) });
      return el('label', { class: 'vd-passo' }, c, el('span', {}, p.t));
    });
    const caixa = cartao('', el('small', {}, a.curto + ' · ' + nomeDe(m.responsavel)), el('h4', {}, m.titulo),
      el('div', { class: 'vd-selo', style: 'color:var(--accent-' + cor + ')' }, rotulo),
      el('small', {}, dataBR(m.inicio) + ' até ' + dataBR(m.prazo)), ...(m.motivo ? [texto(m.motivo)] : []),
      el('div', { class: 'vd-barra', style: 'margin:10px 0 4px', role: 'progressbar', 'aria-valuenow': pct }, el('i', { style: `width:${pct}%;background:${a.cor}` })),
      el('small', {}, pct + '% concluído'), ...passos,
      el('div', { class: 'vd-acoes' },
        botao(m.concluida_em ? 'Reabrir' : 'Concluir', m.concluida_em ? 'btn-secondary' : 'btn-primary', () => atualizar(m, { concluida_em: m.concluida_em ? null : hojeLocal() })),
        botao('Editar', 'btn-secondary', () => editarMeta(m)), botao('Excluir', 'btn-danger', () => excluirMeta(m))));
    caixa.classList.add('vd-meta'); caixa.style.setProperty('border-top', '4px solid ' + a.cor, 'important');
    return caixa;
  }

  function desenhar() {
    const pagina = $('page-vida');
    if (!pagina.classList.contains('active')) return;
    if (!pessoas().some(p => p.id === quem)) quem = 'familia';
    const hist = avaliacoes(), atual = hist.at(-1), anterior = hist.at(-2);
    const chips = el('div', { class: 'vd-chips' }, ...pessoas().map(p => {
      const b = botao(p.nome, 'btn-secondary', () => { quem = p.id; desenhar(); });
      b.setAttribute('aria-pressed', p.id === quem);
      return b;
    }));

    const intro = cartao('O que é a Roda da Vida', texto('Um mapa de autoconhecimento com 12 áreas em 4 grupos. Você dá uma nota de 0 a 10 para a sua satisfação em cada uma, enxerga o que está desequilibrado e cria metas para o que quer melhorar. É uma ferramenta de reflexão e não substitui acompanhamento profissional.'),
      el('details', {}, el('summary', {}, 'Ver as 12 áreas'), ...DIMENSOES.map(([dim, cor]) => el('div', { style: 'margin-top:10px' },
        el('strong', { style: 'color:' + cor }, dim), ...AREAS.filter(a => a.dim === dim).map(a => el('div', { style: 'font-size:13px;margin-top:4px' }, a.nome + ': ' + a.sobre))))));
    intro.classList.add('bloco');

    const grafico = cartao('Roda de ' + nomeDe(quem), roda(atual?.notas, anterior?.notas),
      texto(atual ? 'Avaliação de ' + getMonthLabel(atual.mes) + (anterior ? '. A linha tracejada é a de ' + getMonthLabel(anterior.mes) + '.' : '.') : 'Nenhuma avaliação ainda.'),
      botao(atual?.mes === hojeLocal().slice(0, 7) ? 'Refazer avaliação do mês' : 'Avaliar as 12 áreas', 'btn-primary', avaliar));

    const lado = cartao('Onde focar');
    if (!atual) lado.append(texto('Faça a primeira avaliação para ver as áreas que pedem mais atenção.'));
    else {
      const media = n => AREAS.reduce((s, a) => s + (n[a.id] || 0), 0) / AREAS.length;
      const fmt = v => v.toFixed(1).replace('.', ',');
      lado.append(el('div', { style: 'font-size:28px;font-weight:700' }, fmt(media(atual.notas))), texto('média geral' + (anterior ? ' · antes ' + fmt(media(anterior.notas)) : '')));
      [...AREAS].sort((x, y) => (atual.notas[x.id] ?? 0) - (atual.notas[y.id] ?? 0)).slice(0, 3).forEach(a => lado.append(
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px' },
          el('span', {}, a.nome + ' · ' + (atual.notas[a.id] ?? 0)), botao('Criar meta', 'btn-secondary', () => editarMeta(null, a.id)))));
      lado.append(el('details', { style: 'margin-top:10px' }, el('summary', {}, 'Todas as notas'), ...AREAS.map(a => el('div', { class: 'vd-linha' },
        el('span', {}, a.curto), el('div', { class: 'vd-barra' }, el('i', { style: `width:${(atual.notas[a.id] || 0) * 10}%;background:${a.cor}` })), el('span', {}, String(atual.notas[a.id] ?? '-'))))));
      if (hist.length > 1) lado.append(el('details', { style: 'margin-top:10px' }, el('summary', {}, 'Evolução da média'), ...hist.slice(-12).map(h => el('div', { class: 'vd-linha' },
        el('span', {}, getMonthLabel(h.mes)), el('div', { class: 'vd-barra' }, el('i', { style: `width:${media(h.notas) * 10}%;background:var(--accent-green)` })), el('span', {}, fmt(media(h.notas)))))));
    }

    const minhas = metas.filter(m => m.responsavel === quem);
    const abertas = minhas.filter(m => !m.concluida_em), atrasadas = abertas.filter(m => diasAte(m.prazo) < 0);
    const fArea = lista([['', 'Todas as áreas'], ...AREAS.map(a => [a.id, a.nome])], filtroArea);
    const fSit = lista([['abertas', 'Em andamento'], ['atrasadas', 'Atrasadas'], ['concluidas', 'Concluídas'], ['todas', 'Todas']], filtroSituacao);
    fArea.onchange = () => { filtroArea = fArea.value; desenhar(); };
    fSit.onchange = () => { filtroSituacao = fSit.value; desenhar(); };
    fArea.style.maxWidth = fSit.style.maxWidth = '240px';
    const visiveis = ({ abertas, atrasadas, concluidas: minhas.filter(m => m.concluida_em), todas: minhas })[filtroSituacao].filter(m => !filtroArea || m.area === filtroArea);

    pagina.replaceChildren(chips, intro, el('div', { class: 'vd-duas' }, grafico, lado),
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px' },
        el('div', {}, el('strong', {}, 'Metas de ' + nomeDe(quem)), texto(`${abertas.length} em andamento · ${atrasadas.length} atrasada(s) · ${minhas.length - abertas.length} concluída(s)`)),
        botao('+ Nova meta', 'btn-primary', () => editarMeta())),
      el('div', { class: 'vd-chips' }, fArea, fSit),
      el('div', { class: 'vd-grade' }, ...(visiveis.length ? visiveis.map(cartaoMeta) : [texto('Nenhuma meta aqui ainda.')])));
  }

  // ---------- Liga ao app ----------
  const porPagina = window.openModalByPage;
  window.openModalByPage = () => currentPage === 'vida' ? editarMeta() : porPagina();
  const carregarOriginal = window.loadState;
  window.loadState = async function () { await carregarOriginal(); try { await carregar(); } catch (e) { console.error(e); } };
  const tudo = window.renderAll;
  window.renderAll = () => { tudo(); desenhar(); };
})();
