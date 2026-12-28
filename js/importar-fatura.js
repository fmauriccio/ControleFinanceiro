// Importação de fatura (PDF, CSV, OFX). O arquivo é lido só no navegador.
(function (root) {
  const MESES = {jan:1,fev:2,mar:3,abr:4,mai:5,jun:6,jul:7,ago:8,set:9,out:10,nov:11,dez:12};
  const pad = n => String(n).padStart(2,'0');
  const centavos = n => Math.round(n*100);
  const norm = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/parc(ela)?\.?\s*\d{1,2}\s*(\/|de)\s*\d{1,2}|\b\d{1,2}\/\d{1,2}\b/g,'').replace(/[^a-z0-9]/g,'');
  const addMes = (m,n) => { const [y,mo]=m.split('-').map(Number); const t=y*12+mo-1+n; return Math.floor(t/12)+'-'+pad(t%12+1); };

  function numero(s) {
    s = String(s).replace(/R\$|\s|\+/g,'').replace('−','-');
    const neg = /^-|-$|^\(.*\)$/.test(s);
    s = s.replace(/[()\-]/g,'');
    if (s.includes(',')) s = s.replace(/\./g,'').replace(',','.');
    const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
    return neg ? -n : n;
  }

  // Ano não informado: meses depois do mês da fatura são do ano anterior
  function dataISO(txt, mesFatura) {
    let m, d, mo, y;
    if ((m = txt.match(/^(\d{4})-(\d{2})-(\d{2})/))) [y,mo,d] = [+m[1],+m[2],+m[3]];
    else if ((m = txt.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) [d,mo,y] = [+m[1],+m[2],m[3]?+m[3]:0];
    else if ((m = txt.match(/^(\d{1,2})\s+(?:de\s+)?([a-zç]{3})[a-zç]*\.?(?:\s+(?:de\s+)?(\d{4}))?/i))) [d,mo,y] = [+m[1],MESES[m[2].toLowerCase()],m[3]?+m[3]:0];
    else return null;
    if (!mo || mo>12 || !d || d>31) return null;
    if (!y) { const [fy,fm] = mesFatura.split('-').map(Number); y = mo > fm ? fy-1 : fy; }
    else if (y<100) y += 2000;
    return `${y}-${pad(mo)}-${pad(d)}`;
  }

  function item(data, desc, valor, extra) {
    desc = desc.replace(/\s+/g,' ').trim();
    let atual = 1, total = 1;
    const p = desc.match(/(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(?:\/|\s+de\s+)\s*(\d{1,2})\b\)?/i) || String(extra||'').match(/(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i);
    if (p && +p[1] >= 1 && +p[2] > 1 && +p[1] <= +p[2]) {
      atual = +p[1]; total = +p[2];
      desc = desc.replace(p[0],'').replace(/[\s\-–(]+$/,'').trim();
    }
    return { data, desc: desc || 'Sem descrição', valor, atual, total,
             pagamento: /pagamento (recebido|de fatura|efetuado|em)|pgto|saldo (anterior|em atraso)/i.test(desc) };
  }

  function linhasCSV(txt, sep) {
    const out=[]; let linha=[], c='', q=false;
    for (let i=0;i<txt.length;i++) {
      const ch = txt[i];
      if (q) { if (ch==='"') { if (txt[i+1]==='"') { c+='"'; i++; } else q=false; } else c+=ch; }
      else if (ch==='"') q=true;
      else if (ch===sep) { linha.push(c); c=''; }
      else if (ch==='\n') { linha.push(c.replace(/\r$/,'')); out.push(linha); linha=[]; c=''; }
      else c+=ch;
    }
    if (c||linha.length) { linha.push(c); out.push(linha); }
    return out;
  }

  function lerCSV(txt, mesFatura) {
    txt = txt.replace(/^\uFEFF/,'');
    const cab = txt.split('\n').slice(0,15);
    const sep = [';', '\t', ','].find(s => cab.some(l => l.split(s).length >= 3)) || ',';
    const linhas = linhasCSV(txt, sep);
    const limpa = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    let iD=-1,iT=-1,iV=-1,iP=-1,ini=0;
    for (; ini<linhas.length; ini++) {
      const h = linhas[ini].map(limpa);
      iD = h.findIndex(x=>/^(data|date)/.test(x));
      iT = h.findIndex(x=>/(descri|title|lancamento|estabelecimento|historico)/.test(x));
      iV = h.findIndex(x=>/(valor|amount)/.test(x) && !/us\$|dolar/.test(x));
      iP = h.findIndex(x=>/^parcela/.test(x));
      if (iD>=0 && iT>=0 && iV>=0) break;
    }
    if (ini>=linhas.length) throw new Error('Não achei as colunas de data, descrição e valor no CSV.');
    const itens = linhas.slice(ini+1).map(l => {
      const data = dataISO((l[iD]||'').trim(), mesFatura), v = numero(l[iV]||'');
      return data && v ? item(data, l[iT]||'', v, iP>=0?l[iP]:'') : null;
    }).filter(Boolean);
    const compras = itens.filter(i=>!i.pagamento);
    if (compras.filter(i=>i.valor<0).length > compras.length/2) itens.forEach(i=>i.valor=-i.valor);
    return { itens };
  }

  function lerOFX(txt) {
    const tag = (b,t) => (b.match(new RegExp('<'+t+'>([^<\\r\\n]*)','i'))||[])[1]?.trim() || '';
    const itens = txt.split(/<STMTTRN>/i).slice(1).map(b => {
      const dt = tag(b,'DTPOSTED'), v = Number(tag(b,'TRNAMT').replace(',','.'));
      if (!/^\d{8}/.test(dt) || !v) return null;
      return item(`${dt.slice(0,4)}-${dt.slice(4,6)}-${dt.slice(6,8)}`, tag(b,'MEMO')||tag(b,'NAME'), -v);
    }).filter(Boolean);
    return { itens };
  }

  const DATA = String.raw`(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{1,2}\s+(?:de\s+)?(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?(?:\s+(?:de\s+)?\d{4})?)`;
  const LINHA = new RegExp('^'+DATA+String.raw`\s+(.+?)\s+([-−+]?\s?(?:R\$\s?)?[-−]?\d{1,3}(?:\.\d{3})*,\d{2}-?)$`, 'i');

  // linhas: texto já reconstruído do PDF
  function lerLinhas(linhas, mesFatura) {
    const itens=[]; let totalFatura=null;
    for (const l of linhas) {
      const t = l.match(/(?:total (?:desta|da) fatura|valor total (?:desta|da) fatura|total a pagar)\D*?(\d{1,3}(?:\.\d{3})*,\d{2})/i);
      if (t && totalFatura===null) totalFatura = numero(t[1]);
      const m = l.match(LINHA);
      if (!m) continue;
      const data = dataISO(m[1], mesFatura), v = numero(m[3]);
      if (data && v) itens.push(item(data, m[2], v));
    }
    return { itens, totalFatura };
  }

  async function lerPDF(buf, mesFatura, pedirSenha) {
    const pdfjs = root.pdfjsLib;
    const task = pdfjs.getDocument({ data: buf });
    task.onPassword = (ok) => { const s = pedirSenha(); if (s===null) task.destroy(); else ok(s); };
    const pdf = await task.promise;
    const inteiras=[], colunas=[];
    for (let n=1;n<=pdf.numPages;n++) {
      const page = await pdf.getPage(n);
      const meio = page.getViewport({scale:1}).width/2;
      const itens = (await page.getTextContent()).items.filter(i=>i.str.trim());
      const montar = lista => {
        const rows=[];
        lista.sort((a,b)=>b.transform[5]-a.transform[5]);
        for (const i of lista) {
          const r = rows[rows.length-1];
          if (r && Math.abs(r.y-i.transform[5])<3) r.i.push(i); else rows.push({y:i.transform[5],i:[i]});
        }
        return rows.map(r=>r.i.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim());
      };
      inteiras.push(...montar(itens.slice()));
      colunas.push(...montar(itens.filter(i=>i.transform[4]<meio)), ...montar(itens.filter(i=>i.transform[4]>=meio)));
    }
    // Faturas em 1 ou 2 colunas: tenta as duas leituras e fica com a melhor
    const a = lerLinhas(inteiras, mesFatura), b = lerLinhas(colunas, mesFatura);
    const nota = r => r.itens.filter(i=>!new RegExp(DATA,'i').test(i.desc)).length;
    const r = nota(b) > nota(a) ? b : a;
    r.totalFatura = a.totalFatura ?? b.totalFatura;
    return r;
  }

  const REGRAS = [
    ['Alimentação', /ifood|rest|lanch|pizz|burger|padaria|panific|mercado|supermerc|atacad|acougue|hortifruti|cafe|bar\b/],
    ['Transporte', /uber|99 ?app|99pop|posto|combust|shell|ipiranga|estacion|pedagio|sem parar/],
    ['Saúde', /farmac|drog|clinic|hospital|laborat|odonto|unimed/],
    ['Educação', /escola|faculd|curso|udemy|alura|livraria/],
    ['Lazer', /netflix|spotify|disney|prime|youtube|cinema|steam|playstation|xbox|hotel|airbnb/],
    ['Moradia', /energia|cpfl|enel|sabesp|internet|aluguel|condominio|leroy/],
  ];
  function categoria(desc, historico) {
    const n = norm(desc);
    const h = historico.find(c => n && norm(c.desc)===n);
    if (h) return h.categoria;
    const s = desc.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    return (REGRAS.find(r => r[1].test(s))||['Outros'])[0];
  }

  // Marca o que já foi lançado. Cada compra existente só "casa" uma vez.
  function marcar(itens, compras, cartaoId, mesFatura) {
    const livres = compras.filter(c => c.cartaoId===cartaoId);
    return itens.map(i => {
      const mesInicio = addMes(mesFatura, -(i.atual-1));
      const idx = livres.findIndex(c => {
        if (Math.abs(centavos(c.valorParcela)-centavos(i.valor))>2) return false;
        const mesmoNome = norm(c.desc)===norm(i.desc);
        if (c.tipo==='fixa') return mesmoNome && c.mesInicio<=mesFatura;
        if (i.total>1) return c.parcelas===i.total && c.mesInicio===mesInicio;
        return c.parcelas===1 && c.mesInicio===mesFatura && (mesmoNome || c.dataCompra===i.data);
      });
      const duplicado = idx>=0;
      if (duplicado) livres.splice(idx,1);
      // mesmo valor no mesmo mês, com outro nome: deixa o usuário decidir
      const meses = c => { const [a,b]=c.mesInicio.split('-').map(Number), [y,m]=mesFatura.split('-').map(Number); return (y*12+m)-(a*12+b); };
      const par = duplicado ? -1 : livres.findIndex(c => Math.abs(centavos(c.valorParcela)-centavos(i.valor))<=2
        && meses(c)>=0 && (c.tipo==='fixa' || c.parcelas>=999 || meses(c)<c.parcelas));
      const possivel = par>=0;
      const parecido = possivel ? livres.splice(par,1)[0].desc : '';
      return { ...i, mesInicio, duplicado, possivel, parecido, categoria: categoria(i.desc, compras),
               marcado: !duplicado && !possivel && !i.pagamento && i.valor>0 };
    });
  }

  const api = { numero, dataISO, lerCSV, lerOFX, lerLinhas, lerPDF, marcar, addMes };
  if (typeof module!=='undefined') { module.exports = api; return; }
  root.Fatura = api;

  // ---------------- Interface ----------------
  let linhas = [], totalArquivo = null, arquivo = null;
  const $ = id => document.getElementById(id);

  document.body.insertAdjacentHTML('beforeend', `
  <div class="modal-overlay" id="modalFatura"><div class="modal modal-larga">
    <div class="modal-title">📄 Importar fatura <button class="modal-close" onclick="closeModal('modalFatura')">✕</button></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Cartão</label><select class="form-select" id="fatCartao"></select></div>
      <div class="form-group"><label class="form-label">Mês da fatura (vencimento)</label><input type="month" class="form-input" id="fatMes"></div>
    </div>
    <label class="drop" id="fatDrop"><input type="file" id="fatArquivo" accept=".pdf,.csv,.ofx" hidden>
      <span id="fatNome">📥 Clique ou arraste o PDF, CSV ou OFX aqui</span></label>
    <div id="fatRevisao"></div>
  </div></div>`);

  root.abrirImportacao = function (file) {
    if (!state.cartoes.length) { alert('Cadastre um cartão primeiro.'); return; }
    $('fatCartao').innerHTML = state.cartoes.map(c=>`<option value="${c.id}">${c.nome}</option>`).join('');
    if (filtroCartaoAtivo) $('fatCartao').value = filtroCartaoAtivo;
    $('fatMes').value = state.currentMonth;
    $('fatRevisao').innerHTML=''; $('fatNome').textContent='📥 Clique ou arraste o PDF, CSV ou OFX aqui';
    linhas=[]; arquivo=null; $('fatArquivo').value='';
    openModal('modalFatura');
    if (file) ler(file);
  };

  async function ler(file) {
    arquivo = file;
    const mes = $('fatMes').value;
    if (!mes) return alert('Informe o mês da fatura.');
    $('fatNome').textContent = '⏳ Lendo '+file.name+'…';
    linhas = []; $('fatRevisao').innerHTML='';
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      let r;
      if (ext==='pdf') {
        if (!root.pdfjsLib) throw new Error('O leitor de PDF não carregou. Verifique sua conexão.');
        r = await lerPDF(await file.arrayBuffer(), mes, () => prompt('Senha do PDF:'));
      } else {
        const buf = await file.arrayBuffer();
        let txt = new TextDecoder('utf-8').decode(buf);
        if (txt.includes('\ufffd')) txt = new TextDecoder('windows-1252').decode(buf);
        r = ext==='ofx' ? lerOFX(txt) : lerCSV(txt, mes);
      }
      if (!r.itens.length) throw new Error('Não encontrei lançamentos. Se for PDF escaneado (imagem), use o CSV ou OFX do banco.');
      totalArquivo = r.totalFatura ?? null;
      linhas = marcar(r.itens, state.compras, $('fatCartao').value, mes);
      $('fatNome').textContent = '✅ '+file.name+' — '+linhas.length+' lançamentos';
      desenhar();
    } catch (e) {
      $('fatNome').textContent = '📥 Escolher outro arquivo';
      $('fatRevisao').innerHTML = '<div class="alert alert-danger" id="fatErro"></div>';
      $('fatErro').textContent = e.message || 'Não foi possível ler o arquivo.';
    }
  }

  function desenhar() {
    const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    $('fatRevisao').innerHTML = `
      <div class="table-wrap fat-tabela"><table><thead><tr><th><input type="checkbox" id="fatTodos"></th><th>Data</th><th>Descrição</th><th>Categoria</th><th>Parcela</th><th>Valor</th><th></th></tr></thead>
      <tbody>${linhas.map((l,i)=>`<tr data-i="${i}" class="${l.marcado?'':'fora'}">
        <td><input type="checkbox" data-k="marcado" ${l.marcado?'checked':''}></td>
        <td><input type="date" class="form-input" data-k="data" value="${l.data}"></td>
        <td><input class="form-input f-desc" data-k="desc" value="${esc(l.desc)}"></td>
        <td><select class="form-select" data-k="categoria">${getCategorias().map(c=>`<option ${c.nome===l.categoria?'selected':''}>${esc(c.nome)}</option>`).join('')}</select></td>
        <td class="f-parc"><input class="form-input" type="number" min="1" data-k="atual" value="${l.atual}">/<input class="form-input" type="number" min="1" data-k="total" value="${l.total}"></td>
        <td><input class="form-input f-valor" type="number" step="0.01" data-k="valor" value="${l.valor.toFixed(2)}"></td>
        <td>${l.duplicado?'<span class="tag fat-dup">Já lançado</span>':l.possivel?`<span class="tag fat-dup" title="Parecido com: ${esc(l.parecido)}">Possível repetido</span><br><small>${esc(l.parecido)}</small>`:l.pagamento?'<span class="tag cat-outros">Pagamento</span>':l.valor<0?'<span class="tag cat-outros">Estorno</span>':'<span class="tag cat-essencial">Novo</span>'}</td>
      </tr>`).join('')}</tbody></table></div>
      <div class="form-group" style="max-width:260px;margin-top:14px"><label class="form-label">Total da fatura (para conferir)</label>
        <input type="number" step="0.01" class="form-input" id="fatTotal" value="${totalArquivo??''}"></div>
      <div id="fatConfere"></div>
      <button class="btn btn-primary" style="width:100%" id="fatImportar"></button>`;
    $('fatTodos').onchange = e => { linhas.forEach(l=>l.marcado = e.target.checked && !l.duplicado && !l.possivel && !l.pagamento); desenhar(); };
    $('fatTotal').oninput = e => { totalArquivo = e.target.value===''?null:Number(e.target.value); resumo(); };
    $('fatImportar').onclick = importar;
    resumo();
  }

  // Confere: o que está na fatura (marcados + já lançados) contra o total dela
  function resumo() {
    const sel = linhas.filter(l=>l.marcado);
    const soma = linhas.filter(l=>l.marcado||l.duplicado).reduce((s,l)=>s+l.valor,0);
    const dif = totalArquivo===null ? null : centavos(totalArquivo)-centavos(soma);
    $('fatConfere').innerHTML = dif===null
      ? `<div class="alert alert-warn">Soma conferida: ${formatBRL(soma)}. Informe o total da fatura para comparar.</div>`
      : Math.abs(dif)<=1 ? `<div class="alert alert-success">✅ Bate com o total: ${formatBRL(soma)}</div>`
      : `<div class="alert alert-danger">⚠️ Soma ${formatBRL(soma)} — diferença de ${formatBRL(dif/100)} para o total. Revise antes de importar.</div>`;
    $('fatImportar').textContent = `Importar ${sel.length} lançamento(s) — ${formatBRL(sel.reduce((s,l)=>s+l.valor,0))}`;
    $('fatImportar').disabled = !sel.length;
  }

  async function importar() {
    const sel = linhas.filter(l=>l.marcado), cartaoId = $('fatCartao').value, mes = $('fatMes').value;
    if (sel.some(l=>!l.data || !l.desc.trim() || !l.valor || l.atual<1 || l.atual>l.total)) return alert('Há linhas com dados inválidos.');
    $('fatImportar').disabled = true;
    const novos = sel.map(l => toDB.compra({ id:uid(), desc:l.desc.trim(), cartaoId, categoria:l.categoria,
      tipo: l.total>1?'parcelado':'vista', parcelas:l.total, mesInicio: addMes(mes, -(l.atual-1)), dataCompra:l.data,
      valorParcela:l.valor, valor: centavos(l.valor)*l.total/100 }));
    const { error } = await sb.from('compras').insert(novos);   // um único insert: entra tudo ou nada
    if (error) { $('fatImportar').disabled=false; return; }
    closeModal('modalFatura');
    state.currentMonth = mes; localStorage.setItem('ff_month', mes);
    await loadState(); showPage('cartoes');
    toast(`${novos.length} lançamento(s) importado(s).`, 'ok', 'Desfazer', async () => {
      await sb.from('compras').delete().in('id', novos.map(n=>n.id)); await loadState(); renderAll();
    });
  }

  $('fatRevisao').addEventListener('change', e => {
    const tr = e.target.closest('tr[data-i]'), k = e.target.dataset.k; if (!tr||!k) return;
    const l = linhas[tr.dataset.i];
    l[k] = k==='marcado' ? e.target.checked : ['atual','total','valor'].includes(k) ? Number(e.target.value) : e.target.value;
    tr.classList.toggle('fora', !l.marcado); resumo();
  });
  $('fatArquivo').onchange = e => e.target.files[0] && ler(e.target.files[0]);
  const reler = () => arquivo && ler(arquivo);
  $('fatCartao').onchange = reler; $('fatMes').onchange = reler;

  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (!f || !currentUser || !/\.(pdf|csv|ofx)$/i.test(f.name)) return;
    $('modalFatura').classList.contains('open') ? ler(f) : root.abrirImportacao(f);
  });
})(typeof window!=='undefined' ? window : globalThis);
