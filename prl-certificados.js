'use strict';

const PRL_API_URL='https://xp-nominas-api-cfghh3dxdca2agh8.westeurope-01.azurewebsites.net';
async function prlToken(){const {data:{session}}=await portalAuth.auth.getSession();if(!session?.access_token)throw Error('Sesión no disponible');return session.access_token;}
async function prlSend(body){const token=await prlToken(),r=await fetch(PRL_API_URL+'/api/prl',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});if(!r.ok)throw Error('No se ha podido guardar el certificado.');}
async function prlBase64(file){const bytes=new Uint8Array(await file.arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s);}
async function prlRender(container, email, manager) {
  container.replaceChildren();
  const status=document.createElement('p'); status.className='vac-hint'; status.setAttribute('role','status'); status.textContent='Cargando certificados…';
  const list=document.createElement('div'); list.className='prl-list'; container.classList.add('prl-content'); container.append(status,list);
  try {
    const {data,error}=await portalAuth.from('prl_certificados').select('id,titulo,ruta,azure_key,creado_en').eq('empleado',email).order('creado_en',{ascending:false});
    if(error) throw error;
    status.textContent=data.length?'':'No hay certificados disponibles.';
    for(const cert of data){
      const row=document.createElement('div'), title=document.createElement('span'), link=document.createElement('a'); row.className='prl-document'; title.textContent=cert.titulo; link.href='#'; link.className='nomina-link'; link.textContent='Ver certificado ↗'; link.setAttribute('aria-label','Abrir '+cert.titulo+' en una pestaña nueva');
      link.addEventListener('click',async event=>{event.preventDefault();const viewer=window.open('about:blank','_blank');if(!viewer){status.textContent='Permite las ventanas emergentes para abrir el certificado.';return;}viewer.opener=null;try{let pdf;if(cert.azure_key){const r=await fetch(PRL_API_URL+'/api/prl/'+encodeURIComponent(cert.id),{headers:{Authorization:'Bearer '+await prlToken()},cache:'no-store'});if(!r.ok||!(r.headers.get('content-type')||'').includes('application/pdf'))throw Error('PDF no disponible');pdf=await r.blob();}else{const result=await portalAuth.storage.from('prl-certificados').download(cert.ruta);if(result.error)throw result.error;pdf=result.data;}const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));viewer.location.replace(url);setTimeout(()=>URL.revokeObjectURL(url),600000);}catch(e){viewer.close();status.textContent='No se ha podido abrir el certificado.';}});
      row.append(title,link);list.append(row);
      if(manager&&!cert.azure_key){const migrate=document.createElement('button');migrate.type='button';migrate.className='vac-btn vac-secondary';migrate.textContent='Pasar a Azure';row.append(migrate);migrate.addEventListener('click',async()=>{migrate.disabled=true;status.textContent='Migrando certificado…';try{await prlSend({id:cert.id});await prlRender(container,email,true);}catch(e){status.textContent='No se ha podido migrar el certificado.';migrate.disabled=false;}});}
    }
    if(manager){
      const form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button');
      form.className='prl-upload'; label.textContent='Añadir certificado en PDF';input.type='file';input.accept='application/pdf,.pdf';input.required=true;label.append(input);button.type='submit';button.className='vac-btn vac-secondary';button.textContent='Guardar certificado';form.append(label,button);container.append(form);
      form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;status.textContent='Guardando certificado…';try{const file=input.files[0];if(!file||file.size<5||file.size>15728640||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw Error('Selecciona un PDF válido de hasta 15 MB.');await prlSend({empleado:email,pdf:await prlBase64(file)});await prlRender(container,email,true);}catch(e){status.textContent=e.message==='Selecciona un PDF válido de hasta 15 MB.'?e.message:'No se ha podido guardar el certificado. Contacta con soporte.';}finally{button.disabled=false;}});
    }
  } catch(e){status.textContent='No se han podido cargar los certificados.';}
}
