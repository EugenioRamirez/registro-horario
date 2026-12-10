'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({document:{addEventListener(){}},Intl,console});vm.runInContext(fs.readFileSync('gastos-revision.js','utf8'),ctx);
test('lee totales de justificantes y descarta importes de IVA',()=>{let x=ctx.revisionExtract('Total EUR 34.10\nUAT amount: 0.95\nBalance Due 0.00');assert.equal(x.cents,3410);assert.equal(x.ambiguous,false);});
test('advierte varios totales incompatibles y nunca inventa un importe',()=>{let x=ctx.revisionExtract('Total €12.30\nTotaal €19.45');assert.equal(x.cents,null);assert.equal(x.ambiguous,true);});
test('marca como inferido el importe que el OCR lee sin separador',()=>{let x=ctx.revisionExtract('Importe total a pagar 2295€');assert.equal(x.cents,2295);assert.equal(x.inferred,true);});
test('reconoce referencias parecidas para avisar de posibles duplicados',()=>{let a=ctx.revisionExtract('Order Reference: OrCOGbGjXgT2RoNXvKYgD\nTotal: €27.00');let b=ctx.revisionExtract('Order Reference\nORCOGBGJXQT2RONXVKYQD\nDAT TOTAL\n03 Dec 2026, 19:41 €27');assert.equal(ctx.revisionSimilarReference(a.reference,b.reference),true);assert.equal(b.cents,2700);});
test('no inventa el último decimal cuando un ticket está cortado',()=>{let x=ctx.revisionExtract('AMOUNT :\n9,9 ER');assert.equal(x.cents,null);});
