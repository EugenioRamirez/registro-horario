'use strict';

// Los permisos se verifican en cada petición y la ruta del documento procede de la base de datos.
function makeExpenseAnalysisHandler({lookupUser,isManager,lookupNote,readReceipt,analyze}) {
 return async function(request,context) {
  const reply=(status,message)=>({status,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'},jsonBody:{error:message}});
  const auth=request.headers.get('authorization')||'';
  if(!/^Bearer [A-Za-z0-9._~-]+$/.test(auth))return reply(401,'Inicia sesión.');
  const token=auth.slice(7),id=request.params.id||'';
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply(404,'Nota no encontrada.');
  try {
   const user=await lookupUser(token),email=user?.email?.toLowerCase();
   if(!email?.endsWith('@xpecializa.com')||user.app_metadata?.provider!=='azure')return reply(401,'La sesión no es válida.');
   if(!await isManager(token,email))return reply(403,'No tienes acceso a esta revisión.');
   const note=await lookupNote(token,id);
   if(!note||!/^[-0-9a-f]{36}\/[-0-9a-f]{36}\/[-0-9a-f]{36}\.pdf$/i.test(note.justificante_path||'')||note.justificante_path.split('/')[1].toLowerCase()!==id.toLowerCase())return reply(404,'Justificante no encontrado.');
   const bytes=await readReceipt(token,note.justificante_path);
   if(!bytes||bytes.length>15*1024*1024||bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Invalid PDF');
   const result=await analyze(bytes);
   return {status:200,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},jsonBody:result};
  } catch(e) {context.error('No se pudo analizar el justificante.',e?.name||'Error');return reply(503,'No se ha podido analizar el justificante. Vuelve a intentarlo.');}
 };
}
module.exports={makeExpenseAnalysisHandler};
