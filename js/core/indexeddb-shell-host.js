// D33 development component: actual startup DOM and one authenticated
// session host. Not the complete shared application shell or a public route.
import {h,saveFile} from './dom.js';
import {extractPairCode,isFullPairCode} from './pairing-ui.js';
import {bindIndexedVaultShellLifecycle} from './indexeddb-vault-session.js';
import {createIndexedVaultAppContext} from './indexeddb-app-context.js';

const descriptions={
  empty:'Er is nog geen kluis. Maak een kluis aan of koppel een bestaand apparaat.',
  legacy:'Er is een bestaande kluis. Migratie vereist je wachtwoord en een bewuste keuze.',
  staged:'Een eerdere handeling is onderbroken. Hervat uitsluitend de bestaande kandidaat.',
  'staged-marked':'Een eerdere omschakeling is onderbroken. Hervat uitsluitend de bestaande kandidaat.',
  active:'Je kluis is vergrendeld.',
  'reset-intent':'Een reset is nog niet definitief uitgevoerd. Annuleer deze om de bestaande kluis te behouden.',
  'reset-tombstone':'De vorige kluis is definitief gereset. Rond de opruiming af of begin bewust opnieuw.'
};
const labels={create:'Kluis aanmaken',migrate:'Kluis migreren',resume:'Hervatten',pair:'Koppelen',
  pairResume:'Koppeling hervatten',open:'Ontgrendelen',cancelReset:'Reset annuleren',cleanupReset:'Opruiming hervatten'};
const errors={
  BUSY:'Er loopt al een handeling. Probeer opnieuw.',
  ABORTED:'De handeling is onderbroken. Controleer de kluisstatus opnieuw.',
  PENDING:'Opslag is nog niet bevestigd. Laat dit tabblad open.',
  MIGRATION_MARKER:'De opslagtoestand is inconsistent. Er wordt niets automatisch vervangen.',
  MIGRATION_STAGE:'Deze handeling past niet meer bij de huidige kluisstatus.',
  QUOTA:'Er is onvoldoende opslagruimte. De kluisstatus moet opnieuw worden gecontroleerd.'
};
const errorText=e=>e?.name==='WrongPasswordError'?'Het wachtwoord is onjuist.':
  e?.name==='StorageRevisionConflictError'?'De kluis is intussen gewijzigd. Controleer de status opnieuw.':
  e?.name==='SessionLockBusyError'?'De kluis is in een ander tabblad geopend.':
  errors[e?.code]??'De handeling is niet bevestigd. Controleer de kluisstatus opnieuw.';
const button=(text,action,fn)=>h('button',{type:'button',class:'btn',dataset:{action},onClick:fn},text);

