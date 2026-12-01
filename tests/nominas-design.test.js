'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('nominas.js','utf8'),context);
test('la fecha de alta limita los periodos sin ocultar el mes de incorporación',()=>{const rows=[{id:'previo',ano:2025,mes:12},{id:'antes',ano:2026,mes:8},{id:'alta',ano:2026,mes:9},{id:'siguiente',ano:2027,mes:1}];const result=context.nominaPeriodos(rows,'2026-09-14');assert.deepEqual(Array.from(result,r=>r.id),['siguiente','alta']);});
test('sin fecha de alta conserva documentos existentes y ordena del más reciente',()=>{const rows=[{id:'a',ano:2026,mes:1},{id:'b',ano:2026,mes:11}];assert.deepEqual(Array.from(context.nominaPeriodos(rows,null),r=>r.id),['b','a']);});
