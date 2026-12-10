'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {makeExpenseAnalysisHandler}=require('../src/gastos-analisis');
const id='b6e8f7a1-97d0-4d33-b69a-14219978dc89';
const path=`${id}/${id}/${id}.pdf`, user={email:'admin@xpecializa.com',app_metadata:{provider:'azure'}};
const req=(token='ok',value=id)=>({headers:new Headers(token?{authorization:'Bearer '+token}:{}),params:{id:value}});
const context={error(){}};
function setup(overrides={}){return makeExpenseAnalysisHandler({lookupUser:async()=>user,isManager:async()=>true,lookupNote:async()=>({justificante_path:path}),readReceipt:async()=>Buffer.from('%PDF-1.7'),analyze:async()=>({receipts:[]}),...overrides});}
test('solo un gestor autenticado puede analizar un justificante de una nota autorizada',async()=>{let calls=0;const h=setup({readReceipt:async(token,p)=>{calls++;assert.equal(token,'ok');assert.equal(p,path);return Buffer.from('%PDF-1.7')}});assert.equal((await h(req(),context)).status,200);assert.equal(calls,1);});
test('rechaza acceso de empleados, credenciales incorrectas y rutas proporcionadas indebidamente',async()=>{let calls=0;const never=async()=>{calls++;return Buffer.from('%PDF-')};assert.equal((await setup({isManager:async()=>false,readReceipt:never})(req(),context)).status,403);assert.equal((await setup({lookupUser:async()=>({...user,app_metadata:{provider:'email'}}),readReceipt:never})(req(),context)).status,401);assert.equal((await setup({lookupNote:async()=>({justificante_path:'../ajeno.pdf'}),readReceipt:never})(req(),context)).status,404);assert.equal((await setup({readReceipt:never})(req(''),context)).status,401);assert.equal(calls,0);});
test('no envía al analizador documentos ajenos o que no son PDF',async()=>{let calls=0;const analyze=async()=>{calls++};assert.equal((await setup({lookupNote:async()=>null,analyze})(req(),context)).status,404);assert.equal((await setup({readReceipt:async()=>Buffer.from('html'),analyze})(req(),context)).status,503);assert.equal(calls,0);});
