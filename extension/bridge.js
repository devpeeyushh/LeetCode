// Passive observation only. No LeetCode requests, cookies, scraping, or editor reads.
(() => {
  const questions=new Map(), submissions=new Map(), accepted=new Set();
  function emit(type,submission) { window.postMessage({source:'leetcode-portfolio-v1',type,submission},location.origin); }
  function collect(value,depth=0) {
    if(!value || typeof value!=='object' || depth>15) return;
    if(value.titleSlug && value.questionFrontendId && value.difficulty && value.title) questions.set(value.titleSlug,{slug:value.titleSlug,number:String(value.questionFrontendId),title:value.title,difficulty:value.difficulty});
    for(const child of Object.values(value)) if(typeof child==='object') collect(child,depth+1);
  }
  function flush() {
    for(const id of accepted) {
      const s=submissions.get(id), q=s&&questions.get(s.slug);
      if(s&&q) { emit('accepted',{...q,...s,submissionId:id,status:'Accepted'}); accepted.delete(id); submissions.delete(id); }
    }
  }
  function observe(url,body,result) {
    const u=new URL(url,location.origin); if(u.origin!==location.origin) return;
    if(u.pathname.includes('graphql')) collect(result);
    const submit=u.pathname.match(/^\/problems\/([^/]+)\/submit\/?$/);
    if(submit && result?.submission_id && body?.typed_code && body.lang) submissions.set(String(result.submission_id),{slug:submit[1],code:body.typed_code,language:body.lang});
    const check=u.pathname.match(/^\/submissions\/detail\/(\d+)\/check\/?$/);
    if(check && (result?.status_code===10 || result?.status_msg==='Accepted') && result?.state==='SUCCESS') {
      accepted.add(check[1]);
      if(!submissions.has(check[1])) emit('capture-error');
    }
    flush();
    if(check && accepted.has(check[1])) emit('capture-error');
  }
  function parse(s) { try { return typeof s==='string'?JSON.parse(s):s; } catch { return null; } }
  const originalFetch=window.fetch;
  window.fetch=async function(input,init) {
    const url=typeof input==='string'?input:input.url;
    let body=init?.body;
    if(body===undefined && input instanceof Request) { try { body=await input.clone().text(); } catch {} }
    const response=await originalFetch.apply(this,arguments);
    response.clone().json().then(result=>observe(url,parse(body),result)).catch(()=>{});
    return response;
  };
  const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send;
  const requests=new WeakMap();
  XMLHttpRequest.prototype.open=function(method,url,...rest) { requests.set(this,{url:String(url)}); return open.call(this,method,url,...rest); };
  XMLHttpRequest.prototype.send=function(body) {
    const request=requests.get(this);
    this.addEventListener('load',()=>{try{if(request) observe(request.url,parse(body),this.responseType==='json'?this.response:parse(this.responseText));}catch{}} ,{once:true});
    return send.apply(this,arguments);
  };
})();
