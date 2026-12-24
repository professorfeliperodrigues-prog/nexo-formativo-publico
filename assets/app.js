"use strict";
const el = (id)=>document.getElementById(id);
const state = { all:[],filtered:[],count:12,query:'',area:'',orgao:'',situacao:'',sort:'id' };
const esc=(s)=>String(s??'');
const normalize=(s)=>esc(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
function child(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=esc(txt);return n;}
function safeUrl(raw){try{const u=new URL(raw);return u.protocol==='https:' && !['drive.google.com','docs.google.com'].includes(u.hostname)?u.href:null;}catch{return null;}}
function unique(xs){return [...new Set(xs.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
function populate(id,values){const s=el(id);for(const v of values){const o=document.createElement('option');o.value=v;o.textContent=v;s.append(o);}}
function statusGroup(value){const s=normalize(value);if(/revogacao prevista|revogacao programada/.test(s))return 'Revogação futura indicada';if(/^(revogada|historico|revogacao mantida|revogacao identificada)/.test(s))return 'Histórico ou revogação indicada';if(/^(vigente|vigencia|em vigor)/.test(s))return 'Vigência indicada';if(/^(ato modificador|alterad|ato retificador)/.test(s))return 'Alteração ou retificação';return 'Outras referências — conferir';}
function match(r){const haystack=normalize([r.id,r.titulo,r.emissor,r.sintese,r.dispositivos,r.situacao,r.recorte,...r.areas].join(' '));return(!state.query||normalize(state.query).trim().split(/\s+/).every(term=>haystack.includes(term)))&&(!state.area||r.areas.includes(state.area))&&(!state.orgao||r.emissor===state.orgao)&&(!state.situacao||statusGroup(r.situacao)===state.situacao);}
function sortRows(a,b){if(state.sort==='titulo')return a.titulo.localeCompare(b.titulo,'pt-BR');if(state.sort==='data'){
  const d=(r)=>{const m=esc(r.data).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:'0000';};
  return d(b).localeCompare(d(a))||a.id.localeCompare(b.id);
}return Number(a.id.split('-')[1])-Number(b.id.split('-')[1]);}
function addDetail(container,label,value){if(!value)return;container.append(child('strong','',label),child('p','',value));}
function createCard(r){
 const article=child('article','norm-card');const top=child('div','norm-head');top.append(child('span','norm-id',r.id),child('span','norm-date',r.data||'Data não informada'));article.append(top);
 article.append(child('h3','',r.titulo),child('div','norm-issuer',[r.emissor,r.situacao].filter(Boolean).join(' · ')));
 if(r.sintese)article.append(child('p','',r.sintese));
 const tags=child('div','tags');for(const a of r.areas.slice(0,5))tags.append(child('span','tag',a));if(r.areas.length>5)tags.append(child('span','tag',`+${r.areas.length-5} áreas`));article.append(tags);
 const actions=child('div','norm-actions');const url=safeUrl(r.url);
 if(url){const link=child('a','official-link','Consultar documento de origem ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',`Consultar fonte de ${r.titulo} em nova aba`);actions.append(link);}else{actions.append(child('span','missing-link','Endereço de origem indisponível nesta prévia'));}
 if(r.pdf && /^documentos\/VM-\d+-[a-f0-9]{16}\.pdf$/.test(r.pdf)){const link=child('a','official-link','Consultar PDF preservado ↗');link.href=r.pdf;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}
 const more=child('details','details');const summary=child('summary','','Ver informações adicionais');more.append(summary);const body=child('div','details-body');addDetail(body,'Incidência e dispositivos',r.dispositivos);addDetail(body,'Ressalvas e alterações',r.ressalvas);addDetail(body,'Recorte temporal',r.recorte);addDetail(body,'Consulta documental registrada',r.consulta);more.append(body);actions.append(more);article.append(actions);
 return article;
}
function refresh(){state.filtered=state.all.filter(match).sort(sortRows);state.count=12;render();}
function render(){const root=el('results');root.replaceChildren();const rows=state.filtered.slice(0,state.count);for(const r of rows)root.append(createCard(r));if(!rows.length){const empty=child('div','empty');empty.append(child('strong','','Nenhuma referência encontrada.'),child('span','','Altere os filtros ou tente outra expressão de pesquisa.'));root.append(empty);}
 el('result-count').textContent=`${state.filtered.length} ${state.filtered.length===1?'referência encontrada':'referências encontradas'}`;
 el('page-summary').textContent=`Exibindo ${rows.length} de ${state.filtered.length}`;
 el('more').hidden=state.count>=state.filtered.length;
}
function renderAreas(){const root=el('area-grid');root.replaceChildren();for(const area of unique(state.all.flatMap(r=>r.areas))){const b=child('button','area-card');b.type='button';const count=state.all.filter(r=>r.areas.includes(area)).length;b.append(child('strong','',area),child('span','',count+' referências · Consultar →'));b.addEventListener('click',()=>{el('filters').reset();Object.assign(state,{query:'',area,orgao:'',situacao:'',sort:'id'});el('area').value=area;el('sort').value='id';refresh();el('acervo').scrollIntoView();el('search').focus({preventScroll:true});});root.append(b);}}
async function load(){
 try{
  const response=await fetch('./data/normas-publicas.json',{cache:'no-store'});if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const data=await response.json();if(!Array.isArray(data.fichas)||data.total!==data.fichas.length)throw new Error('Catálogo incompleto');
  state.all=data.fichas;el('update-total').textContent=String(data.total);el('update-date').textContent=/^\d{4}-\d{2}-\d{2}$/.test(data.geradoEm)?data.geradoEm.split('-').reverse().join('/'):'Não informada';el('update-status').textContent='Extrato carregado. Sincronização automática do portal ainda não habilitada.';populate('area',unique(data.areas||state.all.flatMap(r=>r.areas)));populate('orgao',unique(state.all.map(r=>r.emissor)));populate('situacao',unique(state.all.map(r=>statusGroup(r.situacao))));
  el('counter-hero').querySelector('strong').textContent=String(state.all.length);renderAreas();refresh();
 }catch(e){el('results').replaceChildren(child('div','error','Não foi possível carregar o catálogo. A versão estática precisa ser aberta por um servidor HTTP (como GitHub Pages), não diretamente como arquivo local.'));el('result-count').textContent='Acervo indisponível';el('update-status').textContent='Não foi possível verificar o extrato.';console.error('Nexo: catálogo indisponível',e);}
}
el('filters').addEventListener('submit',(e)=>e.preventDefault());
el('search').addEventListener('input',(e)=>{state.query=e.target.value;refresh();});
el('area').addEventListener('change',(e)=>{state.area=e.target.value;refresh();});
el('orgao').addEventListener('change',(e)=>{state.orgao=e.target.value;refresh();});
el('situacao').addEventListener('change',(e)=>{state.situacao=e.target.value;refresh();});
el('sort').addEventListener('change',(e)=>{state.sort=e.target.value;refresh();});
el('reset').addEventListener('click',()=>{el('filters').reset();state.query='';state.area='';state.orgao='';state.situacao='';state.sort='id';el('sort').value='id';refresh();el('search').focus();});
el('more').addEventListener('click',()=>{state.count+=12;render();});
load();