export function createIndexedVaultShellHost({root,startup,initialData,minPasswordLength=12,render,saveRecovery=saveFile}={}){
  if(!root?.isConnected||typeof startup?.inspect!=='function'||typeof startup?.execute!=='function'||
    typeof startup?.invalidate!=='function'||typeof initialData!=='function'||typeof render!=='function'||typeof saveRecovery!=='function'||
    !Number.isSafeInteger(minPasswordLength)||minPasswordLength<1)
    throw new TypeError('Onvolledige IndexedDB-opstartinterface.');
  const auth=h('section',{class:'auth-card stack','aria-label':'Kluis'}),
    privateRoot=h('section',{hidden:true,'aria-label':'Applicatie'}),notice=h('p',{role:'status','aria-live':'polite'});
  root.replaceChildren(auth,notice,privateRoot);
  let pageSuspended=false,focusLost=false,disposed=false,busy=false,closing=false,epoch=0;
  let attempt=null,offer=null,session=null,binding=null,owner=null,covered=true;
  const draining=new Set();
  const canShow=()=>!disposed&&root.isConnected&&!pageSuspended&&!focusLost&&!document.hidden;
  function retireContext(){
    if(!owner)return;
    const previous=owner;owner=null;previous.retire();
    const drain=previous.drain();draining.add(drain);
    void drain.then(()=>draining.delete(drain));
  }
  function hidePrivate(){
    covered=true;privateRoot.hidden=true;retireContext();
    for(const dialog of privateRoot.querySelectorAll('dialog[open]'))dialog.close();
    privateRoot.replaceChildren();
  }
  function invalidate(){
    epoch++;offer=null;startup.invalidate();attempt?.abort();attempt=null;
  }
  function idleMessage(message='Controleer de actuele kluisstatus.'){
    auth.hidden=false;auth.replaceChildren(h('p',{},message),
      button('Status controleren','inspect',()=>void refresh()));
  }
  function showSessionControls(message=''){
    auth.hidden=false;auth.replaceChildren(h('p',{},message||'Kluis geopend.'),
      button('Vergrendelen','lock',()=>void lock()));
    const status=session?.getStorageStatus();
    if(status?.pending||status?.blocked){
      auth.append(h('p',{role:'alert'},'Opslag is niet bevestigd of geblokkeerd. Laat dit tabblad open.'));
      if(status.pending&&!status.blocked)auth.append(button('Opslag opnieuw proberen','retry-storage',()=>void recover('retry')));
      auth.append(button('Versleutelde kluisherstelkopie','export-vault',()=>void recover('vault')),
        button('Versleutelde instellingenherstelkopie','export-device',()=>void recover('device')));
    }else if(covered&&!closing)auth.append(button('Opnieuw tonen','reveal',()=>void reveal()));
  }
  function fail(error){
    notice.textContent=errorText(error);
  }
  function storageFault(error,current){
    if(session!==current)return;
    binding?.hide();hidePrivate();showSessionControls('Opslag vereist je aandacht.');fail(error);
  }
  async function recover(kind){
    if(busy||!session||!canShow())return;
    const current=session,status=current.getStorageStatus();
    if(!(status.pending||status.blocked)||(kind==='retry'&&(!status.pending||status.blocked)))return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Herstelhandeling wordt uitgevoerd.');
    try{
      if(kind==='retry'){
        await current.retryFlush({signal:controller.signal});
        if(!controller.signal.aborted&&canShow())notice.textContent='Opslag bevestigd. Je kunt bewust verdergaan of vergrendelen.';
      }else{
        const envelope=await (kind==='vault'?current.createRecoveryEnvelope():current.createDeviceSettingsRecovery());
        if(!controller.signal.aborted&&session===current&&canShow()){
          await saveRecovery(kind==='vault'?'kluis-herstel.json':'apparaatinstellingen-herstel.json',JSON.stringify(envelope,null,2));
          if(canShow()&&!controller.signal.aborted)notice.textContent='Controleer of je de versleutelde herstelkopie hebt opgeslagen.';
        }
      }
    }catch(error){if(!controller.signal.aborted)fail(error);}
    finally{if(attempt===controller)attempt=null;busy=false;showSessionControls('Kluis afgeschermd.');}
  }
  function setCovered(value){
    if(value){
      hidePrivate();
      if(session)showSessionControls(closing?'De kluis blijft afgeschermd.':'Kluis afgeschermd.');
      return;
    }
    if(!session||closing||!canShow())throw new Error('Geen actuele sessie.');
    // First retire the old app capability. Render while the DOM is hidden.
    // The gate has already confirmed the durable revision.
    hidePrivate();covered=false;
    const current=session;
    owner=createIndexedVaultAppContext({session:current,canAccess:()=>session===current&&!closing&&!covered&&canShow(),
      onStorageFault:error=>storageFault(error,current)});
    try{
      owner.activate();
      const result=render(privateRoot,owner.ctx);
      if(result&&typeof result.then==='function'){
        Promise.resolve(result).catch(()=>{});
        throw new Error('Asynchroon renderen is niet ondersteund.');
      }
      if(!canShow()||session!==current||closing)throw new Error('Geen actuele sessie.');
      privateRoot.hidden=false;notice.textContent='';showSessionControls();
    }catch(error){hidePrivate();showSessionControls('Kluis afgeschermd.');throw error;}
  }
  async function reveal(){
    if(!binding||closing||busy||!canShow())return;
    try{await binding.reveal();}catch(error){fail(error);}
  }
  function attach(opened){
    session=opened;
    binding=bindIndexedVaultShellLifecycle({session:opened,setCovered,
      canReveal:()=>session===opened&&!closing&&!busy&&canShow(),
      abortRequests:()=>retireContext(),onError:fail});
  }
  async function lock(){
    if(busy||!session)return;
    busy=true;closing=true;hidePrivate();binding?.dispose();binding=null;
    showSessionControls('Kluis wordt vergrendeld.');
    try{
      await Promise.all([...draining]);
      if(session.getStorageStatus().blocked){
        showSessionControls('De opslag is geblokkeerd. Bewaar eerst versleutelde herstelkopieën.');return;
      }
      if(!session.getStorageStatus().closed)await session.close();
      session=null;closing=false;notice.textContent='';idleMessage('Kluis vergrendeld.');
    }catch(error){
      fail(error);showSessionControls('Kluis blijft afgeschermd. Laat dit tabblad open en probeer opnieuw te vergrendelen.');
    }finally{busy=false;}
  }
  function field(label,name,type='password',attributes={}){
    const input=h(type==='textarea'?'textarea':'input',{name,...(type==='textarea'?{}:{type}),...attributes});
    return {input,element:h('label',{class:'field'},h('span',{},label),input)};
  }
  function showOffer(current){
    auth.hidden=false;auth.replaceChildren(h('p',{},descriptions[current.state]));
    for(const action of current.actions){
      const form=h('form',{class:'stack',dataset:{action}});
      const fields=[];
      if(action==='pair'||action==='pairResume'){
        fields.push(field('Koppelcode','input','textarea',{required:true,autocomplete:'off',spellcheck:'false'}),
          field('Pincode (bij oudere koppelcode)','pin','text',{autocomplete:'off'}),
          field('Wachtwoord (bij oudere koppelcode)','password','password',{autocomplete:'current-password'}));
      }else if(['create','migrate','resume','open'].includes(action)){
        fields.push(field('Wachtwoord','password','password',{required:true,autocomplete:action==='create'?'new-password':'current-password'}));
        if(action==='create')fields.push(field('Herhaal wachtwoord','confirm','password',{required:true,autocomplete:'new-password'}));
      }
      for(const entry of fields)form.append(entry.element);
      form.append(h('button',{type:'submit',class:'btn btn-primary'},labels[action]));
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(busy||offer!==current||!canShow())return;
        const values=Object.fromEntries(fields.map(({input})=>[input.name,input.value]));
        for(const {input} of fields)input.value='';
        if(action==='create'&&(values.password.length<minPasswordLength||values.password!==values.confirm)){
          notice.textContent='Gebruik minimaal '+minPasswordLength+' tekens en herhaal hetzelfde wachtwoord.';return;
        }
        const params={};
        if(['create','migrate','resume','open'].includes(action))params.password=values.password;
        if(action==='pair'||action==='pairResume'){
          const code=extractPairCode(values.input);
          if(!code||(!isFullPairCode(code)&&(!values.pin||!values.password))){
            notice.textContent='Vul een geldige koppelcode en zo nodig de pincode en het wachtwoord in.';return;
          }
          params.input=code;
          if(!isFullPairCode(code)){params.pin=values.pin;params.password=values.password;}
        }
        void execute(current,action,params);
      });
      auth.append(form);
      if(action==='open')auth.append(button('Ontgrendel met passkey','passkey',
        ()=>void execute(current,'open',{authentication:'passkey'})));
    }
    auth.append(button('Status opnieuw controleren','inspect',()=>void refresh()));
  }
  async function refresh(){
    if(busy||session||!canShow())return;
    invalidate();const started=epoch,controller=new AbortController();attempt=controller;busy=true;
    auth.replaceChildren(h('p',{},'Kluisstatus controleren…'));notice.textContent='';
    try{
      const current=await startup.inspect({signal:controller.signal});
      if(started!==epoch||controller.signal.aborted||!canShow())return;
      offer=current;showOffer(current);
    }catch(error){if(started===epoch&&canShow()){idleMessage();fail(error);}}
    finally{if(attempt===controller)attempt=null;busy=false;}
  }
  async function execute(current,action,params){
    if(busy||session||!canShow()||offer!==current)return;
    offer=null;const started=++epoch,controller=new AbortController();attempt=controller;busy=true;
    auth.replaceChildren(h('p',{},'Handeling wordt uitgevoerd…'));notice.textContent='';
    let inspectAgain=false;
    try{
      const input={...params,signal:controller.signal};
      if(action==='create')input.initialData=initialData();
      const result=await startup.execute(current,action,input);
      if(action==='open'){
        // Retain a late session until close succeeds; never reveal it.
        attach(result);
        if(started!==epoch||controller.signal.aborted||!canShow()){
          closing=true;binding.dispose();binding=null;hidePrivate();
          showSessionControls('Ontgrendeling onderbroken. Vergrendel de kluis opnieuw.');
          try{await session.close();session=null;closing=false;idleMessage();}
          catch(error){fail(error);}
        }else inspectAgain=false;
      }else if(started===epoch&&!controller.signal.aborted&&canShow())inspectAgain=true;
    }catch(error){if(started===epoch&&canShow()){idleMessage();fail(error);}}
    finally{if(attempt===controller)attempt=null;busy=false;}
    if(session&&!closing&&started===epoch&&canShow())await reveal();
    else if(inspectAgain)await refresh();
  }
  function pauseStartup(){
    if(session){attempt?.abort();return;}invalidate();hidePrivate();idleMessage('Kluis afgeschermd.');
  }
  const pagehide=()=>{pageSuspended=true;pauseStartup();};
  const pageshow=()=>{pageSuspended=false;};
  const blur=()=>{focusLost=true;pauseStartup();};
  const focus=()=>{focusLost=false;};
  const visibility=()=>{if(document.hidden)pauseStartup();};
  const listeners=[[window,'pagehide',pagehide],[window,'pageshow',pageshow],
    [window,'blur',blur],[window,'focus',focus],[document,'visibilitychange',visibility]];
  for(const [target,event,handler] of listeners)target.addEventListener(event,handler);
  idleMessage();
  return Object.freeze({start:refresh,lock,async dispose(){
    if(busy)throw new Error('Er loopt een handeling.');
    invalidate();hidePrivate();if(session){await lock();if(session)throw new Error('Kluis blijft afgeschermd.');}
    disposed=true;for(const [target,event,handler] of listeners)target.removeEventListener(event,handler);
    root.replaceChildren();
  }});
}
