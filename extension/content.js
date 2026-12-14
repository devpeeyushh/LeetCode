window.addEventListener('message', event => {
  if(event.source!==window || event.origin!==location.origin || event.data?.source!=='leetcode-portfolio-v1') return;
  if(event.data.type==='accepted') chrome.runtime.sendMessage({type:'enqueue',submission:event.data.submission}).catch(()=>{});
  if(event.data.type==='capture-error') chrome.runtime.sendMessage({type:'capture-error'}).catch(()=>{});
});
