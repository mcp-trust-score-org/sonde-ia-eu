const path=require('path').join(process.argv[2],'iris','api')+'/';
function res(){const o={h:{},code:0,body:null};o.setHeader=(k,v)=>{o.h[k]=v};o.status=(c)=>{o.code=c;return o};o.json=(b)=>{o.body=b;return o};o.send=(b)=>{o.body=b.toString();return o};return o;}
const mk=(rules)=>async(url,opt={})=>{for(const [re,st,b] of rules){if(re.test(url)) return {ok:st>=200&&st<300,status:st,arrayBuffer:async()=>Buffer.from(b||''),json:async()=>JSON.parse(b||'null')};} return {ok:false,status:500};};
(async()=>{
 const cas=[
  ['public, sans clé', '', [[/raw.*publies/,200,'{"a":1}'],[/README/,200]]],
  ['public, clé sans droit', 'x', [[/api.github.*publies/,403],[/raw.*publies/,200,'{"a":2}'],[/README/,200]]],
  ['privé, clé ok', 'x', [[/api.github.*publies/,200,'{"a":3}'],[/raw/,404]]],
  ['privé, sans clé', '', [[/raw/,404]]],
  ['privé, clé fichier absent', 'x', [[/api.github/,404],[/raw/,404]]],
 ];
 for(const [nom,k,rules] of cas){
  for (const m of Object.keys(require.cache)) delete require.cache[m];
  process.env.GH_DISPATCH_TOKEN=k; delete process.env.GH_LECTURE_TOKEN;
  const {handler}=require(path+'d.js');
  const r=res(); await handler({query:{chemin:'publies.json'}},r,mk(rules));
  const e=res(); await handler({query:{etat:'1'}},e,mk(rules));
  console.log(nom,'->',r.code,r.h['X-Iris-Source']||'',r.body&&typeof r.body==='string'?r.body:JSON.stringify(r.body),'| etat',JSON.stringify(e.body));
 }
})();
