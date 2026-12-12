// D33 M3f normal-entry candidate. This module is intentionally not yet
// selected by shell.js. Exercise the actual template with synthetic apps
// before enabling the public opt-in at the separate release gate.
import {h} from './dom.js';
import {takeIncomingPairCode} from './pairing-ui.js';
import {createIndexedVaultStartup} from './indexeddb-vault-session.js';
import {createIndexedVaultShellHost} from './indexeddb-shell-host.js';
import {registerIndexedVaultUpdates} from './indexeddb-update-handoff.js';
import {createBiometric} from './biometric-factory.js';

const centralPages=['sync','security','backup','about','danger'];
const invalid=()=>new TypeError('Ongeldige IndexedDB-appconfiguratie.');
const invalidMarkup=()=>new TypeError('Ongeldige of nog niet ondersteunde IndexedDB-templateopmaak.');
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
function validateConfig(config){
  if(config?.vaultStorageBackend!=='indexedDB'||!nonempty(config.name)||
    typeof config.version!=='string'||!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(config.version)||
    typeof config.storagePrefix!=='string'||!/^[a-z0-9][a-z0-9._-]*$/i.test(config.storagePrefix)||
    !Number.isSafeInteger(config.kdfIterations)||config.kdfIterations<100000||config.kdfIterations>2000000||
    !Number.isSafeInteger(config.minPasswordLength)||config.minPasswordLength<1||
    !Number.isFinite(config.autoLockMinutes)||config.autoLockMinutes<0||
    !Number.isFinite(config.syncDelaySeconds)||config.syncDelaySeconds<0||config.syncDelaySeconds>2147483||
    typeof config.autoBiometricUnlock!=='boolean'||typeof config.validatePayload!=='function'||
    (config.syncDetails!==undefined&&typeof config.syncDetails!=='boolean')||
    !['replace','merge'].includes(config.restoreMode===undefined?'replace':config.restoreMode)||
    (config.reconcilePayload!==undefined&&typeof config.reconcilePayload!=='function')||
    (config.restoreMode==='merge'&&typeof config.reconcilePayload!=='function')||
    (config.summarizeRestore!==undefined&&(typeof config.summarizeRestore!=='function'||config.restoreMode!=='merge'))||
    !nonempty(config.defaultDataPath)||!nonempty(config.defaultBranch)||
    [config.defaultOwner,config.defaultRepo].some(value=>value!==undefined&&typeof value!=='string'))throw invalid();
  return Object.freeze({...config});
}
function inspectTemplate(doc){
  const one=id=>{
    const nodes=doc.querySelectorAll('[id="'+id+'"]');
    if(nodes.length!==1)throw invalidMarkup();
    return nodes[0];
  };
  if(doc.getElementById('indexeddb-shell-root')||doc.getElementById('settings-panel'))throw invalidMarkup();
  const loading=one('screen-loading'),setup=one('screen-setup'),lock=one('screen-lock'),screen=one('screen-app');
  const appRoot=one('app-root'),dialog=one('dlg-settings'),menu=one('settings-menu'),warning=one('version-warning');
  const banner=one('update-banner'),updateButton=one('update-btn'),privacy=one('privacy-cover'),toast=one('toast');
  const bodyElements=[loading,setup,lock,screen,banner,privacy,toast];
  if(bodyElements.some(el=>el.parentElement!==doc.body)||[...doc.body.children].some(el=>!bodyElements.includes(el))||
    !setup.hidden||!lock.hidden||!screen.hidden||dialog.open||dialog.dataset.mode!=='page'||
    !screen.contains(appRoot)||appRoot.children.length||appRoot.textContent.trim()||
    !screen.contains(dialog)||!dialog.contains(menu)||!dialog.contains(warning)||!banner.contains(updateButton))throw invalidMarkup();
  const headers=screen.querySelectorAll('header.app-header');
  if(headers.length!==1)throw invalidMarkup();
  const header=headers[0];
  if(header.querySelectorAll('button').length!==2||!header.contains(one('btn-lock'))||!header.contains(one('btn-sync'))||
    header.querySelectorAll('[data-screen-title]').length!==1)throw invalidMarkup();
  const main=screen.querySelector('.app-main');
  if(!main||appRoot.parentElement!==main||dialog.parentElement!==main||
    [...main.children].some(el=>el!==appRoot&&el!==dialog&&el.id!=='app-notice')||
    [...screen.children].some(el=>el!==header&&el!==main))throw invalidMarkup();
  // Only trusted static descriptors; do not clone old form values or
  // app-owned static sections that this candidate cannot faithfully map.
  const entries=[...menu.querySelectorAll('button[data-page]')].map(button=>button.dataset.page);
  if(new Set(entries).size!==entries.length||centralPages.some(id=>!entries.includes(id)))throw invalidMarkup();
  const pages=[];
  for(const id of entries){
    if(!/^[a-zA-Z0-9_-]+$/.test(id))throw invalidMarkup();
    const section=one('settings-'+id);
    if(!dialog.contains(section)||!section.classList.contains('settings-section')||!nonempty(section.dataset.title))throw invalidMarkup();
    if(centralPages.includes(id)){if(section.hasAttribute('data-app-page'))throw invalidMarkup();continue;}
    if(id==='all'||id==='device'||!section.hasAttribute('data-app-page')||section.children.length||section.textContent.trim())throw invalidMarkup();
    pages.push(Object.freeze({id,label:section.dataset.title,classes:Object.freeze([...section.classList])}));
  }
  if([...dialog.querySelectorAll('.settings-section')].some(section=>!entries.some(id=>section.id==='settings-'+id)))throw invalidMarkup();
  return {loading,setup,lock,screen,header:header.cloneNode(true),pages:Object.freeze(pages),menuOrder:Object.freeze(entries),warning,banner,updateButton,privacy,toast};
}
function validateApp(app,pages){
  if(!app||!Number.isSafeInteger(app.schemaVersion)||app.schemaVersion<1||
    !['initialData','migrate','merge','render'].every(name=>typeof app[name]==='function')||
    !Array.isArray(app.screens)||app.screens.some(s=>!s||!nonempty(s.id)||s.id==='settings'||!nonempty(s.label))||
    new Set(app.screens.map(s=>s.id)).size!==app.screens.length||
    (pages.length&&typeof app.renderSettings!=='function')||
    (app.getMutationTimestamp!==undefined&&typeof app.getMutationTimestamp!=='function')||
    typeof app.openSettings==='function')throw invalid();
  return app;
}
export async function startIndexedTemplateEntry({config,loadApp=()=>import('../app.js')}={}){
  const appConfig=validateConfig(config);
  if(typeof loadApp!=='function')throw invalid();
  const template=inspectTemplate(document);
  let host=null,binding=null,retired=false,incoming=null,focusLost=false,suspended=false;
  // Remove credentials from the URL before waiting for a worker or app
  // import. A background epoch discards the captured code. Never reinsert.
  const canCapture=()=>!retired&&!focusLost&&!suspended&&!document.hidden;
  function capture(){
    const next=takeIncomingPairCode();
    if(next)incoming=canCapture()?next:null;
  }
  const clear=()=>{incoming=null;};
  const cover=()=>{template.privacy.hidden=canCapture();};
  const pagehide=()=>{suspended=true;clear();cover();};
  const pageshow=()=>{suspended=false;cover();};
  const blur=()=>{focusLost=true;clear();cover();};
  const focus=()=>{focusLost=false;cover();};
  const visibility=()=>{if(document.hidden)clear();cover();};
  const hashchange=()=>{try{capture();}catch{retired=true;clear();}};
  const listeners=[[window,'pagehide',pagehide],[window,'pageshow',pageshow],[window,'blur',blur],[window,'focus',focus],
    [document,'visibilitychange',visibility],[window,'hashchange',hashchange]];
  capture();cover();
  for(const [target,event,handler] of listeners)target.addEventListener(event,handler);
  const stopCapture=()=>{for(const [target,event,handler] of listeners)target.removeEventListener(event,handler);};
  const root=h('div',{id:'indexeddb-shell-root'},h('p',{role:'status'},'Opstartversie controleren…'));
  const status=h('p',{role:'status','aria-live':'polite'});
  template.warning.setAttribute('role','alert');
  template.warning.hidden=true;template.banner.after(template.warning);
  template.banner.append(status);template.loading.replaceWith(root);
  for(const el of [template.setup,template.lock,template.screen])el.remove();
  // Retain original app-owned update banner and shared header markup.
  document.title=appConfig.name;
  for(const el of template.header.querySelectorAll('[data-app-name]'))el.textContent=appConfig.name;
  for(const el of template.header.querySelectorAll('[data-app-version]'))el.textContent='v'+appConfig.version;
  const proxy={
    async start(){
      if(retired)return;
      const [loaded,nav]=await Promise.all([loadApp(),import('./nav.js')]);
      if(retired)return;
      const app=validateApp(loaded?.app,template.pages);
      const startup=createIndexedVaultStartup({...appConfig,appName:appConfig.name});
      const biometric=createBiometric({storagePrefix:appConfig.storagePrefix,appName:appConfig.name});
      const restoreMode=appConfig.restoreMode??'replace';
      const defaults={owner:appConfig.defaultOwner??'',repo:appConfig.defaultRepo??'',branch:appConfig.defaultBranch,path:appConfig.defaultDataPath};
      const pair=canCapture()?incoming:null;
      clear();stopCapture();
      host=createIndexedVaultShellHost({root,startup,initialData:()=>app.initialData(),minPasswordLength:appConfig.minPasswordLength,
        passwordAccountName:appConfig.name,
        defaultAutoLockMinutes:appConfig.autoLockMinutes,render:(node,ctx)=>app.render(node,ctx),
        sync:{merge:(a,b)=>app.merge(a,b),migrate:data=>app.migrate(data),schemaVersion:app.schemaVersion,appName:appConfig.name,
          defaults,lifecycle:true,delaySeconds:appConfig.syncDelaySeconds},
        localMigration:{migrate:data=>app.migrate(data),schemaVersion:app.schemaVersion},
        restorePreview:typeof appConfig.summarizeRestore==='function',
        restoreMerge:restoreMode==='merge'&&appConfig.summarizeRestore===undefined,restoreReplace:restoreMode==='replace',
        navigation:{createNav:nav.createNav,screens:app.screens},
        settings:{pages:template.pages,menuOrder:template.menuOrder,render:(page,section,ctx)=>{
          const descriptor=template.pages.find(entry=>entry.id===page);
          if(!descriptor)throw invalidMarkup();
          section.id='settings-'+page;section.dataset.appPage='';section.dataset.title=descriptor.label;
          section.classList.add(...descriptor.classes);
          return app.renderSettings(page,section,ctx);
        }},
        sharedLayout:{header:template.header,privacyCover:template.privacy,syncDetails:appConfig.syncDetails===true,
          getMutationTimestamp:app.getMutationTimestamp&& (data=>app.getMutationTimestamp(data))},
        passkey:{autoUnlock:appConfig.autoBiometricUnlock,isEnrolled:()=>biometric.isEnrolled(),
          onboarding:{isSupported:()=>biometric.isSupported(),
            isDismissed:()=>localStorage.getItem(appConfig.storagePrefix+':bio-offer-dismissed')!==null,
            dismiss:()=>localStorage.setItem(appConfig.storagePrefix+':bio-offer-dismissed','1')}},
        about:{name:appConfig.name,version:appConfig.version,checkUpdate:()=>binding.checkForUpdate()},
        initialIncoming:pair,initialVisibility:{suspended,focusLost},persistentStorage:true});
      if(retired){host.retireForExternalUpdate();return;}
      // No legacy owner or app vault inspection before startVerified.
      await host.start();
    },
    async prepareUpdate(){
      if(host)return host.prepareUpdate();
      retired=true;clear();stopCapture();return true;
    },
    retireForExternalUpdate(){
      retired=true;clear();stopCapture();host?.retireForExternalUpdate();
    }
  };
  try{
    binding=await registerIndexedVaultUpdates({host:proxy,banner:template.banner,button:template.updateButton,status,
      versionWarning:template.warning,version:appConfig.version});
    const started=await binding.startVerified();
    if(!started||retired){
      clear();stopCapture();
      if(!host)root.replaceChildren(h('p',{role:'alert'},'Opstart niet bevestigd. Open de app opnieuw nadat de versies gelijk zijn.'));
      return false;
    }
    return true;
  }catch{
    retired=true;clear();stopCapture();host?.retireForExternalUpdate();
    if(!host)root.replaceChildren(h('p',{role:'alert'},'De IndexedDB-schil kon niet veilig starten.'));
    throw new Error('De IndexedDB-schil kon niet veilig starten.');
  }
}
