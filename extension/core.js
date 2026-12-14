export const START = '<!-- leetcode-sync:start -->';
export const END = '<!-- leetcode-sync:end -->';
const extensions = {cpp:'cpp', 'c++':'cpp', cpp14:'cpp', cpp17:'cpp', cpp20:'cpp', java:'java', python:'py', python3:'py', javascript:'js', typescript:'ts', c:'c', csharp:'cs', golang:'go', rust:'rs', kotlin:'kt', swift:'swift', mysql:'sql', postgresql:'sql', ruby:'rb'};
export function normalize(raw) {
  if (raw.status !== 'Accepted') throw new Error('Only Accepted submissions can be archived');
  const id = String(raw.number), submissionId = String(raw.submissionId);
  if (!/^\d+$/.test(id) || !/^\d+$/.test(submissionId)) throw new Error('Invalid problem/submission ID');
  if (!['Easy','Medium','Hard'].includes(raw.difficulty)) throw new Error('Missing verified difficulty; reopen the problem');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.slug || '')) throw new Error('Invalid problem slug');
  const language = extensions[String(raw.language).toLowerCase()];
  if (!language) throw new Error('Unsupported language: add an explicit extension mapping');
  if (typeof raw.code !== 'string' || !raw.code.trim() || raw.code.length > 1000000) throw new Error('Missing or oversized submitted code');
  if (typeof raw.title !== 'string' || !raw.title.trim()) throw new Error('Missing title');
  const title = raw.title.trim();
  const filename = title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'');
  if (!filename) throw new Error('Invalid title');
  return {number:id, submissionId, title, slug:raw.slug, difficulty:raw.difficulty, language, code:raw.code.replace(/\r\n/g,'\n').replace(/\n*$/,'\n'), path:`LeetCode/${raw.difficulty}/${id}-${filename}.${language}`};
}
const escape = s => String(s).replace(/[|\[\]<>]/g, c => `&#${c.charCodeAt(0)};`).replace(/[\r\n]/g,' ');
export function renderReadme(existing, records, date = new Date()) {
  const problems = new Map();
  for (const r of records) { if (!problems.has(r.number)) problems.set(r.number, r); }
  const counts = Object.fromEntries(['Easy','Medium','Hard'].map(d=>[d,[...problems.values()].filter(r=>r.difficulty===d).length]));
  const total = problems.size;
  const bar = n => `${'█'.repeat(total ? Math.round(n/total*20) : 0)}${'░'.repeat(20-(total ? Math.round(n/total*20) : 0))}`;
  const rows = [...problems.values()].sort((a,b)=>Number(a.number)-Number(b.number)).map(r=>{
    const solutions = records.filter(s=>s.number===r.number).map(s=>`[${escape(s.language==='cpp'?'C++':s.language)}](${s.path})`).join(' · ');
    return `| ${r.number} | [${escape(r.title)}](https://leetcode.com/problems/${r.slug}/) | ${r.difficulty} | ${solutions} |`;
  });
  const block = `${START}\nTotal problems solved and archived: **${total}**\n\n| Difficulty | Count | Share of archived problems |\n| --- | ---: | --- |\n${Object.entries(counts).map(([d,n])=>`| ${d} | ${n} | \`${bar(n)}\` |`).join('\n')}\n\nLanguages used: ${[...new Set(records.map(r=>r.language==='cpp'?'C++':r.language))].sort().join(', ') || 'none archived yet'}.\n\n| # | Problem | Difficulty | Solution |\n| ---: | --- | --- | --- |\n${rows.join('\n')}\n\nLast updated: ${new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)} (Asia/Kolkata).\n${END}`;
  if (!existing) return `# LeetCode\n\nC++ solution portfolio · [LeetCode profile](https://leetcode.com/u/peeyusshh_/)\n\n${block}\n\nCounts cover accepted solutions archived in this repository. Unimported history is excluded.\n\n[Automation and maintenance](docs/AUTOMATION.md)\n`;
  const a=existing.indexOf(START), b=existing.indexOf(END);
  if(a<0 && b<0) return `${existing.trimEnd()}\n\n${block}\n`;
  if(a<0 || b<a || existing.indexOf(START,a+START.length)>=0 || existing.indexOf(END,b+END.length)>=0) throw new Error('README markers are malformed; repair them before syncing');
  return existing.slice(0,a)+block+existing.slice(b+END.length);
}
export function plan(manifest, raw) {
  if(manifest.version!==1 || !Array.isArray(manifest.solutions)) throw new Error('Unsupported tracking manifest');
  const s=normalize(raw), key=r=>`${r.number}:${r.language}`;
  const previous=manifest.solutions.find(r=>key(r)===key(s));
  if(previous && BigInt(previous.submissionId)>BigInt(s.submissionId)) return null;
  return {solution:s,previous,solutions:[...manifest.solutions.filter(r=>key(r)!==key(s)),Object.fromEntries(Object.entries(s).filter(([k])=>k!=='code'))]};
}
