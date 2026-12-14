import {normalize} from './core.js';
import {GitHub} from './github.js';
const ready=chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
let chain=Promise.resolve();
function serial(fn) { const task=chain.then(()=>ready).then(fn); chain=task.catch(()=>{}); return task; }
async function badge(text,color='#2563eb') { await chrome.action.setBadgeText({text}); await chrome.action.setBadgeBackgroundColor({color}); }
async function enqueue(raw) {
  normalize(raw);
  const key=`queue:${raw.submissionId}`;
  await chrome.storage.local.set({[key]:raw});
}
async function drain() {
  const state=await chrome.storage.local.get(null);
  const pending=Object.keys(state).filter(k=>k.startsWith('queue:')).sort((a,b)=>BigInt(a.slice(6))<BigInt(b.slice(6))?-1:1);
  if(!pending.length) return;
  if(!state.token) { await badge('KEY','#b45309'); return; }
  const client=new GitHub(state.token);
  for(const key of pending) {
    try {
      const message=await client.sync(state[key]);
      await chrome.storage.local.remove(key);
      await chrome.storage.local.set({lastStatus:message,lastSuccess:new Date().toISOString()});
      await badge('OK','#15803d');
    } catch(e) {
      await chrome.storage.local.set({lastStatus:e.message}); await badge('!','#b91c1c');
      break; // Retain failed item and all later items; retry without loss.
    }
  }
}
chrome.alarms.create('retry',{periodInMinutes:5});
chrome.alarms.onAlarm.addListener(()=>serial(drain));
chrome.runtime.onStartup.addListener(()=>serial(drain));
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  const trusted=!sender.tab && sender.id===chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL(''));
  const leetcode=sender.tab && sender.frameId===0 && /^https:\/\/leetcode\.com\//.test(sender.url||'');
  serial(async()=>{
    if(message.type==='enqueue' && leetcode) { await enqueue(message.submission); await drain(); return {ok:true}; }
    if(message.type==='capture-error' && leetcode) {await badge('!','#b91c1c');await chrome.storage.local.set({lastStatus:'Capture incomplete. Keep this tab open, reopen the problem before your next submission, and check the queue. No solution was guessed.'});return {ok:true};}
    if(!trusted) throw new Error('Unauthorised message');
    if(message.type==='configure') {
      if(message.token) {
        if(!/^(github_pat_|ghp_)[A-Za-z0-9_]+$/.test(message.token)) throw new Error('Invalid token format');
        const client=new GitHub(message.token); await client.api('');
        await chrome.storage.local.set({token:message.token});
      }
      await drain(); return {ok:true};
    }
    if(message.type==='retry') { await drain(); return {ok:true}; }
    if(message.type==='forget-token') { await chrome.storage.local.remove('token'); return {ok:true}; }
    if(message.type==='import') {
      if(!Array.isArray(message.submissions)||message.submissions.length>5000) throw new Error('Expected an authorised export array of at most 5000 submissions');
      // Validate the entire export before persisting any records.
      for(const s of message.submissions) normalize(s);
      for(const s of message.submissions) await enqueue(s);
      await drain(); return {ok:true};
    }
    if(message.type==='status') {
      const state=await chrome.storage.local.get(null);
      return {ok:true,configured:!!state.token,pending:Object.keys(state).filter(k=>k.startsWith('queue:')).length,lastStatus:state.lastStatus||'No submission captured yet',lastSuccess:state.lastSuccess||null};
    }
    throw new Error('Unknown request');
  }).then(reply,e=>reply({ok:false,error:e.message}));
  return true;
});
