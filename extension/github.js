import {plan, renderReadme} from './core.js';
export class GitHub {
  constructor(token, fetcher=fetch) { this.token=token; this.fetcher=fetcher; }
  async api(path, method='GET', body) {
    const response=await this.fetcher(`https://api.github.com/repos/devpeeyushh/LeetCode/${path}`,{method,headers:{Authorization:`Bearer ${this.token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(25000),redirect:'error'});
    if(!response.ok) { const error=new Error(`GitHub HTTP ${response.status}; check token, repository access, branch protection, or rate limit`); error.status=response.status; throw error; }
    return response.status===204?null:response.json();
  }
  async read(path, ref) {
    try { const r=await this.api(`contents/${path}?ref=${ref}`); if(r.encoding!=='base64') throw new Error('Unsupported GitHub content encoding'); return new TextDecoder().decode(Uint8Array.from(atob(r.content.replace(/\s/g,'')),c=>c.charCodeAt(0))); }
    catch(e) { if(e.status===404) return null; throw e; }
  }
  async sync(raw) {
    for(let attempt=0;attempt<4;attempt++) {
      const repo=await this.api('');
      const branch=encodeURIComponent(repo.default_branch), ref=await this.api(`git/ref/heads/${branch}`), head=ref.object.sha;
      const commit=await this.api(`git/commits/${head}`);
      const [data,readme]=await Promise.all([this.read('.leetcode/solutions.json',head),this.read('README.md',head)]);
      const manifest=data?JSON.parse(data):{version:1,solutions:[]};
      const p=plan(manifest,raw); if(!p) return 'Skipped older submission';
      const oldCode=await this.read(p.solution.path,head);
      if(oldCode===p.solution.code && p.previous?.path===p.solution.path && p.previous.submissionId===p.solution.submissionId) return 'Identical submission; no commit needed';
      // Refuse to overwrite files not owned by our ledger.
      if(oldCode!==null && p.previous?.path!==p.solution.path) throw new Error('Untracked solution file exists; review before overwrite');
      const tree=[{path:p.solution.path,mode:'100644',type:'blob',content:p.solution.code},{path:'.leetcode/solutions.json',mode:'100644',type:'blob',content:JSON.stringify({version:1,solutions:p.solutions},null,2)+'\n'},{path:'README.md',mode:'100644',type:'blob',content:renderReadme(readme,p.solutions)}];
      if(p.previous && p.previous.path!==p.solution.path) tree.push({path:p.previous.path,mode:'100644',type:'blob',sha:null});
      const t=await this.api('git/trees','POST',{base_tree:commit.tree.sha,tree});
      const c=await this.api('git/commits','POST',{message:`${p.previous?'Update':'Add'} ${p.solution.number}: ${p.solution.title}`,tree:t.sha,parents:[head]});
      try { await this.api(`git/refs/heads/${branch}`,'PATCH',{sha:c.sha,force:false}); return `Synced ${p.solution.path}`; }
      catch(e) { if(![409,422].includes(e.status)||attempt===3) throw e; }
    }
  }
}
