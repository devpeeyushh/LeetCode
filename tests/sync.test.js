import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {normalize,plan,renderReadme,START,END} from '../extension/core.js';
import {GitHub} from '../extension/github.js';
// Synthetic fixtures are confined to tests; none are portfolio submissions.
const submission={number:'152',title:'Maximum Product Subarray',slug:'maximum-product-subarray',difficulty:'Medium',language:'cpp',status:'Accepted',submissionId:'100',code:'// synthetic test fixture\n'};
class FakeGitHub {
  constructor() {this.head='h0';this.files={'README.md':'# Existing portfolio\n\nKeep this prose.\n','unrelated.txt':'preserved'};this.trees={};this.commits={};this.committed=0;this.conflicts=0;this.fail=false;}
  fetch=async(url,options)=>{
    const u=new URL(url),p=u.pathname.replace('/repos/devpeeyushh/LeetCode/',''),b=options.body?JSON.parse(options.body):null;
    let value,status=200;
    if(p==='')value={default_branch:'main'};
    else if(p==='git/ref/heads/main')value={object:{sha:this.head}};
    else if(p.startsWith('git/commits/') && options.method==='GET')value={tree:{sha:this.head}};
    else if(p.startsWith('contents/')){const text=this.files[p.slice(9)];if(text===undefined)status=404;else value={encoding:'base64',content:Buffer.from(text).toString('base64')};}
    else if(p==='git/trees'){const sha='t'+Object.keys(this.trees).length;this.trees[sha]=b.tree;value={sha};}
    else if(p==='git/commits'){const sha='c'+Object.keys(this.commits).length;this.commits[sha]=b;value={sha};}
    else if(p==='git/refs/heads/main'){
      assert.equal(b.force,false);
      if(this.fail)status=503;
      else if(this.conflicts-->0){this.files['concurrent.txt']='preserved';this.head='other';status=422;}
      else {const commit=this.commits[b.sha];assert.deepEqual(commit.parents,[this.head]);for(const e of this.trees[commit.tree]){if(e.sha===null)delete this.files[e.path];else this.files[e.path]=e.content;}this.head=b.sha;this.committed++;value={object:{sha:this.head}};}
    } else throw new Error('Unexpected API '+p);
    return new Response(JSON.stringify(value||{}),{status});
  };
}
test('exact filenames, difficulties, C++ aliases and rejection of non-accepted data',()=>{
  assert.equal(normalize(submission).path,'LeetCode/Medium/152-Maximum-Product-Subarray.cpp');
  for(const d of ['Easy','Medium','Hard'])assert.match(normalize({...submission,difficulty:d,language:'cpp20'}).path,new RegExp(`LeetCode/${d}/`));
  for(const change of [{status:'Wrong Answer'},{difficulty:'Unknown'},{slug:'../../secrets'},{language:'unknown'},{code:''},{submissionId:'NaN'}])assert.throws(()=>normalize({...submission,...change}));
});
test('newer accepted submission replaces the same problem/language; older history never downgrades it',()=>{
  const p=plan({version:1,solutions:[]},submission);
  const next=plan({version:1,solutions:p.solutions},{...submission,submissionId:'101',code:'// improved fixture'});
  assert.equal(next.solutions.length,1);assert.equal(next.solution.path,p.solution.path);
  assert.equal(plan({version:1,solutions:next.solutions},submission),null);
});
test('README counts unique problems, preserves prose and renders languages, table and date',()=>{
  const records=[normalize(submission),normalize({...submission,language:'python3'}),normalize({...submission,number:'1',title:'Fixture',slug:'fixture',difficulty:'Easy'})];
  const r=renderReadme('# Personal prose\n',records,new Date('2026-12-14T10:00:00Z'));
  assert.match(r,/Personal prose/);assert.match(r,/archived: \*\*2\*\*/);assert.match(r,/\| Medium \| 1/);assert.match(r,/C\+\+, py/);assert.match(r,/2026-12-14/);
  assert.equal(renderReadme(r,records,new Date('2026-12-14T10:00:00Z')),r);
  assert.throws(()=>renderReadme(`${START} missing end`,records));
  assert.throws(()=>renderReadme(`${END}${START}`,records));
});
test('GitHub workflow classifies, uploads code/README/ledger atomically, preserves files and skips duplicate',async()=>{
  const server=new FakeGitHub(),client=new GitHub('fixture-token',server.fetch);
  await client.sync(submission);
  assert.equal(server.committed,1);assert.equal(server.files[normalize(submission).path],submission.code);
  assert.match(server.files['README.md'],/Keep this prose/);assert.match(server.files['README.md'],/\*\*1\*\*/);
  assert.equal(server.files['unrelated.txt'],'preserved');assert.equal(JSON.parse(server.files['.leetcode/solutions.json']).solutions.length,1);
  await client.sync(submission);assert.equal(server.committed,1);
  await client.sync({...submission,submissionId:'101',code:'// improved fixture\n'});assert.equal(server.committed,2);assert.equal(Object.keys(server.files).filter(p=>p.endsWith('.cpp')).length,1);
});
test('concurrent GitHub commit is rebased without force or loss',async()=>{
  const server=new FakeGitHub();server.conflicts=1;
  await new GitHub('fixture-token',server.fetch).sync(submission);
  assert.equal(server.committed,1);assert.equal(server.files['concurrent.txt'],'preserved');
});
test('newer identical code records its ID and prevents an older changed import from replacing it',async()=>{
  const server=new FakeGitHub(),client=new GitHub('fixture-token',server.fetch);
  await client.sync(submission);
  await client.sync({...submission,submissionId:'300'});
  await client.sync({...submission,submissionId:'200',code:'// stale fixture\n'});
  assert.equal(server.files[normalize(submission).path],submission.code);
  assert.equal(JSON.parse(server.files['.leetcode/solutions.json']).solutions[0].submissionId,'300');
  assert.equal(server.committed,2);
});
test('failed upload does not expose a partial portfolio update',async()=>{
  const server=new FakeGitHub();server.fail=true;
  await assert.rejects(new GitHub('fixture-token',server.fetch).sync(submission),/503/);
  assert.equal(server.committed,0);assert.equal(server.files[normalize(submission).path],undefined);
});
test('untracked solution files are protected',async()=>{
  const server=new FakeGitHub();server.files[normalize(submission).path]='personal file';
  await assert.rejects(new GitHub('fixture-token',server.fetch).sync(submission),/Untracked/);
  assert.equal(server.committed,0);
});
test('passive browser bridge matches original submitted code to Accepted; rejects Wrong Answer and editor changes',async()=>{
  const emitted=[],responses=[];
  const window={postMessage:message=>emitted.push(message),fetch:async()=>({clone:()=>({json:async()=>responses.shift()})})};
  class XHR {open(){} send(){}}
  const context=vm.createContext({window,location:{origin:'https://leetcode.com'},URL,Request,XMLHttpRequest:XHR});
  vm.runInContext(await fs.readFile(new URL('../extension/bridge.js',import.meta.url),'utf8'),context);
  async function request(url,body,result){responses.push(result);await window.fetch(url,{body:JSON.stringify(body)});await new Promise(resolve=>setImmediate(resolve));}
  await request('/graphql/',{}, {data:{question:{titleSlug:submission.slug,questionFrontendId:'152',title:submission.title,difficulty:'Medium'}}});
  await request(`/problems/${submission.slug}/submit/`,{typed_code:submission.code,lang:'cpp'},{submission_id:100});
  await request('/submissions/detail/100/check/',{}, {state:'SUCCESS',status_code:11,status_msg:'Wrong Answer'});assert.equal(emitted.length,0);
  await request('/submissions/detail/100/check/',{}, {state:'SUCCESS',status_code:10,status_msg:'Accepted'});
  assert.equal(emitted.length,1);assert.equal(emitted[0].submission.code,submission.code);assert.equal(emitted[0].submission.difficulty,'Medium');
});
