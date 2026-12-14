const status=document.getElementById('status');
async function send(message) { const response=await chrome.runtime.sendMessage(message); if(!response?.ok) throw new Error(response?.error||'Extension unavailable'); return response; }
async function refresh() { const s=await send({type:'status'}); status.textContent=`Token configured: ${s.configured?'yes':'no'}\nPending uploads: ${s.pending}\n${s.lastStatus}\nLast successful check: ${s.lastSuccess||'none'}`; }
async function act(fn) { try {status.textContent='Working…'; await fn(); await refresh();}catch(e){status.textContent=e.message;} }
document.getElementById('save').onclick=()=>act(async()=>{const input=document.getElementById('token');const token=input.value.trim();input.value='';await send({type:'configure',token});});
document.getElementById('retry').onclick=()=>act(()=>send({type:'retry'}));
document.getElementById('forget').onclick=()=>act(()=>send({type:'forget-token'}));
document.getElementById('import').onchange=event=>act(async()=>{const file=event.target.files[0];if(!file)return;if(file.size>20000000)throw new Error('Export exceeds 20 MB');const submissions=JSON.parse(await file.text());await send({type:'import',submissions});event.target.value='';});
refresh().catch(e=>status.textContent=e.message);
