// D33 M3f.8b: choose the shell before loading any vault-owning module.
// The app chooses explicitly; without a choice localStorage stays in use.
// There is no fallback from one storage to the other.
import { APP } from '../config.js';

function selectBackend(value){
  if(value===undefined||value==='localStorage')return 'localStorage';
  if(value==='indexedDB')return 'indexedDB';
  throw new TypeError('Ongeldige kluisopslagconfiguratie.');
}

function createEntry({readBackend,loadLegacy,loadIndexed}){
  let startup;
  return function start(){
    if(!startup)startup=Promise.resolve().then(async()=>{
      const backend=selectBackend(readBackend());
      const route=backend==='localStorage'?loadLegacy:loadIndexed;
      const shell=await route();
      return shell.start();
    });
    return startup;
  };
}

export const start=createEntry({
  readBackend:()=>APP.vaultStorageBackend,
  loadLegacy:()=>import('./shell-legacy.js'),
  loadIndexed:async()=>{
    const {startIndexedTemplateEntry}=await import('./indexeddb-shell-entry.js');
    return {start:()=>startIndexedTemplateEntry({config:APP})};
  }
});
