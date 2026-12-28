const CHAVE='mercado_v1';
let db={nome:'',logo:'',escuro:false,semEstoque:false,imprimir:true,produtos:[],vendas:[],movs:[],caixa:null,fechamentos:[],seq:1};
try{Object.assign(db,JSON.parse(localStorage.getItem(CHAVE)))}catch(e){alert('Não foi possível ler os dados salvos.')}
let carrinho=[],pagina='Caixa',ultimo=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const R=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); // valores em centavos
const num=v=>{let t=String(v).trim();if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');return Number(t)||0};
const cent=v=>Math.round(num(v)*100);
const hoje=(d=new Date())=>new Date(d).toLocaleDateString('sv');
const quando=d=>new Date(d).toLocaleString('pt-BR');
const prod=id=>db.produtos.find(p=>p.id==id);
function salvar(){try{localStorage.setItem(CHAVE,JSON.stringify(db))}catch(e){alert('Falha ao salvar: armazenamento cheio. Faça um backup.')}}
function aviso(t){const a=$('#aviso');a.textContent=t;a.className='on';clearTimeout(a.t);a.t=setTimeout(()=>a.className='',2500)}
const btn=(t,f,mini)=>`<button type="button" class="btn ${mini?'mini':''}" onclick="${f}">${t}</button>`;
const tab=(cab,lin)=>lin.length?`<table><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr>${lin.map(l=>`<tr>${l.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`:'<p>Nada por aqui ainda.</p>';
const campo=(r,n,v='',extra='')=>`<label class="campo">${r}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
const chave=(r,n,v)=>`<div class="linha"><label class="switch"><input type="checkbox" ${v?'checked':''} onchange="db.${n}=this.checked;salvar()"><span class="slider"><span class="icon-on">✓</span><span class="icon-off">✕</span></span></label>${r}</div>`;

function modal(titulo,corpo,ok,fixo,rotulo='Salvar'){
  const m=$('#modal');
  m.innerHTML=`<form><h2>${titulo}</h2><div class="grade">${corpo}</div><div class="linha" style="margin:16px 0 0"><button class="btn">${rotulo}</button>${fixo?'':btn('Cancelar',"$('#modal').close()")}</div></form>`;
  m.oncancel=e=>{if(fixo)e.preventDefault()};
  m.firstChild.onsubmit=e=>{e.preventDefault();if(ok(Object.fromEntries(new FormData(e.target)),e.target)!==false){m.close();salvar();ir()}};
  m.showModal();
}
function lerLogo(arq,fim){
  if(!arq)return fim();
  const img=new Image();
  img.onload=()=>{const c=document.createElement('canvas'),e=Math.min(1,240/Math.max(img.width,img.height));c.width=img.width*e;c.height=img.height*e;c.getContext('2d').drawImage(img,0,0,c.width,c.height);fim(c.toDataURL())};
  img.onerror=()=>{aviso('Imagem inválida');fim()};
  img.src=URL.createObjectURL(arq);
}
function negocio(primeiro){
  modal(primeiro?'Bem-vindo! Qual é o seu negócio?':'Dados do negócio',campo('Nome do negócio','nome',db.nome,'required')+campo('Logo (opcional)','logo','','type="file" accept="image/*"'),(d,f)=>{
    db.nome=d.nome.trim();if(!db.nome)return false;
    lerLogo(f.logo.files[0],url=>{if(url)db.logo=url;salvar();ir()});
  },primeiro);
}

const telas={
Painel(){
  const v=db.vendas.filter(v=>!v.cancelada&&hoje(v.data)==hoje());
  const baixo=db.produtos.filter(p=>p.estoque<=p.minimo);
  const lim=hoje(Date.now()+30*864e5),venc=db.produtos.filter(p=>p.validade&&p.validade<=lim&&p.estoque>0);
  const k=(r,x)=>`<div class="card">${r}<span class="num">${x}</span></div>`;
  return `<div class="linha"><h2 style="flex:1">Painel de hoje</h2>${db.caixa?btn('Suprimento','movCaixa(1)',1)+btn('Sangria','movCaixa(-1)',1)+btn('Fechar caixa','fecharCaixa()',1):btn('Abrir caixa','abrirCaixa()',1)}</div><div class="grade">${k('Vendido',R(v.reduce((s,x)=>s+x.total,0)))}${k('Lucro bruto',R(v.reduce((s,x)=>s+x.lucro,0)))}${k('Vendas',v.length)}${k('Estoque a preço de compra',R(db.produtos.reduce((s,p)=>s+p.compra*Math.max(0,p.estoque),0)))}</div>
  <div class="card"><h2>Repor estoque</h2>${tab(['Produto','Atual','Mínimo'],baixo.map(p=>[esc(p.nome),`<span class="alerta">${p.estoque} ${p.un}</span>`,p.minimo]))}</div>
  <div class="card"><h2>Vencidos ou vencendo em 30 dias</h2>${tab(['Produto','Validade'],venc.map(p=>[esc(p.nome),p.validade.split('-').reverse().join('/')]))}</div>`;
},
Caixa(){
  const u=carrinho.find(i=>i.id==ultimo)||carrinho[carrinho.length-1],up=u&&prod(u.id);
  const sub=carrinho.reduce((s,i)=>s+Math.round(prod(i.id).venda*i.q),0);
  const acao=(t,cor,f)=>`<button type="button" class="acao ${cor}" onclick="${f}">${t}</button>`;
  const linhas=carrinho.map((i,n)=>{const p=prod(i.id);return `<tr><td>${n+1}</td><td>${esc(p.codigo)||'—'}</td><td>${esc(p.nome)}</td><td>${String(i.q).replace('.',',')} ${p.un}</td><td>${R(p.venda)}</td><td>${R(Math.round(p.venda*i.q))}</td></tr>`}).join('')+'<tr><td colspan="6">&nbsp;</td></tr>'.repeat(Math.max(0,12-carrinho.length));
  return `<div class="pdvcorpo">
  <section class="esq"><div class="visor">${!db.caixa?'CAIXA FECHADO':up?esc(up.nome):'CAIXA LIVRE'}</div>
    <div class="fita"><table><thead><tr><th>Item</th><th>Código</th><th>Descrição</th><th>Qtd</th><th>Unitário</th><th>Total</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <div class="rodape"><label class="caixinha codigo">Código de barras<input id="cod" list="lista" autocomplete="off" ${db.caixa?'':'disabled'}></label><datalist id="lista">${db.produtos.map(p=>`<option value="${esc(p.nome)}">`).join('')}</datalist>
    <div class="caixinha">Quantidade<b>${u?String(u.q).replace('.',','):'0'}</b></div><div class="caixinha">Unitário<b>${R(up?up.venda:0)}</b></div><div class="caixinha">Total do item<b>${R(up?Math.round(up.venda*u.q):0)}</b></div></div></section>
  <aside><div class="totalzao">TOTAL A PAGAR<b>${R(sub)}</b><small>${carrinho.length} item(ns)</small></div>
    <div class="teclado">${['7','8','9','4','5','6','1','2','3','0',',','*','⌫','Enter'].map(t=>`<button type="button" onclick="tecla('${t}')">${t}</button>`).join('')}</div>
    <div class="acoes">${db.caixa?acao('F3 Buscar produto','azul','buscar()')+acao('F6 Cancelar item','vermelho','tirarItem()')+acao('F8 Cancelar venda','laranja','anular()'):acao('Abrir caixa','azul','abrirCaixa()')}${acao('F4 Painel','cinza',"ir('Painel')")}${db.caixa?acao('F9 FINALIZAR VENDA','verde','finalizar()'):''}</div></aside></div>`;
},
Produtos(){return `<div class="linha"><h2 style="flex:1">Produtos</h2>${btn('Novo produto','editar()')}</div><input class="busca" placeholder="Buscar por nome, código ou categoria" oninput="filtrar(this.value)" style="width:100%"><div class="card">${tab(['Nome','Código','Compra','Venda','Margem','Estoque',''],db.produtos.map(p=>[esc(p.nome)+(p.categoria?`<br><small>${esc(p.categoria)}</small>`:''),esc(p.codigo)||'—',R(p.compra),R(p.venda),p.compra?Math.round((p.venda/p.compra-1)*100)+'%':'—',`<span class="${p.estoque<=p.minimo?'alerta':''}">${p.estoque} ${p.un}</span>`,btn('Editar',`editar(${p.id})`,1)+btn('Excluir',`excluir(${p.id})`,1)]))}</div>`},
Estoque(){return `<div class="linha"><h2 style="flex:1">Movimentações</h2>${btn('Lançar entrada ou saída','movEstoque()')}</div><div class="card">${tab(['Data','Produto','Tipo','Qtd','Motivo'],db.movs.slice(-200).reverse().map(m=>[quando(m.data),esc(m.nome),m.tipo,m.q,esc(m.motivo)]))}</div>`},
Vendas(){
  const top={};db.vendas.filter(v=>!v.cancelada).forEach(v=>v.itens.forEach(i=>top[i.nome]=(top[i.nome]||0)+i.q));
  return `<div class="linha"><h2 style="flex:1">Vendas</h2>${btn('Exportar CSV','csv()')}</div><div class="card">${tab(['Nº','Data','Pagamento','Total','Lucro',''],db.vendas.slice(-300).reverse().map(v=>[v.n,quando(v.data),v.forma,R(v.total),R(v.lucro),v.cancelada?'<span class="alerta">Cancelada</span>':btn('Cupom',`cupom(${v.n})`,1)+btn('Cancelar',`cancelar(${v.n})`,1)]))}</div>
  <div class="card"><h2>Mais vendidos</h2>${tab(['Produto','Quantidade'],Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([n,q])=>[esc(n),+q.toFixed(3)]))}</div>
  <div class="card"><h2>Fechamentos de caixa</h2>${tab(['Fechado em','Esperado','Contado','Diferença'],db.fechamentos.slice().reverse().map(f=>[quando(f.data),R(f.esperado),R(f.contado),R(f.contado-f.esperado)]))}</div>`;
},
Ajustes(){return `<h2>Ajustes</h2><div class="card">${btn('Mudar nome ou logo','negocio()')}<p></p>${chave('Permitir vender sem estoque','semEstoque',db.semEstoque)}<label class="container"><input type="checkbox" ${db.imprimir?'checked':''} onchange="db.imprimir=this.checked;salvar()"><span class="checkmark"></span>Imprimir cupom ao finalizar</label></div>
  <div class="card"><h2>Backup</h2><p>Os dados ficam só neste navegador. Baixe um backup todo dia.</p>${btn('Baixar backup',"baixar('backup-'+hoje()+'.json',JSON.stringify(db))")} <label class="campo">Restaurar backup<input type="file" accept=".json" onchange="restaurar(this.files[0])"></label></div>`}
};
function ir(p=pagina){
  pagina=p;
  document.body.classList.toggle('pdv',p=='Caixa');
  $('#nome').textContent=db.nome;document.title=db.nome||'Estoque e Caixa';
  $('#logo').hidden=!db.logo;if(db.logo)$('#logo').src=db.logo;
  $('#status').textContent=db.caixa?'Caixa aberto':'Caixa fechado';
  $('#menu').innerHTML=`<button class="value" onclick="ir('Caixa')">← Voltar ao caixa</button>`+Object.keys(telas).filter(t=>t!='Caixa').map(t=>`<button class="value ${t==p?'ativo':''}" onclick="ir('${t}')">${t}</button>`).join('');
  $('#tela').innerHTML=telas[p]();
  if($('#cod')){$('#cod').focus();const f=$('.fita');f.scrollTop=f.scrollHeight;$('#cod').onkeydown=e=>{if(e.key=='Enter')adicionar(e.target.value)}}
}
function filtrar(t){document.querySelectorAll('#tela tr').forEach((l,i)=>{if(i)l.hidden=!l.textContent.toLowerCase().includes(t.toLowerCase())})}

function editar(id){
  const p=prod(id)||{un:'un',estoque:0,minimo:5};
  const d$=c=>c==null?'':(c/100).toFixed(2).replace('.',',');
  modal(id?'Editar produto':'Novo produto',campo('Nome','nome',p.nome,'required')+campo('Código de barras (opcional)','codigo',p.codigo)+campo('Categoria','categoria',p.categoria)+campo('Fornecedor','fornecedor',p.fornecedor)+campo('Preço de compra','compra',d$(p.compra),'required')+campo('Valor de venda','venda',d$(p.venda),'required')+
  `<label class="campo">Unidade<select name="un">${['un','kg','L','cx','pct'].map(u=>`<option ${u==p.un?'selected':''}>${u}</option>`).join('')}</select></label>`+(id?'':campo('Estoque inicial','estoque',p.estoque))+campo('Estoque mínimo','minimo',p.minimo)+campo('Validade','validade',p.validade,'type="date"'),d=>{
    d.nome=d.nome.trim();d.codigo=d.codigo.trim();
    if(!d.nome||cent(d.venda)<=0){aviso('Informe nome e valor de venda');return false}
    if(db.produtos.some(x=>x.id!=id&&((d.codigo&&x.codigo==d.codigo)||x.nome.toLowerCase()==d.nome.toLowerCase()))){aviso('Nome ou código já cadastrado');return false}
    d.compra=cent(d.compra);d.venda=cent(d.venda);d.minimo=num(d.minimo);
    if(id)Object.assign(p,d);else{d.estoque=num(d.estoque);db.produtos.push({id:Date.now(),...d})}
  });
}
function excluir(id){if(carrinho.some(i=>i.id==id))return aviso('Produto está no carrinho');if(confirm('Excluir este produto?')){db.produtos=db.produtos.filter(p=>p.id!=id);salvar();ir()}}
function registrar(p,tipo,q,motivo){db.movs.push({data:Date.now(),nome:p.nome,tipo,q,motivo})}
function movEstoque(){
  if(!db.produtos.length)return aviso('Cadastre um produto primeiro');
  modal('Entrada ou saída',`<label class="campo">Produto<select name="id">${db.produtos.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select></label><label class="campo">Tipo<select name="tipo"><option>Entrada</option><option>Saída</option></select></label>`+campo('Quantidade','q','','required')+campo('Motivo (compra, perda, ajuste)','motivo'),d=>{
    const p=prod(d.id),q=num(d.q),novo=+(p.estoque+(d.tipo=='Entrada'?q:-q)).toFixed(3);
    if(q<=0||novo<0){aviso('Quantidade inválida');return false}
    p.estoque=novo;registrar(p,d.tipo,q,d.motivo);
  });
}

function abrirCaixa(){modal('Abrir caixa',campo('Fundo de troco (R$)','v','0'),d=>{db.caixa={inicio:Date.now(),fundo:cent(d.v),movs:0}})}
function dinheiroEsperado(){return db.caixa.fundo+db.caixa.movs+db.vendas.filter(v=>!v.cancelada&&v.forma=='Dinheiro'&&v.data>=db.caixa.inicio).reduce((s,v)=>s+v.total,0)}
function movCaixa(s){modal(s>0?'Suprimento':'Sangria',campo('Valor (R$)','v','','required'),d=>{const v=cent(d.v);if(v<=0||(s<0&&v>dinheiroEsperado())){aviso('Valor inválido');return false}db.caixa.movs+=s*v})}
function fecharCaixa(){
  if(carrinho.length)return aviso('Finalize ou limpe a venda antes');
  const e=dinheiroEsperado();
  modal('Fechar caixa',`<p>Dinheiro esperado na gaveta: <b>${R(e)}</b></p>`+campo('Dinheiro contado (R$)','v','','required'),d=>{db.fechamentos.push({data:Date.now(),esperado:e,contado:cent(d.v)});db.caixa=null});
}
function cabe(p,q){if(db.semEstoque||q<=p.estoque)return true;aviso(`Estoque de ${p.nome}: ${p.estoque} ${p.un}`);return false}
function adicionar(t){
  let q=1;const m=t.match(/^([\d.,]+)\*(.+)$/);if(m){q=num(m[1]);t=m[2]}
  t=t.trim().toLowerCase();if(!t)return;
  const p=db.produtos.find(p=>p.codigo.toLowerCase()==t||p.nome.toLowerCase()==t);
  if(!p||q<=0)return aviso('Produto não encontrado');
  const i=carrinho.find(i=>i.id==p.id),nq=+((i?i.q:0)+q).toFixed(3);
  if(!cabe(p,nq))return;
  i?i.q=nq:carrinho.push({id:p.id,q:nq});ultimo=p.id;ir();
}
function tecla(t){
  const c=$('#cod');if(c.disabled)return;
  if(t=='Enter')return adicionar(c.value);
  c.value=t=='⌫'?c.value.slice(0,-1):c.value+t;c.focus();
}
function buscar(){
  if(pagina!='Caixa'||!db.caixa||$('#modal').open)return;
  if(!db.produtos.length)return aviso('Cadastre produtos no Painel');
  modal('Buscar produto',`<label class="campo">Produto<select name="id">${db.produtos.map(p=>`<option value="${p.id}">${esc(p.nome)} — ${R(p.venda)}</option>`).join('')}</select></label>`+campo('Quantidade','q','1'),d=>{adicionar(d.q+'*'+prod(d.id).nome)},false,'Adicionar');
}
function tirarItem(){
  if(pagina!='Caixa'||!carrinho.length||$('#modal').open)return;
  modal('Cancelar item',campo('Número do item','n',carrinho.length,'required'),d=>{const n=num(d.n)-1;if(!carrinho[n]){aviso('Item não existe');return false}carrinho.splice(n,1)});
}
function anular(){if(pagina=='Caixa'&&carrinho.length&&!$('#modal').open&&confirm('Cancelar a venda inteira?')){carrinho=[];ir()}}
function finalizar(){
  if(pagina!='Caixa'||!db.caixa||!carrinho.length||$('#modal').open)return;
  const sub=carrinho.reduce((s,i)=>s+Math.round(prod(i.id).venda*i.q),0);
  const calc=d=>{const desc=Math.min(sub,Math.max(0,cent(d.desc))),total=sub-desc,rec=d.forma=='Dinheiro'&&d.rec?cent(d.rec):total;return{desc,total,rec,forma:d.forma}};
  modal('Pagamento',`<label class="campo">Forma<select name="forma"><option>Dinheiro</option><option>Pix</option><option>Débito</option><option>Crédito</option></select></label>`+campo('Desconto (R$)','desc','0')+campo('Valor recebido (R$)','rec')+'<div><div class="total" id="total"></div><p id="troco"></p></div>',d=>{
    const c=calc(d);if(c.rec<c.total){aviso('Valor recebido é menor que o total');return false}
    if(!carrinho.every(i=>cabe(prod(i.id),i.q)))return false;
    let custo=0;
    const itens=carrinho.map(i=>{const p=prod(i.id);p.estoque=+(p.estoque-i.q).toFixed(3);custo+=Math.round(p.compra*i.q);registrar(p,'Venda',i.q,'Venda '+db.seq);return{id:p.id,nome:p.nome,q:i.q,preco:p.venda}});
    const v={n:db.seq++,data:Date.now(),itens,...c,lucro:c.total-custo};
    db.vendas.push(v);carrinho=[];aviso('Venda concluída. Troco: '+R(c.rec-c.total));
    if(db.imprimir)setTimeout(()=>cupom(v.n),100);
  },false,'Confirmar venda');
  const f=$('#modal form'),ver=()=>{const c=calc(Object.fromEntries(new FormData(f)));$('#total').textContent=R(c.total);$('#troco').textContent=c.rec<c.total?'Falta '+R(c.total-c.rec):'Troco: '+R(c.rec-c.total)};
  f.oninput=ver;ver();f.rec.focus();
}
function cupom(n){
  const v=db.vendas.find(v=>v.n==n);
  $('#cupom').textContent=`${db.nome}\nCUPOM NÃO FISCAL nº ${v.n}\n${quando(v.data)}\n------------------------------\n${v.itens.map(i=>`${i.nome}\n  ${i.q} x ${R(i.preco)} = ${R(Math.round(i.preco*i.q))}`).join('\n')}\n------------------------------\nDesconto: ${R(v.desc)}\nTOTAL: ${R(v.total)}\n${v.forma}: ${R(v.rec)}\nTroco: ${R(v.rec-v.total)}\n\nObrigado pela preferência!`;
  print();
}
function cancelar(n){
  if(!confirm('Cancelar esta venda e devolver os itens ao estoque?'))return;
  const v=db.vendas.find(v=>v.n==n);v.cancelada=true;
  v.itens.forEach(i=>{const p=prod(i.id);if(p){p.estoque=+(p.estoque+i.q).toFixed(3);registrar(p,'Estorno',i.q,'Venda '+n)}});
  salvar();ir();
}
function baixar(nome,txt){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt]));a.download=nome;a.click()}
function csv(){const f=c=>(c/100).toFixed(2).replace('.',',');baixar('vendas.csv','\ufeffNumero;Data;Pagamento;Total;Lucro;Cancelada\n'+db.vendas.map(v=>[v.n,quando(v.data).replace(',',''),v.forma,f(v.total),f(v.lucro),v.cancelada?'sim':'não'].join(';')).join('\n'))}
async function restaurar(arq){
  try{const d=JSON.parse(await arq.text());if(!Array.isArray(d.produtos)||!Array.isArray(d.vendas))throw 0;
    if(confirm('Substituir todos os dados atuais pelo backup?')){db=d;carrinho=[];salvar();tema();ir()}}
  catch(e){aviso('Arquivo de backup inválido')}
}
function tema(){$('#tema').checked=db.escuro;document.body.classList.toggle('dark',db.escuro)}
$('#tema').onchange=e=>{db.escuro=e.target.checked;salvar();tema()};
onkeydown=e=>{if(e.key=='F9'){e.preventDefault();finalizar()}if(e.key=='F2'){e.preventDefault();if(!$('#modal').open)ir('Caixa')}if(e.key=='F4'&&!$('#modal').open){e.preventDefault();ir('Painel')}if(e.key=='F3'){e.preventDefault();buscar()}if(e.key=='F6'){e.preventDefault();tirarItem()}if(e.key=='F8'){e.preventDefault();anular()}};
tema();ir();
setTimeout(()=>{$('#load').hidden=true;if(!db.nome)negocio(true)},900);
