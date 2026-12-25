const fs=require('fs'),ts=require('typescript');
const src=ts.transpileModule(fs.readFileSync('src/model.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}});
const model={};
new Function('exports',src.outputText)(model);
const truth=require('./truth.json'),seen=require('../.local/evidence/observations.json');
const report={};
if(seen.length!==20)throw Error('Incomplete evidence');
for(let i=0;i<truth.length;i++){
const {kind,items}=truth[i],r=report[kind]??={pages:0,labels:0,proposed:0,matches:0,correctLabels:0,high:0,highMatches:0,abstentions:0,suggested:0,suggestionErrors:0};
r.pages++;r.labels+=items.length;
const left=new Set(items),predicted=model.candidates(seen[i],i,[]).sort((a,b)=>b.confidence-a.confidence);
for(const m of predicted){
const high=m.confidence>=.9
r.proposed++;if(high)r.high++;
const best=[...left].sort((a,b)=>model.overlap(b,m)-model.overlap(a,m))[0]
if(!best||model.overlap(best,m)<.5)continue
left.delete(best);r.matches++;if(high)r.highMatches++;
if(m.label.toLowerCase()===best.label.toLowerCase())r.correctLabels++;
const role=best.label.split(' ')[0]
const value=model.suggestion(m,{role,fields:[[best.label,'synthetic '+role]]})
if(value)r.suggested++;else r.abstentions++;
if(value&&value!=='synthetic '+role)r.suggestionErrors++
}
r.abstentions+=left.size
}
console.table(report)
fs.writeFileSync('qa/measured.json',JSON.stringify(report,null,2))
