'use strict';

function makeDocumentAnalyzer({endpoint,credential,fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms))}) {
 const base=new URL(endpoint);
 if(base.protocol!=='https:'||!base.hostname.endsWith('.cognitiveservices.azure.com'))throw Error('Invalid Document Intelligence endpoint');
 return async function(bytes) {
  const token=await credential.getToken('https://cognitiveservices.azure.com/.default');
  if(!token?.token)throw Error('Document Intelligence authentication failed');
  const headers={Authorization:'Bearer '+token.token};
  const start=await fetcher(new URL('/documentintelligence/documentModels/prebuilt-receipt:analyze?api-version=2024-11-30',base),{method:'POST',headers:{...headers,'Content-Type':'application/pdf'},body:bytes,signal:AbortSignal.timeout(60000)});
  if(start.status!==202)throw Error('Document analysis unavailable');
  const location=new URL(start.headers.get('operation-location')||'',base);
  if(location.origin!==base.origin||!location.pathname.startsWith('/documentintelligence/'))throw Error('Invalid analysis result location');
  let result;
  for(let i=0;i<60;i++){
   await sleep(2000);
   const response=await fetcher(location,{headers,signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error('Document analysis unavailable');
   result=await response.json();
   if(result.status==='succeeded')break;
   if(result.status==='failed'||result.status==='canceled')throw Error('Document analysis failed');
  }
  if(result?.status!=='succeeded')throw Error('Document analysis timed out');
  const analysis=result.analyzeResult||{},pages=analysis.pages||[],documents=analysis.documents||[];
  return {pageCount:pages.length,receipts:documents.map(doc=>({
   pages:[...new Set((doc.boundingRegions||[]).map(r=>r.pageNumber).filter(Number.isInteger))],
   total:doc.fields?.Total?.valueCurrency?.amount??doc.fields?.Total?.valueNumber??null,
   currency:doc.fields?.Total?.valueCurrency?.currencyCode??null,
   confidence:doc.fields?.Total?.confidence??null,
   merchant:doc.fields?.MerchantName?.valueString??null,
   date:doc.fields?.TransactionDate?.valueDate??null,
   receiptId:doc.fields?.ReceiptNumber?.valueString??null
  }))};
 };
}
module.exports={makeDocumentAnalyzer};
