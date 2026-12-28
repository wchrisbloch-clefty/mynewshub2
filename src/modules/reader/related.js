// F9: related stories for the reader — EXISTING data only, no network fetch.
// (1) the story's own cluster members (from clusterStories' _clusterMembers), then
// (2) same-category siblings that share significant title words. Dedup, cap at 4.
export const relatedTo = (a, { arts = {}, tab } = {})=>{
  if(!a) return [];
  const self=a.link;
  const members=(a._clusterMembers||[]).filter(x=>x&&x.link&&x.link!==self);
  const cat=a.cat||tab||'general';
  const pool=arts[cat]||[];
  const words=(a.title||'').toLowerCase().split(/\W+/).filter(w=>w.length>4);
  const sibs=pool
    .filter(x=>x.link&&x.link!==self&&!members.some(m=>m.link===x.link))
    .map(x=>{const t=(x.title+' '+(x.desc||'')).toLowerCase();return{x,n:words.reduce((s,w)=>s+(t.includes(w)?1:0),0)};})
    .filter(o=>o.n>0).sort((p,q)=>q.n-p.n).map(o=>o.x);
  const seen=new Set();const out=[];
  for(const x of [...members,...sibs]){ if(!seen.has(x.link)){seen.add(x.link);out.push(x);} if(out.length>=4)break; }
  return out;
};
