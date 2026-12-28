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
