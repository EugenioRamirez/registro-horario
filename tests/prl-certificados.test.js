'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.classList={add(){}};this.textContent='';this.files=[];}
 append(...children){this.children.push(...children);}
 replaceChildren(){this.children=[];}
 setAttribute(key,value){this[key]=value;}
 addEventListener(type,fn){this.events[type]=fn;}
}
function fixture(rows,opts={}) {
 const calls=[],opened=[];
 const auth={
  from(){return {select(){return {eq(field,email){calls.push(['query',email]);return {order:async()=>opts.queryError?{error:new Error('db')}:{data:rows,error:null}};}};}};},
  rpc:async(name,args)=>{calls.push(['rpc',name,args]);return {error:null};},
  storage:{from(){return {download:async path=>{calls.push(['download',path]);return opts.downloadError?{error:new Error('forbidden')}:{data:new Blob(['%PDF-1.4']),error:null};},upload:async path=>{calls.push(['upload',path]);return {error:null};}};}}
 };
 const window={open(){const v={closed:false,location:{replace(url){v.url=url}},close(){v.closed=true}};opened.push(v);return v;}};
 const context={document:{createElement:t=>new Element(t)},portalAuth:auth,window,URL:{createObjectURL:()=> 'blob:example',revokeObjectURL(){}},Blob,TextDecoder,crypto:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'},setTimeout(){}};
 vm.runInNewContext(fs.readFileSync('prl-certificados.js','utf8'),context);return {render:context.prlRender,calls,opened};
}
test('la ficha personal filtra por empleado y no ofrece carga',async()=>{const f=fixture([{titulo:'Certificado',ruta:'x.pdf'}]),root=new Element('root');await f.render(root,'persona@xpecializa.com',false);assert.deepEqual(f.calls,[['query','persona@xpecializa.com']]);assert.equal(root.children.length,2);assert.equal(root.children[1].children[0].children[1].textContent,'Ver certificado ↗');});
test('un fallo de lectura no presenta documentos ni formulario',async()=>{const f=fixture([],{queryError:true}),root=new Element('root');await f.render(root,'persona@xpecializa.com',true);assert.match(root.children[0].textContent,/No se han podido cargar/);assert.equal(root.children.length,2);});
test('administración rechaza un archivo que no sea PDF antes de subir',async()=>{const f=fixture([]),root=new Element('root');await f.render(root,'persona@xpecializa.com',true);const form=root.children[2],input=form.children[0].children[0];input.files=[new Blob(['NO-PDF'])];await form.events.submit({preventDefault(){}});assert.match(root.children[0].textContent,/PDF válido/);assert.equal(f.calls.some(c=>c[0]==='upload'),false);});
test('un documento sin permiso no permanece abierto',async()=>{const f=fixture([{titulo:'Certificado',ruta:'x.pdf'}],{downloadError:true}),root=new Element('root');await f.render(root,'persona@xpecializa.com',false);await root.children[1].children[0].children[1].events.click({preventDefault(){}});assert.equal(f.opened[0].closed,true);assert.match(root.children[0].textContent,/No se ha podido abrir/);});
