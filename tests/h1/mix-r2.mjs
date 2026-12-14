// Inputs only. Recovery extensions have no executor here.
export function groupPath(count=2){
 const path=[['admission']];
 for(let i=0;i<count;i++)path.push(['stage',i],['stage-ack',i]);
 path.push(['enter-committing']);
 for(let i=0;i<count;i++)path.push(['promote',i],['commit-ack',i],['domain-ack',i]);
 path.push(['complete'],['finalize']);
 for(let i=0;i<count;i++)for(let n=0;n<2;n++)
  path.push(['record-delete-intent',i],['remove-artifact',i],['acknowledge-deletion',i]);
 return [...path,['retire']];
}
export function* routes(paths){
 for(const count of [2,1])yield {mode:'group'+count,path:groupPath(count),prefix:[]};
 for(const [mode,steps] of Object.entries(paths)){
  const prefix=steps[0]==='admission'?[]:
   ['admission',...(['ahead','staged'].includes(mode)?['stage']:[]),...(mode==='staged'?['stage-ack']:[])];
  yield {mode,path:steps.map(s=>[s.split('#')[0]]),prefix};
 }
}
export function* positions(paths){
 for(const route of routes(paths))for(const [at,[phase]] of route.path.entries())
  yield {...route,at,phase,id:route.mode+'-'+at+'-'+phase};
}
export function* acceptance(paths){
 for(const {id,phase} of positions(paths))
  for(const outcome of ['abort','loss','unproved'])
   for(const challenge of ['intact','own','foreign','mixed','target','missing-artifact','retained-artifact',
    'own-index','foreign-index','original','attestation','owner','gate','frontier'])
    yield {id,outcome,challenge,noPriorIndex:phase==='admission',noNextIndex:['retire','abandon-retire'].includes(phase)};
}
