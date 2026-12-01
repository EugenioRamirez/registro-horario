'use strict';
const nominaEl=id=>document.getElementById(id);
const nominaMeses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const NOMINAS_API_URL='https://xp-nominas-api-cfghh3dxdca2agh8.westeurope-01.azurewebsites.net';
let nominaGeneration=0;
function nominaPeriodos(rows,alta){
 const m=/^(\d{4})-(\d{2})-\d{2}$/.exec(alta||'');
 const inicio=m?Number(m[1])*12+Number(m[2]):null;
 return rows.filter(r=>Number.isInteger(Number(r.ano))&&Number(r.mes)>=1&&Number(r.mes)<=12&&(inicio===null||Number(r.ano)*12+Number(r.mes)>=inicio)).sort((a,b)=>b.ano-a.ano||b.mes-a.mes);
}
async function cargarNominas(){
 const list=nominaEl('nominas-list'),message=nominaEl('nominas-message'),generation=++nominaGeneration;list.replaceChildren();message.textContent='Cargando tus nóminas…';
 try{
  const {data:{session},error}=await portalAuth.auth.getSession();if(error||!session?.user?.email)throw Error('Sesión no disponible');
  const email=session.user.email.toLowerCase();
  const [documents,profile]=await Promise.all([
   portalAuth.from('nominas_documentos').select('id,ano,mes').eq('empleado',email).order('ano',{ascending:false}).order('mes',{ascending:false}),
   portalAuth.from('empleados_fichas').select('fecha_alta').eq('email',email).maybeSingle()
  ]);
  if(generation!==nominaGeneration)return;if(documents.error||profile.error)throw Error('Consulta no disponible');
  message.textContent='';renderNominas(list,documents.data||[],profile.data?.fecha_alta,message,false);
 }catch(e){if(generation===nominaGeneration)message.textContent='No se han podido cargar tus nóminas.';}
}
function renderNominas(container,records,alta,message,admin=false){
 const rows=nominaPeriodos(records,alta);container.replaceChildren();
 if(!rows.length){message.textContent='No hay nóminas disponibles.';return;}
 const years=[...new Set(rows.map(r=>Number(r.ano)))], latest=rows[0];let year=years[0];
 const root=document.createElement('div');root.className='payroll-view';container.append(root);
 const hero=document.createElement('section');hero.className='payroll-hero';
 const heroText=document.createElement('div');heroText.className='payroll-hero-copy';
 const kicker=document.createElement('span');kicker.className='payroll-kicker';kicker.textContent='ÚLTIMA NÓMINA DISPONIBLE';
 const title=document.createElement('h2');title.textContent=(admin?'Nómina de ':'Tu nómina de ')+nominaMeses[latest.mes-1].toLowerCase()+' '+latest.ano;
 const desc=document.createElement('p');desc.textContent='Disponible para consultar o descargar.';
 const heroActions=document.createElement('div');heroActions.className='payroll-hero-actions';
 heroActions.append(nominaAction(latest,'view',message,true),nominaAction(latest,'download',message,true));heroText.append(kicker,title,desc,heroActions);
 const art=document.createElement('div');art.className='payroll-art';art.setAttribute('aria-hidden','true');art.innerHTML='<div class="payroll-paper"><span>XP</span><strong>PDF</strong><i></i><i></i><i></i></div>';
 hero.append(heroText,art);root.append(hero);
 const section=document.createElement('section');section.className='payroll-history';
 const top=document.createElement('div');top.className='payroll-history-head';const heading=document.createElement('h2');heading.textContent=admin?'Nóminas por mes':'Tus nóminas';
 const yearLabel=document.createElement('label');yearLabel.className='payroll-year';yearLabel.textContent='Año ';const selector=document.createElement('select');selector.setAttribute('aria-label','Año de las nóminas');for(const y of years){const o=document.createElement('option');o.value=y;o.textContent=y;selector.append(o);}yearLabel.append(selector);top.append(heading,yearLabel);
 const timeline=document.createElement('div');timeline.className='payroll-timeline';timeline.setAttribute('aria-label','Disponibilidad de nóminas por mes');
 const legend=document.createElement('p');legend.className='payroll-legend';legend.textContent='Meses en gris: nómina no disponible';const grid=document.createElement('div');grid.className='payroll-grid';section.append(top,timeline,legend,grid);root.append(section);
 function draw(){
  year=Number(selector.value);timeline.replaceChildren();grid.replaceChildren();const annual=rows.filter(r=>Number(r.ano)===year);const date=/^(\d{4})-(\d{2})-\d{2}$/.exec(alta||'');const first=date&&Number(date[1])===year?Number(date[2]):date&&Number(date[1])>year?13:1;
  const have=new Set(annual.map(r=>Number(r.mes)));for(let m=first;m<=12;m++){if(!date&&!have.has(m))continue;const span=document.createElement('div');span.className='payroll-tick'+(have.has(m)?' available':' missing');const circle=document.createElement('span');circle.textContent=String(m);const label=document.createElement('small');label.textContent=nominaMeses[m-1].slice(0,3);span.append(circle,label);span.setAttribute('aria-label',nominaMeses[m-1]+': '+(have.has(m)?'disponible':'no disponible'));timeline.append(span);}
  for(const row of annual){const card=document.createElement('article');card.className='payroll-card'+(row.id===latest.id?' latest':'');const head=document.createElement('div');head.className='payroll-card-head';const abbr=document.createElement('strong');abbr.textContent=nominaMeses[row.mes-1].slice(0,3).toUpperCase();head.append(abbr);if(row.id===latest.id){const badge=document.createElement('span');badge.className='payroll-badge';badge.textContent='ÚLTIMA';head.append(badge);}const name=document.createElement('p');name.textContent=nominaMeses[row.mes-1]+' '+row.ano;const actions=document.createElement('div');actions.className='payroll-actions';actions.append(nominaAction(row,'view',message),nominaAction(row,'download',message));card.append(head,name,actions);grid.append(card);}
 }
 selector.addEventListener('change',draw);draw();
}
function nominaAction(row,action,message,hero=false){const button=document.createElement('button');button.type='button';button.className='payroll-action '+(action==='view'?'view':'download');const period=nominaMeses[row.mes-1]+' '+row.ano;button.setAttribute('aria-label',(action==='view'?'Abrir nómina de ':'Descargar nómina de ')+period+(action==='view'?' en una pestaña nueva':''));button.innerHTML=action==='view'?'<span aria-hidden="true">◉</span> Ver nómina':'<span aria-hidden="true">↓</span> Descargar PDF';if(!hero)button.innerHTML=action==='view'?'<span aria-hidden="true">◉</span> Ver':'<span aria-hidden="true">↓</span> Descargar';button.addEventListener('click',()=>action==='view'?abrirNomina(row.id,button,message):descargarNomina(row.id,button,message,period));return button;}
async function nominaPdf(id){const {data:{session}}=await portalAuth.auth.getSession();if(!session?.access_token)throw Error('Sesión no disponible');const res=await fetch(NOMINAS_API_URL+'/api/nominas/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});if(!res.ok||!(res.headers.get('content-type')||'').includes('application/pdf'))throw Error('Documento no disponible');return res.blob();}
async function abrirNomina(id,link,message=nominaEl('nominas-message')){const viewer=window.open('about:blank','_blank');if(!viewer){message.textContent='Permite las ventanas emergentes para abrir la nómina.';return;}viewer.opener=null;link.setAttribute('aria-busy','true');message.textContent='';try{const blob=await nominaPdf(id),local=URL.createObjectURL(blob);viewer.location.replace(local);if(typeof portalAuditar==='function')portalAuditar('Nómina abierta','Nóminas');setTimeout(()=>URL.revokeObjectURL(local),600000);}catch(e){viewer.close();message.textContent='No se ha podido abrir la nómina. Vuelve a intentarlo o contacta con administración.';}finally{link.removeAttribute('aria-busy');}}
async function descargarNomina(id,button,message,period){button.disabled=true;message.textContent='';try{const blob=await nominaPdf(id),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Nomina-'+period.replace(/\s+/g,'-')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);if(typeof portalAuditar==='function')portalAuditar('Nómina abierta','Nóminas');}catch(e){message.textContent='No se ha podido descargar la nómina. Vuelve a intentarlo o contacta con administración.';}finally{button.disabled=false;}}
