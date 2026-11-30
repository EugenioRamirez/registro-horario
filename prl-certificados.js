'use strict';

async function prlRender(container, email, manager) {
  container.replaceChildren();
  const status=document.createElement('p'); status.className='vac-hint'; status.setAttribute('role','status'); status.textContent='Cargando certificados…';
  const list=document.createElement('div'); list.className='prl-list'; container.classList.add('prl-content'); container.append(status,list);
  try {
    const {data,error}=await portalAuth.from('prl_certificados').select('id,titulo,ruta,creado_en').eq('empleado',email).order('creado_en',{ascending:false});
    if(error) throw error;
    status.textContent=data.length?'':'No hay certificados disponibles.';
    for(const cert of data){
      const row=document.createElement('div'), title=document.createElement('span'), link=document.createElement('a'); row.className='prl-document'; title.textContent=cert.titulo; link.href='#'; link.className='nomina-link'; link.textContent='Ver certificado ↗'; link.setAttribute('aria-label','Abrir '+cert.titulo+' en una pestaña nueva');
      link.addEventListener('click',async event=>{event.preventDefault();const viewer=window.open('about:blank','_blank');if(!viewer){status.textContent='Permite las ventanas emergentes para abrir el certificado.';return;}viewer.opener=null;try{const {data:pdf,error:downloadError}=await portalAuth.storage.from('prl-certificados').download(cert.ruta);if(downloadError)throw downloadError;const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));viewer.location.replace(url);setTimeout(()=>URL.revokeObjectURL(url),600000);}catch(e){viewer.close();status.textContent='No se ha podido abrir el certificado.';}});
      row.append(title,link);list.append(row);
    }
    if(manager){
      const form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button');
      form.className='prl-upload'; label.textContent='Añadir certificado en PDF';input.type='file';input.accept='application/pdf,.pdf';input.required=true;label.append(input);button.type='submit';button.className='vac-btn vac-secondary';button.textContent='Guardar certificado';form.append(label,button);container.append(form);
      form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;status.textContent='Guardando certificado…';try{const file=input.files[0];if(!file||file.size<5||file.size>15728640||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw Error('Selecciona un PDF válido de hasta 15 MB.');const ruta=crypto.randomUUID()+'.pdf';const {error:upError}=await portalAuth.storage.from('prl-certificados').upload(ruta,file,{contentType:'application/pdf',upsert:false,cacheControl:'0'});if(upError)throw upError;const {error:recordError}=await portalAuth.rpc('prl_registrar',{p_empleado:email,p_ruta:ruta});if(recordError)throw recordError;await prlRender(container,email,true);}catch(e){status.textContent=e.message==='Selecciona un PDF válido de hasta 15 MB.'?e.message:'No se ha podido guardar el certificado. Contacta con soporte.';}finally{button.disabled=false;}});
    }
  } catch(e){status.textContent='No se han podido cargar los certificados.';}
}
