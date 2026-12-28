// D33 development component: actual startup DOM and one authenticated
// session host. Not the complete shared application shell or a public route.
import {h,saveFile} from './dom.js';
import {extractPairCode,isFullPairCode,takeIncomingPairCode} from './pairing-ui.js';
import {bindIndexedVaultShellLifecycle} from './indexeddb-vault-session.js';
import {createIndexedVaultAppContext} from './indexeddb-app-context.js';
import {describeSync,resolveMutationTimestamp} from './sync-factory.js';
import {createClient} from './github.js';

const descriptions={
  empty:'Er is nog geen kluis op dit apparaat. Maak een kluis aan of koppel een bestaand apparaat. Had je hier eerder al een kluis? Zet die dan terug en maak geen nieuwe.',
  'marker-lost':'Je bestaande kluis is teruggevonden op dit apparaat. Alleen de verwijzing ernaartoe was weg. Vul het wachtwoord van je kluis in om hem te herstellen. Bij een verkeerd wachtwoord verandert er niets.',
  'database-lost':'Op dit apparaat stond een kluis, maar de gegevens zijn er niet meer. Meestal komt dat doordat de browser de opslag heeft gewist. Zet je kluis terug met een koppelcode, vanaf GitHub of met een back-up. Wijzigingen die nog niet naar GitHub waren verstuurd en ook niet in een back-up staan, kan de app niet terughalen.',
  legacy:'Er is een bestaande kluis. Migratie vereist je wachtwoord en een bewuste keuze.',
  staged:'Een eerdere handeling is onderbroken. Hervat uitsluitend de bestaande kandidaat.',
  'staged-marked':'Een eerdere omschakeling is onderbroken. Hervat uitsluitend de bestaande kandidaat.',
  active:'Je kluis is vergrendeld.',
  'reset-intent':'Een reset is nog niet definitief uitgevoerd. Annuleer deze om de bestaande kluis te behouden.',
  'reset-tombstone':'De vorige kluis is definitief gereset. Rond de opruiming af of begin bewust opnieuw.'
};
const foreignDescriptions={
  vault:'Je bestaande kluis is teruggevonden op dit apparaat, maar er is een andere kluis voor in de plaats gezet. Waarschijnlijk deed een oude versie van de app dat.',
  other:'Je bestaande kluis is teruggevonden op dit apparaat, maar op de plaats van de verwijzing staan onbekende gegevens.'
};
const recoveryActions=['restoreMarker','restoreRemote','restoreBackup','createNew'];
// Routes that are not the usual choice stay folded, so nobody starts one by accident.
const folded={restoreRemote:'Kluis terughalen van GitHub',restoreBackup:'Kluis terugzetten uit een back-up',
  createNew:'Mijn oude gegevens opgeven en opnieuw beginnen'};
const labels={restoreMarker:'Kluis herstellen',restoreRemote:'Terughalen van GitHub',restoreBackup:'Back-up terugzetten',
  createNew:'Nieuwe lege kluis aanmaken',create:'Kluis aanmaken',migrate:'Kluis migreren',resume:'Hervatten',pair:'Koppelen',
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
// Only fixed texts and the client's own messages; never bytes from a file.
const recoveryErrorText=e=>e?.name==='GitHubError'?e.message:
  e?.name==='PayloadValidationError'?'De inhoud past niet bij deze app of deze appversie. Er is niets gewijzigd.':
  e?.message==='Geen kluisbestand gevonden.'?'Er staat geen kluisbestand op dit pad. Controleer de GitHub-gegevens.':
  e?.name==='SyntaxError'||/geldig(e)? kluisbestand|nieuwere versie|kluisbestand heeft/.test(e?.message??'')?'Dit is geen geldig kluisbestand voor deze appversie. Er is niets gewijzigd.':
  errorText(e);
// How long a form may wait while the user is in a file dialog or another window.
const holdLimitMs=10*60000;
const button=(text,action,fn)=>h('button',{type:'button',class:'btn',dataset:{action},onClick:fn},text);

export function createIndexedVaultShellHost({root,startup,initialData,minPasswordLength=12,defaultAutoLockMinutes=5,render,saveRecovery=saveFile,saveBackup=saveRecovery,sync,restorePreview=false,restoreMerge=false,restoreReplace=false,navigation,settings,localMigration,about,sharedLayout,passkey,initialIncoming,initialVisibility,persistentStorage=false,passwordAccountName}={}){
  if(!root?.isConnected||typeof startup?.inspect!=='function'||typeof startup?.execute!=='function'||
    typeof startup?.invalidate!=='function'||typeof initialData!=='function'||typeof render!=='function'||typeof saveRecovery!=='function'||typeof saveBackup!=='function'||
    !Number.isSafeInteger(minPasswordLength)||minPasswordLength<1||!Number.isFinite(defaultAutoLockMinutes)||defaultAutoLockMinutes<0)
    throw new TypeError('Onvolledige IndexedDB-opstartinterface.');
  if(passwordAccountName!==undefined&&(typeof passwordAccountName!=='string'||!passwordAccountName.trim()))
    throw new TypeError('Ongeldige appnaam voor wachtwoordbeheer.');
  if(typeof persistentStorage!=='boolean')throw new TypeError('Ongeldige opslagvoorkeur.');
  if([restorePreview,restoreMerge,restoreReplace].some(value=>typeof value!=='boolean')||[restorePreview,restoreMerge,restoreReplace].filter(Boolean).length>1)
    throw new TypeError('Kies één herstelroute.');
  if(navigation!==undefined&&typeof navigation?.createNav!=='function')
    throw new TypeError('Ongeldige navigatieconfiguratie.');
  // Trusted, detached app-owned template markup. The private session clones
  // only the shared header, never a live form or a previous session's DOM.
  let sharedHeader=null;
  if(sharedLayout!==undefined){
    const header=sharedLayout?.header;
    if(!navigation||!header||header.isConnected||!header.matches('header.app-header')||
      header.querySelectorAll('button').length!==2||
      header.querySelectorAll('button#btn-lock').length!==1||
      header.querySelectorAll('button#btn-sync').length!==1||
      header.querySelectorAll('[data-screen-title]').length!==1||
      typeof sharedLayout.syncDetails!=='boolean'||
      (sharedLayout.getMutationTimestamp!==undefined&&typeof sharedLayout.getMutationTimestamp!=='function')||document.getElementById('screen-app')||
      document.getElementById('app-root'))
      throw new TypeError('Ongeldige gedeelde appschil.');
    sharedHeader=header.cloneNode(true);
  }
  const privacyCover=sharedLayout?.privacyCover;
  if(privacyCover!==undefined&&(!privacyCover?.isConnected||privacyCover.id!=='privacy-cover'||root.contains(privacyCover)))
    throw new TypeError('Ongeldige gedeelde privacyafscherming.');
  if(initialVisibility!==undefined&&(!initialVisibility||typeof initialVisibility.suspended!=='boolean'||typeof initialVisibility.focusLost!=='boolean'))
    throw new TypeError('Ongeldige initiële zichtbaarheidsstatus.');
  const headerSyncDetails=sharedLayout?.syncDetails===true;
  const mutationTimestamp=sharedLayout?.getMutationTimestamp;
  if(passkey!==undefined&&(typeof passkey?.autoUnlock!=='boolean'||typeof passkey.isEnrolled!=='function'))
    throw new TypeError('Ongeldige passkeyconfiguratie.');
  if(passkey?.onboarding!==undefined&&(!passkey.onboarding||
    !['isSupported','isDismissed','dismiss'].every(key=>typeof passkey.onboarding[key]==='function')))
    throw new TypeError('Ongeldige passkey-onboarding.');
  const passkeyPolicy=passkey&&Object.freeze({autoUnlock:passkey.autoUnlock,isEnrolled:passkey.isEnrolled});
  const onboarding=passkey?.onboarding&&Object.freeze({
    isSupported:passkey.onboarding.isSupported,isDismissed:passkey.onboarding.isDismissed,dismiss:passkey.onboarding.dismiss});
  let onboardingDismissed=false,preferExistingPasskey=false;
  // Page descriptors are trusted static configuration, not vault payload.
  const reservedPages=new Set(['all','device','sync','security','backup','danger','about']);
  const pages=settings?.pages??[];
  if(!Array.isArray(pages)||pages.some(p=>!p||typeof p.id!=='string'||!p.id.trim()||reservedPages.has(p.id)||
    typeof p.label!=='string'||!p.label.trim())||new Set(pages.map(p=>p.id)).size!==pages.length||
    (pages.length&&typeof settings?.render!=='function')||
    (settings?.panel!==undefined&&typeof settings.panel!=='boolean'))
    throw new TypeError('Ongeldige app-instellingenconfiguratie.');
  const appPages=pages.map(({id,label})=>Object.freeze({id,label}));
  const settingsRenderer=settings?.render,hasSettingsPanel=settings?.panel===true;
  if(about!==undefined&&(typeof about?.name!=='string'||!about.name.trim()||
    typeof about.version!=='string'||!about.version.trim()||typeof about.checkUpdate!=='function'))
    throw new TypeError('Onvolledige appversie-/update-interface.');
  const aboutPage=about&&Object.freeze({name:about.name,version:about.version,checkUpdate:about.checkUpdate});
  if(sync!==undefined&&(typeof sync?.merge!=='function'||typeof sync?.migrate!=='function'||
    !Number.isSafeInteger(sync.schemaVersion)||sync.schemaVersion<1||typeof sync.appName!=='string'||!sync.appName.trim()||
    (sync.lifecycle!==undefined&&typeof sync.lifecycle!=='boolean')||
    (sync.delaySeconds!==undefined&&(!Number.isFinite(sync.delaySeconds)||sync.delaySeconds<0||sync.delaySeconds>2147483))))
    throw new TypeError('Onvolledige synchronisatieconfiguratie.');
  if(localMigration!==undefined&&(typeof localMigration?.migrate!=='function'||!Number.isSafeInteger(localMigration.schemaVersion)||localMigration.schemaVersion<1||
    (sync&&sync.schemaVersion!==localMigration.schemaVersion)))throw new TypeError('Ongeldige lokale migratieconfiguratie.');
  const migrationOptions=localMigration&&Object.freeze({migrate:localMigration.migrate,schemaVersion:localMigration.schemaVersion});
  const syncOptions=sync&&Object.freeze({merge:sync.merge,migrate:sync.migrate,schemaVersion:sync.schemaVersion,appName:sync.appName});
  // The candidate page template supplies the original menu order. The
  // separate D33 device settings entry is kept before that sequence.
  const menuIds=['security','backup','danger',...(syncOptions?['sync']:[]),...(aboutPage?['about']:[]),...appPages.map(p=>p.id)];
  const suppliedOrder=settings?.menuOrder;
  if(suppliedOrder!==undefined&&(!Array.isArray(suppliedOrder)||suppliedOrder.length!==menuIds.length||
    new Set(suppliedOrder).size!==menuIds.length||suppliedOrder.some(id=>!menuIds.includes(id))))
    throw new TypeError('Ongeldige volgorde van instellingen.');
  const menuOrder=suppliedOrder===undefined?null:Object.freeze(['device',...suppliedOrder]);
  // Only static app-owned destinations, never credentials or automatic
  // connection authorization. Existing saved values always take precedence.
  const destinationKeys=['owner','repo','branch','path'];
  if(sync?.defaults!==undefined&&(!sync.defaults||typeof sync.defaults!=='object'||Array.isArray(sync.defaults)||
    Object.keys(sync.defaults).some(key=>!destinationKeys.includes(key)||typeof sync.defaults[key]!=='string')))
    throw new TypeError('Ongeldige standaardbestemming.');
  const syncDefaults=Object.freeze({...sync?.defaults});
  const syncDelayMs=(sync?.delaySeconds??0)*1000,syncLifecycle=sync?.lifecycle===true;
  let updateRequired=false,mutationEpoch=0;
  let updateHandoff=false,externalUpdate=false;
  const auth=h('section',{class:'auth-card stack','aria-label':'Kluis'}),
    privateRoot=h('section',{hidden:true,'aria-label':'Applicatie'}),notice=h('p',{role:'status','aria-live':'polite'});
  root.replaceChildren(auth,notice,privateRoot);
  let pageSuspended=initialVisibility?.suspended===true,focusLost=initialVisibility?.focusLost===true,disposed=false,busy=false,closing=false,epoch=0;
  let foreignKept=null; // identifies other bytes of which a copy was offered
  let entryStarted=false,pendingIncoming=null,linkRemovalFailed=false;
  let autoPasskeyTimer=null,resumeAuth=false,resumeMayAuto=false,resumeInterrupted=false;
  let attempt=null,offer=null,session=null,binding=null,owner=null,covered=true,settingsOffer=null;
  const draining=new Set();
  let lockRequest=null,idleTimer=null,idlePolicy=null,idleEpoch=0;
  let autoDeferred=false,autoDestination=[];
  let autoTimer=null,autoEpoch=0,autoEnabled=false,syncConfigured=false,policyUnconfirmed=false;
  let reconnectOffer=null,syncAttempt=null,syncFailed=false,refreshVisibleSync=null,resumeSyncOffer=null;
  let pairTimer=null,resetPrepared=null,restorePrepared=null,conflictPrepared=null;
  let persistenceChecked=false;
  const passwordControls=new WeakMap();
  const holdable=new WeakMap(); // offer -> its forms that may wait for the user
  let hold=null;
  let view=null,parked=null,shownRevision=null; // the shown app view, and the one that waits
  // Compare what the app shows; the sync administration is not part of that.
  function sameAppData(left,right,top=true){
    if(Object.is(left,right))return true;
    if(!left||!right||typeof left!=='object'||typeof right!=='object'||Array.isArray(left)!==Array.isArray(right))return false;
    const keys=value=>Object.keys(value).filter(key=>!top||key!=='__pwaSync');
    const names=keys(left);
    return names.length===keys(right).length&&names.every(key=>Object.hasOwn(right,key)&&sameAppData(left[key],right[key],false));
  }
  const quietClose=new WeakSet(); // dialogs that the shell closed for a while
  // Only the mutation queue may preserve a pending timer. Session and
  // lifecycle cancellations discard the deferred request as well.
  function deferAutoSync(){
    autoDeferred ||= autoTimer!==null;
    clearAutoTimer();
  }
  function cancelAutoSync(){
    autoDeferred=false;
    clearAutoTimer();
  }
  function clearAutoTimer(){
    autoEpoch++;clearTimeout(autoTimer);autoTimer=null;
  }
  function beginPolicyWrite(current){
    if(session!==current||closing)throw new Error('Geen actuele sessie.');
    policyUnconfirmed=true;reconnectOffer=null;clearAutoTimer();
    return current.getStorageStatus().durableRevision;
  }
  function confirmPolicyWrite(current,settings){
    if(session!==current||closing)return;
    policyUnconfirmed=false;applySyncSettings(current,settings);installIdle(current,settings?.autoLockMinutes);
  }
  function unconfirmedPolicyWrite(current,revision,active){
    if(session!==current||closing)return;
    cancelAutoSync();
    if(parked)parked.autoSync=false;
    const status=current.getStorageStatus();
    // An ordinary rejected mutation with unchanged healthy revision in the
    // same active scope did not replace policy. Otherwise require fresh auth.
    if(active&&canShow()&&!status.closed&&!status.busy&&!status.pending&&!status.blocked&&status.durableRevision===revision){
      policyUnconfirmed=false;return;
    }
    void lock();
  }
  function applySyncSettings(current,settings){
    if(session!==current||closing)return;
    reconnectOffer=null;clearAutoTimer();
    syncConfigured=!!settings?.github?.token;
    autoEnabled=settings?.autoSync===true&&syncConfigured;
    const destination=destinationKeys.map(key=>settings?.github?.[key]);
    if(!autoEnabled||destination.some((value,i)=>value!==autoDestination[i])){
      autoDeferred=false;
      // A settings write queued before blur can finish while the view is parked.
      if(parked)parked.autoSync=false;
    }
    autoDestination=destination;
  }
  function scheduleAutoSync(current){
    cancelAutoSync();
    if(!syncDelayMs||!autoEnabled||policyUnconfirmed||!owner||session!==current||covered||closing||busy||updateRequired||!canShow()||!enforceIdle())return;
    const context=owner,generation=autoEpoch;
    const valid=()=>generation===autoEpoch&&session===current&&owner===context&&autoEnabled&&!policyUnconfirmed&&!covered&&!closing&&!busy&&!updateRequired&&canShow()&&navigator.onLine&&enforceIdle();
    autoTimer=setTimeout(()=>{
      autoTimer=null;
      if(!valid())return;
      // Syncing hides the view for a moment. Do not do that while typing.
      if(isTyping()){scheduleAutoSync(current);return;}
      // Do not revoke a context with queued work. Await the existing chain,
      // then recheck its identity, generation and quiescence synchronously.
      void context.drain().then(()=>{
        if(!valid()||!context.isIdle())return;
        const status=current.getStorageStatus();
        if(status.closed||status.busy||status.pending||status.blocked)return;
        return syncAction(true,true);
      }).catch(error=>{if(valid())fail(error);});
    },syncDelayMs);
  }
  // A reconnect is distinct from the optional mutation debounce. Like
  // legacy startup/reconnect, it uses an existing configured connection,
  // not the autoSync-after-mutation switch. Never replay a retired offer.
  function reconnect(){
    refreshVisibleSync?.();
    if(!syncLifecycle||!syncConfigured||reconnectOffer||!owner||covered||busy||closing||
      updateRequired||policyUnconfirmed||!canShow()||!navigator.onLine||!enforceIdle())return;
    const captured={session,owner};reconnectOffer=captured;
    const valid=()=>reconnectOffer===captured&&session===captured.session&&owner===captured.owner&&
      syncConfigured&&!covered&&!busy&&!closing&&!updateRequired&&!policyUnconfirmed&&canShow()&&navigator.onLine&&enforceIdle();
    void captured.owner.drain().then(()=>{
      if(!valid()||!captured.owner.isIdle())return;
      const status=captured.session.getStorageStatus();
      if(status.closed||status.busy||status.pending||status.blocked)return;
      return syncAction(true);
    }).catch(error=>{if(valid())fail(error);}).finally(()=>{if(reconnectOffer===captured)reconnectOffer=null;});
  }
  // A true background transition reserves a single NEW foreground decision,
  // not a retired timer, request or app context. Wait for old work to settle
  // before making the decision; a second hide retires the captured offer.
  function resumeForeground(){
    const captured=resumeSyncOffer;
    if(heldForms()){resumeSyncOffer=null;return;}
    if(captured)captured.returned=true;
    if(parked&&!parked.owner.isIdle()){
      // Let the change that was already under way finish first.
      const waiting=parked;
      void waiting.owner.drain().then(()=>{if(parked===waiting&&canShow())resumeForeground();});
      return;
    }
    if(!captured){void reveal();return;}
    if(captured.running||busy||!canShow()||!enforceIdle())return;
    if(session!==captured.session||closing||updateHandoff||updateRequired||policyUnconfirmed){
      resumeSyncOffer=null;return;
    }
    captured.running=true;
    const valid=()=>resumeSyncOffer===captured&&session===captured.session&&!closing&&!updateHandoff&&!updateRequired&&
      !policyUnconfirmed&&canShow()&&enforceIdle();
    void Promise.all([...draining,binding?.drain()]).then(()=>{
      if(!valid())return;
      if(busy){captured.running=false;return;}
      const status=session.getStorageStatus();
      resumeSyncOffer=null;
      if(status.closed||status.pending||status.blocked||status.busy)return;
      if(syncConfigured&&navigator.onLine)return syncAction(true,false,true);
      return reveal();
    }).catch(error=>{if(valid()){resumeSyncOffer=null;fail(error);}}).finally(()=>{
      if(resumeSyncOffer===captured)captured.running=false;
    });
  }
  function offline(){
    refreshVisibleSync?.();
    if(!syncLifecycle)return;
    reconnectOffer=null;cancelAutoSync();
    syncAttempt?.abort();
  }
  function clearIdle(){
    idleEpoch++;clearTimeout(idleTimer);idleTimer=null;idlePolicy=null;
  }
  function idleExpired(){
    if(!idlePolicy||idlePolicy.session!==session||closing||!idlePolicy.minutes)return false;
    const wall=Date.now()-idlePolicy.wall,elapsed=performance.now()-idlePolicy.monotonic;
    return wall<0||elapsed<0||Math.max(wall,elapsed)>=idlePolicy.minutes*60000;
  }
  function enforceIdle(){
    if(idleExpired()){void lock();return false;}
    return !closing;
  }
  function armIdle(){
    clearTimeout(idleTimer);idleTimer=null;const generation=++idleEpoch;
    if(!idlePolicy||!idlePolicy.minutes||closing)return;
    if(!enforceIdle())return;
    const remaining=idlePolicy.minutes*60000-Math.max(Date.now()-idlePolicy.wall,performance.now()-idlePolicy.monotonic);
    idleTimer=setTimeout(()=>{if(generation===idleEpoch&&idlePolicy?.session===session)armIdle();},Math.max(1,Math.min(remaining,2147483647)));
  }
  function installIdle(current,minutes){
    if(session!==current||closing)return;
    const effective=Number.isFinite(minutes)&&minutes>=0?minutes:defaultAutoLockMinutes;
    if(idlePolicy?.session===current)idlePolicy.minutes=effective;
    else idlePolicy={session:current,minutes:effective,wall:Date.now(),monotonic:performance.now()};
    armIdle();
  }
  function activity(event){
    if(!event.isTrusted||!idlePolicy||!canShow()||!enforceIdle())return;
    idlePolicy.wall=Date.now();idlePolicy.monotonic=performance.now();armIdle();
  }
  function clearField(input){
    if(input.type==='checkbox'||input.type==='radio')input.checked=false;
    else input.value='';
    passwordControls.get(input)?.();
  }
  function replaceAuth(...children){
    // Retire actual DOM values as well as action identities. This is not a
    // claim that JavaScript strings or browser password managers are erased.
    endHold();
    for(const input of auth.querySelectorAll('input,textarea'))clearField(input);
    for(const image of auth.querySelectorAll('[data-pair-qr]'))image.removeAttribute('src');
    // An optional control may be absent; the DOM would print null as text.
    auth.replaceChildren(...children.filter(child=>child!=null));
  }
  // A file dialog takes the focus away, and so does fetching a token from
  // another window. Backup and GitHub forms wait for the user instead of being
  // retired. They hold only the user's own input and the GitHub destination,
  // never vault contents, and the privacy cover lies over them meanwhile.
  // Nothing can be submitted without focus; pagehide, locking, a running
  // operation and the time limit still retire them.
  function heldForms(){
    if(busy||closing||lockRequest||updateHandoff||updateRequired||externalUpdate)return null;
    const current=session?settingsOffer:offer;
    if(!current||session&&current.session!==session)return null;
    // On the start screen only a route that the user has unfolded counts.
    const forms=(holdable.get(current)??[]).filter(form=>auth.contains(form)&&(session||form.closest('details')?.open));
    return forms.length?forms:null;
  }
  function endHold(){
    if(hold)clearTimeout(hold.timer);
    hold=null;
  }
  function beginHold(forms){
    // Everything else on the screen, such as a pairing code, is still wiped.
    for(const input of auth.querySelectorAll('input,textarea')){
      if(forms.some(form=>form.contains(input)))passwordControls.get(input)?.();
      else clearField(input);
    }
    cancelAutoPasskey();resumeSyncOffer=null;
    if(!hold)hold={wall:Date.now(),monotonic:performance.now(),timer:setTimeout(()=>pauseStartup(false,true),holdLimitMs)};
  }
  function settleHold(){
    if(!hold||!canShow())return;
    // Timers may stand still in the background or during sleep.
    const wall=Date.now()-hold.wall;
    if(wall<0||Math.max(wall,performance.now()-hold.monotonic)>=holdLimitMs)pauseStartup(false,true);
    else endHold();
  }
  function finishBusy(){
    busy=false;
    if(lockRequest)void finishLock();
    else{resumeLockedAuth();if(resumeSyncOffer?.returned)resumeForeground();}
  }
  const canShow=()=>!disposed&&root.isConnected&&!pageSuspended&&!focusLost&&!document.hidden;
  const updatePrivacyCover=()=>{if(privacyCover)privacyCover.hidden=canShow();};
  function retireContext(){
    if(!owner)return;
    const previous=owner;owner=null;previous.retire();
    const drain=previous.drain();draining.add(drain);
    void drain.then(()=>draining.delete(drain));
  }
  function isTyping(){
    const control=document.activeElement;
    return privateRoot.contains(control)&&control.matches('input,textarea,select,[contenteditable]')&&
      !!idlePolicy&&Date.now()-idlePolicy.wall<syncDelayMs;
  }
  // Another window, a file dialog or a sync only covers the app view. The
  // screen and unsaved input stay in the page, not displayed and without any
  // access to the vault. Locking, pagehide, an update, a storage fault and
  // every other shell action still remove them through hidePrivate().
  function park(){
    if(!view||view.owner!==owner||!owner||covered||privateRoot.hidden||busy||closing||lockRequest||settingsOffer||
      updateHandoff||updateRequired||externalUpdate||pageSuspended)return false;
    const status=session.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return false;
    const focused=privateRoot.contains(document.activeElement)?document.activeElement:null;
    let selection=null;
    try{if(typeof focused?.selectionStart==='number')selection=[focused.selectionStart,focused.selectionEnd,focused.selectionDirection];}catch{/* Not a text control. */}
    parked={...view,revision:shownRevision,shown:null,events:[],focused,selection,autoSync:autoTimer!==null||autoDeferred,
      page:[window.scrollX,window.scrollY],
      scrolled:[...privateRoot.querySelectorAll('*')].filter(node=>node.scrollTop||node.scrollLeft).map(node=>[node,node.scrollLeft,node.scrollTop]),
      dialogs:[...privateRoot.querySelectorAll('dialog[open]')].filter(dialog=>dialog.matches(':modal'))};
    refreshVisibleSync=null;reconnectOffer=null;cancelAutoSync();
    covered=true;owner=null;
    if(!parked.owner.isIdle()){
      const drain=parked.owner.drain();draining.add(drain);void drain.then(()=>draining.delete(drain));
    }
    parked.owner.pause();
    // An open modal dialog would block the shell's own controls.
    for(const dialog of parked.dialogs){quietClose.add(dialog);dialog.close();}
    privateRoot.hidden=true;notice.textContent='';
    return true;
  }
  function unpark(){
    const previous=parked;
    if(!previous||previous.session!==session)return false;
    parked=null;covered=false;owner=previous.owner;
    try{
      owner.activate();
      // Only news for the app replaces its view, including unsaved input.
      const revision=session.getDataRevision(),changed=revision!==previous.revision&&!sameAppData(previous.shown,session.getData());
      if(changed)previous.render();else shownRevision=revision;
      if(owner!==previous.owner||covered)return true; // rendering failed and is reported
      privateRoot.hidden=false;refreshVisibleSync=previous.refresh;previous.refresh();showSessionControls();
      for(const dialog of previous.dialogs)if(privateRoot.contains(dialog)&&!dialog.open)dialog.showModal();
      for(const [node,left,top] of previous.scrolled){node.scrollLeft=left;node.scrollTop=top;}
      window.scrollTo(...previous.page);
      if(previous.focused&&privateRoot.contains(previous.focused)){
        previous.focused.focus({preventScroll:true});
        if(previous.selection)try{previous.focused.setSelectionRange(...previous.selection);}catch{/* Keep the focus only. */}
      }
      if(changed||previous.autoSync)scheduleAutoSync(session);
      // The file was chosen while the app had no access; tell it now.
      for(const [node,type] of previous.events)if(owner===previous.owner&&privateRoot.contains(node))node.dispatchEvent(new Event(type,{bubbles:true}));
    }catch(error){hidePrivate();showSessionControls('Kluis afgeschermd.');throw error;}
    return true;
  }
  const deferControl=event=>{
    if(!parked)return;
    event.stopImmediatePropagation();
    if(!parked.events.some(([node,type])=>node===event.target&&type===event.type))parked.events.push([event.target,event.type]);
  };
  for(const type of ['input','change'])privateRoot.addEventListener(type,deferControl,true);
  privateRoot.addEventListener('close',event=>{if(quietClose.delete(event.target))event.stopImmediatePropagation();},true);
  function hidePrivate(){
    if(parked){owner??=parked.owner;parked.shown=null;parked=null;}
    view=null;
    refreshVisibleSync=null;reconnectOffer=null;cancelAutoSync();clearTimeout(pairTimer);pairTimer=null;settingsOffer=null;
    if(restorePrepared){
      restorePrepared.session.cancelRestorePreview(restorePrepared.preview);
      restorePrepared=null;
    }
    if(resetPrepared){
      const previous=resetPrepared;resetPrepared=null;
      if(!previous.session.getStorageStatus().closed)previous.session.cancelReset(previous.confirmation);
    }
    if(conflictPrepared){
      const previous=conflictPrepared;conflictPrepared=null;
      if(!previous.session.getStorageStatus().closed)previous.session.cancelConflictRelease(previous.confirmation);
    }
    covered=true;privateRoot.hidden=true;retireContext();
    notice.textContent='';
    for(const dialog of privateRoot.querySelectorAll('dialog[open]'))dialog.close();
    privateRoot.replaceChildren();
  }
  function invalidate(){
    cancelAutoPasskey();epoch++;offer=null;pendingIncoming=null;startup.invalidate();attempt?.abort();attempt=null;
  }
  function idleMessage(message='Controleer de actuele kluisstatus.'){
    auth.hidden=false;
    if(externalUpdate){
      replaceAuth(h('p',{role:'status'},'Oude appversie geblokkeerd. Controleer of alle kluishandelingen zijn afgerond voordat je de app opnieuw opent.'));
      return;
    }
    if(!entryStarted){
      replaceAuth(h('p',{role:'status'},'Opstart nog niet bevestigd.'));
      return;
    }
    replaceAuth(h('p',{},message),button('Status controleren','inspect',()=>void refresh()));
  }
  function showSessionControls(message=''){
    const status=session?.getStorageStatus();
    // In the shared layout use the actual header and settings navigation,
    // not a second set of controls above the app. Covered/recovery controls
    // remain separate and available, including after a failed lock.
    if(sharedHeader&&!covered&&!privateRoot.hidden&&!closing&&!updateRequired&&
      status&&!status.closed&&!status.pending&&!status.blocked){
      replaceAuth();auth.hidden=true;return;
    }
    auth.hidden=false;replaceAuth(h('p',{},message||'Kluis geopend.'),
      button('Vergrendelen','lock',()=>void lock()));
    if(status?.pending||status?.blocked){
      auth.append(h('p',{role:'alert'},'Opslag is niet bevestigd of geblokkeerd. Laat dit tabblad open.'));
      const current=session,revision=status.durableRevision;
      // A detached control must not authorize recovery for a newer offer,
      // even when a pending or blocked state still exists.
      const recoveryControl=(label,action,run)=>{
        const control=button(label,action,()=>{
          if(!auth.contains(control)||session!==current||busy||lockRequest||!canShow())return;
          const live=current.getStorageStatus();
          if(live.closed||live.busy||live.durableRevision!==revision||live.pending!==status.pending||live.blocked!==status.blocked)return;
          void run();
        });
        return control;
      };
      if(status.pending&&!status.blocked)auth.append(recoveryControl('Opslag opnieuw proberen','retry-storage',()=>recover('retry',current,revision)));
      auth.append(recoveryControl('Versleutelde kluisherstelkopie','export-vault',()=>recover('vault',current,revision)),
        recoveryControl('Versleutelde instellingenherstelkopie','export-device',()=>recover('device',current,revision)));
      if(status.blocked)auth.append(recoveryControl('Conflictherstel voorbereiden','prepare-conflict',()=>openConflictRelease()));
    }else if(updateRequired){
      auth.append(h('p',{role:'alert'},'Werk de app bij voordat je de kluis opnieuw toont of synchroniseert.'));
    }else if(!closing){
      if(covered)auth.append(button('Opnieuw tonen','reveal',()=>void reveal()));
      auth.append(button('Apparaatinstellingen','device-policy',()=>void openDevicePolicy()),
        button('Beveiliging','security',()=>void openSecurity()),
        button('Back-up','backup-menu',()=>openBackup()),
        button('Lokale kluis wissen','reset',()=>void openReset()));
      if(restorePreview)auth.append(button('Back-up samenvoegen','restore-preview',()=>openRestorePreview()));
      if(syncOptions)auth.append(button('Synchronisatiestatus','sync-status',()=>void syncAction(false)),
        button('Nu synchroniseren','sync-now',()=>void syncAction(true)),
        button('Verbinding instellen','connection',()=>void openConnection()),
        button('Ander apparaat koppelen','pair-out',()=>void openPairOut()),
        button('Gekoppelde apparaten','sync-devices',()=>void openSyncDevices()));
    }
  }
  function fail(error){
    notice.textContent=errorText(error);
  }
  function storageFault(error,current){
    if(session!==current)return;
    binding?.hide();hidePrivate();showSessionControls('Opslag vereist je aandacht.');fail(error);
  }
  async function recover(kind,current,revision){
    if(busy||lockRequest||session!==current||!canShow())return;
    const status=current.getStorageStatus();
    if(status.closed||status.busy||status.durableRevision!==revision||
      !(status.pending||status.blocked)||(kind==='retry'&&(!status.pending||status.blocked)))return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Herstelhandeling wordt uitgevoerd.');
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||lockRequest||!canShow())return;
      const live=current.getStorageStatus();
      if(live.closed||live.busy||live.durableRevision!==revision||live.pending!==status.pending||live.blocked!==status.blocked)return;
      if(kind==='retry'){
        await current.retryFlush({signal:controller.signal});
        const confirmed=current.getStorageStatus();
        if(!controller.signal.aborted&&session===current&&!lockRequest&&canShow()&&!confirmed.closed&&!confirmed.pending&&!confirmed.blocked)
          notice.textContent='Opslag bevestigd. Je kunt bewust verdergaan of vergrendelen.';
      }else{
        const envelope=await (kind==='vault'?current.createRecoveryEnvelope():current.createDeviceSettingsRecovery());
        if(!controller.signal.aborted&&session===current&&canShow()){
          await saveRecovery(kind==='vault'?'kluis-herstel.json':'apparaatinstellingen-herstel.json',JSON.stringify(envelope,null,2));
          if(canShow()&&!controller.signal.aborted)notice.textContent='Controleer of je de versleutelde herstelkopie hebt opgeslagen.';
        }
      }
    }catch(error){if(!controller.signal.aborted)fail(error);}
    finally{if(attempt===controller)attempt=null;finishBusy();if(session===current&&!lockRequest)showSessionControls('Kluis afgeschermd.');}
  }
  async function openConflictRelease(){
    if(!session||busy||lockRequest||!canShow()||!session.getStorageStatus().blocked)return;
    const current=session;busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Versleutelde conflictherstelkopieën voorbereiden.');
    const live=()=>session===current&&!lockRequest&&!controller.signal.aborted&&canShow();
    let prepared;
    try{
      await Promise.all([...draining]);
      if(!live())return;
      prepared=await current.prepareConflictRelease({signal:controller.signal});
      if(!live()){current.cancelConflictRelease(prepared.confirmation);return;}
      const captured={session:current,confirmation:prepared.confirmation,copies:prepared.copies,saved:new Set()};
      conflictPrepared=captured;settingsOffer=captured;
      const valid=()=>conflictPrepared===captured&&settingsOffer===captured&&session===current&&
        !busy&&!lockRequest&&canShow()&&current.getStorageStatus().blocked&&!current.getStorageStatus().closed;
      const confirmation=h('input',{type:'checkbox',name:'confirmConflictCopies',disabled:true});
      const word=field('Typ VRIJGEVEN om te bevestigen','conflictWord','text',{autocomplete:'off',spellcheck:'false'});
      const release=button('Oude sessie vrijgeven','confirm-conflict',()=>{
        if(valid()&&captured.saved.size===captured.copies.length&&confirmation.checked&&word.input.value==='VRIJGEVEN')void releaseConflict(captured);
      });
      release.disabled=true;
      const controls=captured.copies.map((copy,i)=>{
        const save=button(copy.name,'save-conflict-'+i,async()=>{
          if(!valid()||captured.saved.has(i))return;
          const exporting=new AbortController();busy=true;attempt=exporting;save.disabled=true;
          try{
            await saveRecovery(copy.name,copy.text);
            if(conflictPrepared!==captured||session!==current||exporting.signal.aborted||!canShow()||lockRequest)return;
            captured.saved.add(i);save.textContent=copy.name+' — aangeboden';
            if(captured.saved.size===captured.copies.length){confirmation.disabled=false;release.disabled=false;}
          }catch(error){if(conflictPrepared===captured&&!exporting.signal.aborted&&canShow())fail(error);}
          finally{
            if(attempt===exporting)attempt=null;finishBusy();
            if(conflictPrepared===captured&&!captured.saved.has(i))save.disabled=false;
          }
        });return save;
      });
      replaceAuth(h('p',{role:'alert'},'De lokale sessie en de opgeslagen kluis verschillen. Bewaar alle aangeboden versleutelde kopieën en controleer of ze daadwerkelijk zijn opgeslagen. Vrijgeven sluit de oude sessie zonder de opslag te overschrijven. Daarna moet je opnieuw ontgrendelen; gebruik zo nodig het wachtwoord van de opgeslagen kluis. Een oude passkey kan onbruikbaar zijn.'),
        ...controls,h('label',{},confirmation,' Ik heb alle herstelkopieën daadwerkelijk en veilig bewaard.'),
        word.element,release,button('Annuleren','cancel-conflict',()=>{
          if(valid()){hidePrivate();showSessionControls('Conflictherstel geannuleerd. Kluis blijft afgeschermd.');}
        }),button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(live())fail(error);}
    finally{
      if(attempt===controller)attempt=null;finishBusy();
      if(session===current&&!conflictPrepared&&!lockRequest)showSessionControls('Kluis blijft afgeschermd.');
    }
  }
  async function releaseConflict(captured){
    if(conflictPrepared!==captured||settingsOffer!==captured||session!==captured.session||busy||lockRequest||!canShow()||
      captured.saved.size!==captured.copies.length)return;
    const current=captured.session,controller=new AbortController();
    busy=true;attempt=controller;conflictPrepared=null;settingsOffer=null;
    replaceAuth(h('p',{},'Oude sessie vrijgeven…'),button('Vergrendelen','lock',()=>void lock()));
    let success=false;
    try{
      await current.confirmConflictRelease(captured.confirmation,{confirmed:true,signal:controller.signal});
      success=current.getStorageStatus().closed;
    }catch(error){if(!controller.signal.aborted&&canShow())fail(error);}
    finally{
      if(attempt===controller)attempt=null;finishBusy();
      if(session===current&&!current.getStorageStatus().closed&&!lockRequest)showSessionControls('Kluis blijft afgeschermd.');
    }
    if(success||current.getStorageStatus().closed){
      await lock();
      if(!session&&canShow()&&!externalUpdate)notice.textContent='Oude sessie vrijgegeven. Ontgrendel opnieuw en herstel alleen na bewuste controle van de kopieën.';
    }
  }
  function openBackup(){
    if(!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked||status.busy||(owner&&!owner.isIdle()))return;
    binding?.hide();hidePrivate();
    const captured=Object.freeze({session:current,revision:status.durableRevision});
    settingsOffer=captured;
    const valid=()=>settingsOffer===captured&&session===current&&!busy&&!closing&&!updateRequired&&
      canShow()&&enforceIdle()&&current.getStorageStatus().durableRevision===captured.revision;
    replaceAuth(h('p',{},'Bewaar een versleutelde kopie van de bevestigde kluis. Apparaatinstellingen en passkeys worden niet geëxporteerd.'),
      button('Versleutelde back-up bewaren','save-backup',()=>{if(valid())void exportBackup(captured);}),
      button('Onversleutelde gegevens exporteren','plain-export',()=>{if(valid())openPlainExport(captured);}),
      (restorePreview||restoreMerge)?button('Back-up samenvoegen','backup-restore',()=>{
        if(valid()){if(restorePreview)openRestorePreview();else openMergeRestore();}
      }):null,
      restoreReplace?button('Kluis vervangen met back-up','backup-replace',()=>{if(valid())openReplaceRestore();}):null,
      button('Annuleren','cancel-backup',()=>{if(settingsOffer===captured){hidePrivate();showSessionControls('Back-up geannuleerd.');}}),
      button('Vergrendelen','lock',()=>void lock()));
  }
  function openPlainExport(previous){
    if(settingsOffer!==previous||busy||closing||updateRequired||!canShow()||!enforceIdle())return;
    const current=previous.session;
    if(session!==current||current.getStorageStatus().durableRevision!==previous.revision)return;
    const captured=Object.freeze({session:current,revision:previous.revision});
    settingsOffer=captured;
    const check=h('input',{type:'checkbox',name:'confirmPlainExport',required:true});
    const valid=()=>settingsOffer===captured&&session===current&&!busy&&!closing&&!updateRequired&&
      canShow()&&enforceIdle()&&current.getStorageStatus().durableRevision===captured.revision;
    replaceAuth(h('p',{role:'alert'},'Deze export is NIET versleuteld. Iedereen met het bestand kan je gegevens lezen. Bewaar het bestand alleen op een veilige locatie.'),
      h('label',{},check,' Ik begrijp dat dit bestand leesbare kluisgegevens bevat.'),
      button('Onversleutelde export bevestigen','confirm-plain-export',()=>{if(valid()&&check.checked)void exportBackup(captured,true);}),
      button('Annuleren','cancel-plain-export',()=>{if(valid()){hidePrivate();showSessionControls('Export geannuleerd.');}}),
      button('Vergrendelen','lock',()=>void lock()));
  }
  async function exportBackup(captured,plain=false){
    if(settingsOffer!==captured||busy||closing||updateRequired||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=captured.session,controller=new AbortController();
    busy=true;attempt=controller;settingsOffer=null;
    const live=()=>session===current&&!closing&&!updateRequired&&!controller.signal.aborted&&canShow()&&enforceIdle();
    replaceAuth(h('p',{},plain?'Onversleutelde export voorbereiden.':'Versleutelde back-up voorbereiden.'),button('Vergrendelen','lock',()=>void lock()));
    let message='';
    try{
      await Promise.all([...draining]);
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      const backup=await (plain?current.readPlainExport({expectedRevision:captured.revision,confirmed:true,signal:controller.signal}):current.readBackup({signal:controller.signal}));
      if(!live()||backup.revision!==captured.revision||current.getStorageStatus().durableRevision!==backup.revision)return;
      // Do not retry or report a download as confirmed by the file picker.
      await saveBackup(plain?'kluis-export-onversleuteld.json':'kluis-backup.json',backup.text);
      if(live())message=plain?'Controleer zelf of je de onversleutelde export veilig hebt opgeslagen.':'Controleer zelf of je de versleutelde back-up hebt opgeslagen.';
    }catch(error){if(live())message=errorText(error);}
    finally{
      if(attempt===controller)attempt=null;
      finishBusy();
      if(session===current&&!closing&&!lockRequest&&canShow()){
        showSessionControls('Kluis afgeschermd.');
        if(message&&live())notice.textContent=message;
      }
    }
  }
  function openReplaceRestore(){
    if(!restoreReplace||!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked||status.busy||(owner&&!owner.isIdle()))return;
    binding?.hide();hidePrivate();
    const captured=Object.freeze({session:current,revision:status.durableRevision});
    settingsOffer=captured;
    const valid=()=>settingsOffer===captured&&session===current&&!busy&&!closing&&!updateRequired&&
      canShow()&&enforceIdle()&&current.getStorageStatus().durableRevision===captured.revision;
    const file=field('Versleutelde back-up','restoreFile','file',{accept:'.json,application/json',required:true});
    const password=field('Wachtwoord van de back-up','restorePassword','password',{autocomplete:'off',required:true});
    const confirmation=h('input',{type:'checkbox',name:'confirmReplace',required:true});
    const word=field('Typ VERVANGEN om te bevestigen','replaceWord','text',{autocomplete:'off',spellcheck:'false',required:true});
    const form=h('form',{class:'stack',dataset:{action:'replace-backup'},onSubmit:event=>{
      event.preventDefault();
      if(!valid()||!confirmation.checked||word.input.value!=='VERVANGEN')return;
      const selected=file.input.files[0],secret=password.input.value;
      if(selected&&secret)void replaceBackup(captured,selected,secret);
    }},file.element,password.element,
      h('label',{},confirmation,' Ik heb mijn herstelkopie gecontroleerd of kies bewust geen herstelkopie te bewaren. Ik wil mijn kluis vervangen.'),
      word.element,h('button',{type:'submit',class:'btn btn-primary'},'Vervangen bevestigen'));
    holdable.set(captured,[form]);
    replaceAuth(h('p',{role:'alert'},'Deze herstelroute vervangt lokale gegevens. Niet-gesynchroniseerde gegevens kunnen verloren gaan. Bij de volgende synchronisatie kunnen ook externe gegevens wijzigen. Je gebruikt hierna het wachtwoord van de back-up. Bij een andere sleutel moet je de passkey opnieuw instellen, ook als het opslaan van de vervangende kluis daarna mislukt.'),
      button('Huidige versleutelde back-up bewaren','replace-recovery',async()=>{
        if(!valid())return;
        const controller=new AbortController();busy=true;attempt=controller;
        const live=()=>settingsOffer===captured&&session===current&&!closing&&!updateRequired&&
          !controller.signal.aborted&&canShow()&&enforceIdle();
        try{
          await Promise.all([...draining]);
          if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
          const backup=await current.readBackup({signal:controller.signal});
          if(!live()||backup.revision!==captured.revision)return;
          await saveBackup('kluis-voor-vervangen.json',backup.text);
          if(live())notice.textContent='Controleer zelf of je de versleutelde herstelkopie hebt opgeslagen.';
        }catch(error){if(live())fail(error);}
        finally{
          if(attempt===controller)attempt=null;finishBusy();
          if(settingsOffer!==captured&&session===current&&!closing&&!lockRequest&&canShow())showSessionControls('Kluis afgeschermd.');
        }
      }),form,
      button('Annuleren','cancel-replace-backup',()=>{if(settingsOffer===captured&&!busy){hidePrivate();showSessionControls('Vervangen geannuleerd. Kluis behouden.');}}),
      button('Vergrendelen','lock',()=>void lock()));
  }
  async function replaceBackup(captured,file,password){
    if(settingsOffer!==captured||busy||closing||updateRequired||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=captured.session,controller=new AbortController();
    busy=true;attempt=controller;settingsOffer=null;
    const live=()=>session===current&&!closing&&!updateRequired&&!controller.signal.aborted&&canShow()&&enforceIdle();
    replaceAuth(h('p',{},'Vervangende kluis voorbereiden.'),button('Vergrendelen','lock',()=>void lock()));
    let message='',locking;
    try{
      await Promise.all([...draining]);
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      const envelope=JSON.parse(await file.text());
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      await current.replaceBackup(envelope,password,{expectedRevision:captured.revision,confirmed:true,signal:controller.signal});
      if(live())message='Vervangende kluis lokaal opgeslagen. Ontgrendel opnieuw met het wachtwoord van de back-up.';
    }catch(error){if(live())message=errorText(error);}
    finally{
      if(current.getStorageStatus().closed)locking=lock();
      if(attempt===controller)attempt=null;
      finishBusy();
      if(!locking&&session===current&&!closing&&!lockRequest&&canShow()){
        showSessionControls('Kluis afgeschermd.');
        if(message&&live())notice.textContent=message;
      }
    }
    if(locking){await locking;if(!session&&canShow()&&message)notice.textContent=message;}
  }
  function openMergeRestore(){
    if(!restoreMerge||!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked||status.busy||(owner&&!owner.isIdle()))return;
    binding?.hide();hidePrivate();
    const captured=Object.freeze({session:current,revision:status.durableRevision});
    settingsOffer=captured;
    const valid=()=>settingsOffer===captured&&session===current&&!busy&&!closing&&!updateRequired&&
      canShow()&&enforceIdle()&&current.getStorageStatus().durableRevision===captured.revision;
    const file=field('Versleutelde back-up','restoreFile','file',{accept:'.json,application/json',required:true});
    const password=field('Wachtwoord van de back-up','restorePassword','password',{autocomplete:'off',required:true});
    const confirmation=h('input',{type:'checkbox',name:'confirmMerge',required:true});
    const form=h('form',{class:'stack',dataset:{action:'merge-backup'},onSubmit:event=>{
      event.preventDefault();
      if(!valid()||!confirmation.checked)return;
      const selected=file.input.files[0],secret=password.input.value;
      if(selected&&secret)void mergeBackup(captured,selected,secret);
    }},file.element,password.element,h('label',{},confirmation,' Ik wil deze back-up samenvoegen.'),
      h('button',{type:'submit',class:'btn btn-primary'},'Samenvoegen bevestigen'));
    holdable.set(captured,[form]);
    replaceAuth(h('p',{},'Voeg deze back-up samen met je lokale kluis. Je huidige wachtwoord en passkey blijven behouden. Een latere synchronisatie kan meer wijzigingen toevoegen.'),
      form,button('Annuleren','cancel-merge-backup',()=>{if(settingsOffer===captured){hidePrivate();showSessionControls('Samenvoegen geannuleerd.');}}),
      button('Vergrendelen','lock',()=>void lock()));
  }
  async function mergeBackup(captured,file,password){
    if(settingsOffer!==captured||busy||closing||updateRequired||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=captured.session,controller=new AbortController();
    busy=true;attempt=controller;settingsOffer=null;
    const live=()=>session===current&&!closing&&!updateRequired&&!controller.signal.aborted&&canShow()&&enforceIdle();
    replaceAuth(h('p',{},'Back-up samenvoegen.'),button('Vergrendelen','lock',()=>void lock()));
    let message='';
    try{
      await Promise.all([...draining]);
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      const envelope=JSON.parse(await file.text());
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      await current.mergeBackup(envelope,password,{expectedRevision:captured.revision,signal:controller.signal});
      if(live())message='Back-up lokaal samengevoegd. Toon de kluis opnieuw om het resultaat te bekijken.';
    }catch(error){if(live())message=errorText(error);}
    finally{
      if(attempt===controller)attempt=null;
      finishBusy();
      if(session===current&&!closing&&!lockRequest&&canShow()){
        showSessionControls('Kluis afgeschermd.');
        if(message&&live())notice.textContent=message;
      }
    }
  }
  function openRestorePreview(){
    if(!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    binding?.hide();hidePrivate();
    const captured={session:current};settingsOffer=captured;
    const file=field('Versleutelde back-up','restoreFile','file',{accept:'.json,application/json',required:true});
    const password=field('Wachtwoord van de back-up','restorePassword','password',{autocomplete:'off',required:true});
    const cancel=()=>{
      if(settingsOffer!==captured)return;
      hidePrivate();showSessionControls('Samenvoegen geannuleerd. Kluis behouden.');
    };
    const form=h('form',{class:'stack',dataset:{action:'prepare-restore-preview'},onSubmit:event=>{
      event.preventDefault();
      const selected=file.input.files[0],secret=password.input.value;
      if(selected&&secret)void prepareRestorePreview(captured,selected,secret,cancel);
    }},file.element,password.element,h('button',{type:'submit',class:'btn'},'Voorbeeld bekijken'),
      button('Annuleren','cancel-restore-preview',cancel),button('Vergrendelen','lock',()=>void lock()));
    holdable.set(captured,[form]);
    replaceAuth(form);
  }
  function restoreOfferIsCurrent(captured){
    return settingsOffer===captured&&session===captured.session&&!closing&&canShow()&&enforceIdle();
  }
  async function prepareRestorePreview(captured,file,password,cancel){
    if(busy||!restoreOfferIsCurrent(captured))return;
    const current=captured.session,controller=new AbortController();
    busy=true;attempt=controller;
    replaceAuth(h('p',{},'Herstelvoorbeeld voorbereiden.'),button('Vergrendelen','lock',()=>void lock()));
    let preview;
    try{
      await Promise.all([...draining]);
      if(!restoreOfferIsCurrent(captured)||controller.signal.aborted)return;
      const revision=current.getStorageStatus().durableRevision;
      const envelope=JSON.parse(await file.text());
      if(!restoreOfferIsCurrent(captured)||controller.signal.aborted)return;
      preview=await current.prepareRestorePreview(envelope,password,{signal:controller.signal});
      if(!restoreOfferIsCurrent(captured)||controller.signal.aborted)return;
      restorePrepared={session:current,revision,preview};
      const list=h('dl',{});
      for(const row of preview.summary)list.append(h('dt',{},row.label),h('dd',{},String(row.value)));
      replaceAuth(h('p',{},'Voeg deze back-up samen met je lokale kluis. Je wachtwoord en passkey blijven behouden. Een latere synchronisatie kan meer wijzigingen toevoegen.'),
        list,button('Back-up samenvoegen bevestigen','confirm-restore-preview',()=>void commitRestorePreview(captured)),
        button('Annuleren','cancel-restore-preview',cancel),button('Vergrendelen','lock',()=>void lock()));
    }catch(error){
      if(restoreOfferIsCurrent(captured)&&!controller.signal.aborted){
        hidePrivate();showSessionControls('Herstelvoorbeeld niet beschikbaar.');fail(error);
      }
    }finally{
      if(preview&&restorePrepared?.preview!==preview)current.cancelRestorePreview(preview);
      if(attempt===controller)attempt=null;
      finishBusy();
    }
  }
  async function commitRestorePreview(captured){
    if(busy||!restorePrepared||!restoreOfferIsCurrent(captured))return;
    const {session:current,revision,preview}=restorePrepared,controller=new AbortController();
    restorePrepared=null;busy=true;attempt=controller;
    replaceAuth(h('p',{},'Back-up samenvoegen.'),button('Vergrendelen','lock',()=>void lock()));
    let committed=false;
    try{
      if(current.getStorageStatus().durableRevision!==revision)throw new Error('Verouderd herstelvoorbeeld.');
      await current.commitRestorePreview(preview,{signal:controller.signal});
      committed=true;
    }catch(error){
      if(restoreOfferIsCurrent(captured)&&!controller.signal.aborted){
        hidePrivate();showSessionControls('Samenvoegen niet bevestigd.');fail(error);
      }
    }finally{
      current.cancelRestorePreview(preview);
      if(attempt===controller)attempt=null;
      finishBusy();
    }
    if(!committed||controller.signal.aborted||!restoreOfferIsCurrent(captured))return;
    const committedRevision=current.getStorageStatus().durableRevision,committedEpoch=mutationEpoch;
    await reveal();
    if(session===current&&!covered&&!closing&&canShow()&&mutationEpoch===committedEpoch&&current.getStorageStatus().durableRevision===committedRevision){
      notice.textContent='Back-up lokaal samengevoegd.';
    }
  }
  // Pairing uses the existing full-access bearer code contract. Its
  // expiration is an app acceptance bound, not a revocation of copied keys.
  async function openPairOut(){
    if(!syncOptions||!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Koppelmogelijkheid controleren.');
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      const settings=await current.getDeviceSettings({signal:controller.signal});
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      if(!settings?.github?.token){showSessionControls('Stel eerst de synchronisatie in.');return;}
      const captured=Object.freeze({session:current,revision:current.getStorageStatus().durableRevision});
      settingsOffer=captured;
      const confirm=h('input',{type:'checkbox',name:'confirmPairAccess'});
      replaceAuth(h('p',{},'Synchroniseer eerst de laatste gegevens. De koppelcode draagt volledige toegang over.'),
        h('p',{role:'alert'},'Deel alleen met je eigen apparaat. Maak geen screenshots. De app accepteert de code drie minuten; een gekopieerde sleutel of token blijft geldig.'),
        h('label',{},confirm,' Ik wil bewust volledige toegang aan mijn eigen apparaat overdragen.'),
        button('Koppelcode maken','create-pair-code',()=>{if(confirm.checked)void generatePair(captured);}),
        button('Annuleren','cancel-pair-out',()=>{if(settingsOffer===captured){hidePrivate();showSessionControls('Kluis afgeschermd.');}}),
        button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(!controller.signal.aborted&&canShow()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function generatePair(captured){
    if(settingsOffer!==captured||busy||closing||updateRequired||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=session;settingsOffer=null;busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow()&&enforceIdle();
    showSessionControls('Koppelcode maken.');
    try{
      if(current.getStorageStatus().durableRevision!==captured.revision)throw new Error('Verouderde koppeling.');
      const pairing=await current.createPairingCode({appUrl:location.href,signal:controller.signal});
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision||Date.now()>=pairing.expiresAt)return;
      const display=Object.freeze({session:current,revision:captured.revision,expiresAt:pairing.expiresAt});
      settingsOffer=display;
      const field=h('textarea',{readonly:true,rows:4,value:pairing.code,'aria-label':'Geheime koppelcode'});
      const valid=()=>settingsOffer===display&&session===current&&!closing&&canShow()&&enforceIdle()&&Date.now()<display.expiresAt&&current.getStorageStatus().durableRevision===display.revision;
      const retire=()=>{if(settingsOffer===display){hidePrivate();showSessionControls('Koppelcode niet meer zichtbaar.');}};
      replaceAuth(h('p',{},'Geheime toegangscode. Alleen voor je eigen apparaat. De app accepteert de code drie minuten.'),
        h('p',{},'Een gekopieerde sleutel of token blijft geldig. Deel geen screenshots.'),
        pairing.qr?h('img',{src:pairing.qr,alt:'QR-code om je eigen apparaat te koppelen',dataset:{pairQr:'true'},class:'pair-qr'}):null,
        field,
        button('Koppelcode kopiëren','copy-pair-code',async()=>{
          if(!valid()){retire();return;}
          try{await navigator.clipboard.writeText(field.value);if(valid())notice.textContent='Koppelcode gekopieerd. Verwijder deze na gebruik uit je klembord.';}
          catch{if(valid()){field.select();notice.textContent='Kopiëren niet gelukt. Selecteer de code en kopieer zelf.';}}
        }),
        button('Klaar','close-pair-code',retire),button('Vergrendelen','lock',()=>void lock()));
      pairTimer=setTimeout(retire,Math.max(0,display.expiresAt-Date.now()));
    }catch(error){if(live()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  // Reset preparation never deletes. The one-time confirmation is owned
  // by the session and retired on cancel, privacy, lock or any other route.
  async function openReset(){
    if(!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Lokale reset voorbereiden.');
    let prepared;
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      prepared=await current.prepareReset({signal:controller.signal});
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle()){
        current.cancelReset(prepared.confirmation);return;
      }
      const captured=Object.freeze({session:current,revision:prepared.revision,confirmation:prepared.confirmation});
      resetPrepared=captured;settingsOffer=captured;
      const check=h('input',{type:'checkbox',name:'confirmLocalReset'});
      const word=field('Typ WISSEN om te bevestigen','resetWord','text',{autocomplete:'off',spellcheck:'false'});
      const valid=()=>settingsOffer===captured&&resetPrepared===captured&&session===current&&!busy&&!closing&&canShow()&&enforceIdle()&&current.getStorageStatus().durableRevision===captured.revision;
      replaceAuth(h('p',{role:'alert'},'Wis alle kluisgegevens van deze app op DIT apparaat. Het externe bestand blijft bestaan. Niet-gesynchroniseerde wijzigingen kunnen verloren gaan.'),
        button('Versleutelde herstelkopie bewaren','reset-recovery',async()=>{
          if(!valid())return;
          busy=true;
          try{await saveRecovery('kluis-voor-reset.json',JSON.stringify(prepared.recoveryEnvelope,null,2));
            if(settingsOffer===captured&&canShow())notice.textContent='Controleer zelf of de herstelkopie is opgeslagen.';}
          catch{if(settingsOffer===captured&&canShow())notice.textContent='Herstelkopie niet bevestigd.';}
          finally{finishBusy();}
        }),
        h('label',{},check,' Ik heb mijn herstelkopie gecontroleerd of kies bewust geen herstelkopie te bewaren. Ik wil alleen deze lokale kluis wissen.'),
        word.element,
        button('Lokale kluis definitief wissen','confirm-reset',()=>{if(valid()&&check.checked&&word.input.value==='WISSEN')void confirmLocalReset(captured);}),
        button('Annuleren','cancel-reset',()=>{if(settingsOffer===captured){hidePrivate();showSessionControls('Reset geannuleerd. Kluis behouden.');}}),
        button('Vergrendelen','lock',()=>void lock()));
    }catch(error){
      if(prepared)current.cancelReset(prepared.confirmation);
      if(!controller.signal.aborted&&canShow()){showSessionControls('Kluis afgeschermd.');fail(error);}
    }finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function confirmLocalReset(captured){
    if(resetPrepared!==captured||settingsOffer!==captured||busy||closing||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=session;resetPrepared=null;settingsOffer=null;busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Lokale kluis wissen.');
    let locking,message='';
    try{
      if(current.getStorageStatus().durableRevision!==captured.revision)throw new Error('Verouderde resetbevestiging.');
      await current.confirmReset(captured.confirmation,{confirmed:true,signal:controller.signal});
      if(!controller.signal.aborted&&canShow())message='Lokale reset bevestigd. Controleer de kluisstatus voordat je opnieuw begint.';
    }catch(error){
      if(!controller.signal.aborted&&canShow())message='Reset niet bevestigd. Controleer de actuele kluisstatus; er wordt niets automatisch opnieuw aangemaakt.';
    }finally{
      if(!current.getStorageStatus().closed)current.cancelReset(captured.confirmation);
      locking=lock();
      if(attempt===controller)attempt=null;
      finishBusy();
    }
    await locking;
    if(!session&&canShow()&&message)notice.textContent=message;
  }
  // Security offers belong to one authenticated, durable revision. The
  // app context never receives password operations or key material.
  async function openSecurity(){
    if(!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Beveiligingsinstellingen controleren.');
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      await current.flush({signal:controller.signal});
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      const captured=Object.freeze({session:current,revision:current.getStorageStatus().durableRevision});
      const enrolled=current.isPasskeyEnrolled();
      const fields=[field('Huidig wachtwoord','current','password',{required:true,autocomplete:'current-password'}),
        field('Nieuw wachtwoord','next','password',{required:true,minlength:minPasswordLength,autocomplete:'new-password'},true),
        field('Herhaal nieuw wachtwoord','confirm','password',{required:true,autocomplete:'new-password'})];
      const form=h('form',{class:'stack',dataset:{action:'change-password'}},passwordAccountHint(),fields.map(f=>f.element),
        h('button',{type:'submit',class:'btn btn-primary'},'Wachtwoord wijzigen'));
      settingsOffer=captured;
      const valid=()=>settingsOffer===captured&&!busy&&!closing&&canShow()&&enforceIdle();
      form.addEventListener('submit',event=>{
        event.preventDefault();if(!valid())return;
        const values=Object.fromEntries(fields.map(({input})=>[input.name,input.value]));
        for(const {input} of fields)clearField(input);
        if(!values.current||values.next.length<minPasswordLength||values.next!==values.confirm){
          notice.textContent='Vul je huidige wachtwoord in en herhaal een nieuw wachtwoord van minimaal '+minPasswordLength+' tekens.';return;
        }
        void changeSecurity(captured,'password',values);
      });
      const passkeys=h('section',{'aria-label':'Passkeybeheer'},h('p',{},enrolled?'Passkey op dit apparaat ingesteld.':'Geen passkey op dit apparaat ingesteld.'));
      if(enrolled){
        const confirmed=h('input',{type:'checkbox',name:'disablePasskey'});
        passkeys.append(h('label',{},confirmed,' Ik weet mijn wachtwoord en wil passkey-ontgrendeling op dit apparaat uitschakelen.'),
          button('Passkey uitschakelen','disable-passkey',()=>{if(valid()&&confirmed.checked)void changeSecurity(captured,'disable');}));
      }else{
        passkeys.append(button('Nieuwe passkey instellen','new-passkey',()=>{if(valid())void changeSecurity(captured,'new');}),
          button('Bestaande passkey koppelen','existing-passkey',()=>{if(valid())void changeSecurity(captured,'existing');}));
      }
      replaceAuth(h('p',{},'Beveiliging. Na een geslaagde wijziging wordt de kluis vergrendeld.'),form,passkeys,
        button('Annuleren','cancel-security',()=>{if(settingsOffer===captured){settingsOffer=null;showSessionControls('Kluis afgeschermd.');}}),
        button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(!controller.signal.aborted&&canShow()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function changeSecurity(captured,action,values){
    if(settingsOffer!==captured||busy||closing||updateRequired||policyUnconfirmed||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=session;settingsOffer=null;busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow();
    showSessionControls('Beveiligingswijziging uitvoeren.');
    let locking=null,message='';
    try{
      if(current.getStorageStatus().durableRevision!==captured.revision)
        throw new Error('Verouderde beveiligingsinstellingen.');
      if(action==='password')await current.changePassword(values.current,values.next,{signal:controller.signal});
      else await current.changePasskey(action,{signal:controller.signal});
      if(live())message=action==='password'?'Wachtwoord lokaal gewijzigd. Ontgrendel opnieuw en synchroniseer om de wijziging te delen.':
        action==='disable'?'Passkey-ontgrendeling op dit apparaat uitgeschakeld. De passkey in je wachtwoordbeheer is niet verwijderd.':
        'Passkey ingesteld op dit apparaat. Ontgrendel opnieuw.';
      locking=lock();
    }catch(error){
      const status=current.getStorageStatus();
      if(!live()||status.pending||status.blocked||status.durableRevision!==captured.revision)locking=lock();
      else message=errorText(error);
    }finally{
      if(values){values.current='';values.next='';values.confirm='';}
      if(attempt===controller)attempt=null;
      finishBusy();
      if(session===current&&!lockRequest){showSessionControls('Kluis afgeschermd.');if(live())notice.textContent=message;}
    }
    if(locking){
      await locking;
      if(!session&&canShow()&&message)notice.textContent=message;
    }
  }
  // Device policy settings are deliberately independent of the remote
  // connection form. No network request or automatic synchronization.
  async function openDevicePolicy(){
    if(!session||busy||closing||updateRequired||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Apparaatinstellingen controleren.');
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      const settings=await current.getDeviceSettings({signal:controller.signal});
      if(controller.signal.aborted||session!==current||!canShow()||!enforceIdle())return;
      const revision=current.getStorageStatus().durableRevision;
      const minutes=field('Automatisch vergrendelen na (minuten, 0 = uit)','autoLockMinutes','number',
        {required:true,min:0,step:'any',value:Number.isFinite(settings?.autoLockMinutes)&&settings.autoLockMinutes>=0?settings.autoLockMinutes:defaultAutoLockMinutes});
      const auto=syncDelayMs?h('input',{type:'checkbox',name:'autoSync',checked:settings?.autoSync===true}):null;
      const form=h('form',{class:'stack',dataset:{action:'device-policy-settings'}},minutes.element,
        auto?h('label',{},auto,' Automatisch synchroniseren na wijzigingen tijdens actief gebruik.'):null,
        h('button',{type:'submit',class:'btn btn-primary'},'Apparaatinstellingen opslaan'));
      const captured=Object.freeze({session:current,revision});
      settingsOffer=captured;
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(settingsOffer!==captured||busy||!canShow()||!enforceIdle())return;
        const value=minutes.input.valueAsNumber;
        if(!Number.isFinite(value)||value<0){notice.textContent='Kies een geldige termijn vanaf nul minuten.';return;}
        const patch={autoLockMinutes:value,...(auto?{autoSync:auto.checked}:{})};
        void saveDevicePolicy(captured,patch);
      });
      replaceAuth(h('p',{},'Deze instellingen gelden alleen op dit apparaat.'),form,
        button('Annuleren','cancel-policy',()=>{if(settingsOffer===captured){settingsOffer=null;showSessionControls('Kluis afgeschermd.');}}),
        button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(!controller.signal.aborted&&canShow()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function saveDevicePolicy(captured,patch){
    if(settingsOffer!==captured||busy||closing||updateRequired||session!==captured.session||!canShow()||!enforceIdle())return;
    const current=session;
    settingsOffer=null;busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow();
    showSessionControls('Apparaatinstellingen opslaan.');
    let message='',revision=null;
    try{
      if(current.getStorageStatus().durableRevision!==captured.revision)
        throw new Error('Verouderde apparaatinstellingen.');
      revision=beginPolicyWrite(current);
      const saved=await current.updateDeviceSettings(previous=>({...previous,...patch}),{signal:controller.signal});
      if(live()){
        confirmPolicyWrite(current,saved);
        message='Apparaatinstellingen opgeslagen.';
      }else unconfirmedPolicyWrite(current,revision,false);
    }catch(error){if(revision!==null)unconfirmedPolicyWrite(current,revision,live());if(live())message='Apparaatinstellingen niet bevestigd. Controleer de opslag.';}
    finally{
      if(attempt===controller)attempt=null;
      finishBusy();
      if(session===current&&!lockRequest){showSessionControls('Kluis afgeschermd.');if(live())notice.textContent=message;}
    }
  }
  // Configuration is a separate, one-shot operation. No automatic PUT,
  // credential display, or reuse of a detached/retired form.
  async function openConnection(){
    if(!syncOptions||!session||busy||closing||updateRequired||!canShow())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    showSessionControls('Verbindingsinstellingen controleren.');
    try{
      await Promise.all([...draining]);
      if(controller.signal.aborted||session!==current||!canShow())return;
      const settings=await current.getDeviceSettings({signal:controller.signal});
      if(controller.signal.aborted||session!==current||!canShow())return;
      const revision=current.getStorageStatus().durableRevision;
      const previous=settings?.github;
      const form=h('form',{class:'stack',dataset:{action:'connection-settings'}});
      const fields=['owner','repo','branch','path'].map((name,i)=>field(
        ['Eigenaar','Repository','Branch','Bestandspad'][i],name,'text',{required:true,autocomplete:'off',value:previous?.[name]??syncDefaults[name]??''}));
      const token=field('Nieuw toegangstoken (leeg laat bestaand token staan)','token','password',{autocomplete:'new-password'});
      const publicOkay=h('input',{type:'checkbox',name:'publicOkay'});
      for(const entry of [...fields,token])form.append(entry.element);
      form.append(h('label',{},publicOkay,' Ik accepteer een openbare repository (gegevens blijven versleuteld).'),
        h('button',{type:'submit',class:'btn btn-primary'},'Verbinding controleren en opslaan'));
      const captured=Object.freeze({session:current,revision});
      settingsOffer=captured;holdable.set(captured,[form]);
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(settingsOffer!==captured||busy||!canShow())return;
        const github=Object.fromEntries(fields.map(({input})=>[input.name,input.value.trim()]));
        github.path=github.path.replace(/^\/+/, '');
        github.token=token.input.value.trim();
        token.input.value='';
        if(!['owner','repo','branch','path'].every(key=>github[key])){
          notice.textContent='Vul alle bestemmingsvelden in.';return;
        }
        void saveConnection(captured,github,publicOkay.checked);
      });
      replaceAuth(h('p',{},'Verbinding instellen. Opslaan synchroniseert nog niet.'),form);
      if(previous?.token){
        const confirm=h('input',{type:'checkbox'});
        auth.append(h('label',{},confirm,' Synchronisatie op dit apparaat uitschakelen; het externe bestand blijft bestaan.'),
          button('Verbinding verwijderen','disconnect',()=>{
            if(settingsOffer===captured&&confirm.checked)void saveConnection(captured,null,false);
          }));
      }
      auth.append(button('Annuleren','cancel-connection',()=>{
        if(settingsOffer!==captured)return;
        settingsOffer=null;showSessionControls('Kluis afgeschermd.');
      }),button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(!controller.signal.aborted&&canShow()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function saveConnection(captured,github,publicOkay){
    if(settingsOffer!==captured||busy||closing||updateRequired||!canShow()||session!==captured.session)return;
    settingsOffer=null;
    const current=session;
    busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow();
    showSessionControls('Verbinding controleren.');
    let message='',revision=null;
    try{
      if(current.getStorageStatus().durableRevision!==captured.revision)
        throw new Error('Verouderde verbindingsinstellingen.');
      const previous=await current.getDeviceSettings({signal:controller.signal});
      if(!live())return;
      if(github){
        github={...github,token:github.token||previous?.github?.token||''};
        if(!github.token)throw new Error('Toegangstoken ontbreekt.');
        const repo=await createClient({...github,signal:controller.signal}).checkRepo();
        if(!live())return;
        if(repo.private!==true&&!publicOkay){
          message='Openbare of onbevestigde repository. Geef eerst expliciet toestemming.';return;
        }
      }
      if(!live()||current.getStorageStatus().durableRevision!==captured.revision)return;
      revision=beginPolicyWrite(current);
      const saved=await current.updateDeviceSettings(settings=>({...settings,github}),{signal:controller.signal});
      if(live())confirmPolicyWrite(current,saved);else unconfirmedPolicyWrite(current,revision,false);
      if(live())message=github?'Verbinding opgeslagen. Synchroniseer bewust via Nu synchroniseren.':
        'Verbinding verwijderd. Het externe bestand is niet gewijzigd.';
    }catch(error){
      if(revision!==null)unconfirmedPolicyWrite(current,revision,live());
      if(live())message='Verbinding niet bevestigd. Controleer de instellingen en opslag.';
    }finally{
      if(attempt===controller)attempt=null;
      finishBusy();
      if(session===current&&!lockRequest){showSessionControls('Kluis afgeschermd.');if(live())notice.textContent=message;}
    }
  }
  // Device administration uses the existing Core deletion ledger, never
  // a second registry. A detached confirmation cannot authorize a write.
  async function openSyncDevices(){
    if(!syncOptions||!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    busy=true;binding?.hide();hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow()&&enforceIdle();
    showSessionControls('Gekoppelde apparaten controleren.');
    try{
      await Promise.all([...draining]);if(!live())return;
      const settings=await current.getDeviceSettings({signal:controller.signal});
      if(!live())return;
      if(!settings?.github?.token){showSessionControls('Stel eerst de synchronisatie in.');return;}
      const observed=await current.readSyncDevices({signal:controller.signal});
      if(!live()||observed.durableRevision!==current.getStorageStatus().durableRevision)return;
      if(!observed.devices){showSessionControls('Synchroniseer eerst dit apparaat om de apparaatidentiteit te bevestigen.');return;}
      const captured=Object.freeze({session:current,revision:observed.durableRevision});
      settingsOffer=captured;
      const list=h('div',{class:'stack',dataset:{action:'sync-device-list'}});
      const dateLabel=value=>Number.isFinite(value)&&value>0&&value<=8.64e15?new Date(value).toLocaleString('nl-NL'):'Onbekend';
      const valid=()=>settingsOffer===captured&&session===current&&!busy&&!closing&&!updateRequired&&!policyUnconfirmed&&canShow()&&enforceIdle()&&
        current.getStorageStatus().durableRevision===captured.revision&&auth.contains(list);
      for(const device of observed.devices){
        const label=device.current?'Dit apparaat':'Apparaat '+device.id.slice(0,8);
        const description=device.deactivatedAt?'Afgemeld op '+dateLabel(device.deactivatedAt):device.lastSeenAt?
          'Laatst gezien '+dateLabel(device.lastSeenAt):'Nog niet gesynchroniseerd';
        const row=h('section',{class:'stack'},h('strong',{},label),h('p',{class:'hint'},description),
          h('p',{class:'hint'},device.deletionCount?'Verwijderingen bevestigd: '+device.acknowledgedCount+' van '+device.deletionCount:'Geen openstaande verwijderbevestigingen'));
        if(!device.current&&device.registered&&!device.deactivatedAt){
          const confirm=h('input',{type:'checkbox'});
          const action=button('Afmelden','deactivate-device',()=>{
            if(valid()&&row.contains(action)&&confirm.checked)void confirmDeviceDeactivation(captured,device.id);
          });
          row.append(h('label',{},confirm,' Ik wil dit apparaat afmelden. Niet-gesynchroniseerde wijzigingen op dat apparaat gaan niet mee. Het apparaat kan daarna alleen als nieuw apparaat opnieuw worden gekoppeld.'),action);
        }
        list.append(row);
      }
      replaceAuth(h('p',{},'Gekoppelde apparaten'),list,
        button('Annuleren','cancel-sync-devices',()=>{if(valid()){hidePrivate();showSessionControls('Kluis afgeschermd.');}}),
        button('Vergrendelen','lock',()=>void lock()));
    }catch(error){if(live()){showSessionControls('Kluis afgeschermd.');fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function confirmDeviceDeactivation(captured,deviceId){
    if(settingsOffer!==captured||session!==captured.session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session;settingsOffer=null;busy=true;hidePrivate();
    const controller=new AbortController();attempt=controller;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow()&&enforceIdle();
    let committed=false;
    showSessionControls('Afmelding lokaal opslaan.');
    try{
      await current.deactivateSyncDevice(deviceId,{expectedRevision:captured.revision,confirmed:true,signal:controller.signal});
      committed=true;
    }catch(error){if(live())fail(error);}
    finally{
      if(attempt===controller)attempt=null;finishBusy();
      if(session===current&&!lockRequest)showSessionControls('Kluis afgeschermd.');
    }
    if(!committed||!live())return;
    // The user's confirmed action includes an ordinary foreground sync
    // when online. Offline or interrupted confirmation remains durably dirty.
    if(navigator.onLine)await syncAction(true);
    else notice.textContent='Afmelding lokaal opgeslagen. Synchronisatie is nog niet bevestigd.';
  }
  // No polling or render-time durable reads. Each explicit status/sync action
  // retires app writes first and captures settings from the current session.
  async function syncAction(run,automatic=false,returning=false){
    if(!syncOptions||!session||busy||closing||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    const current=session,status=current.getStorageStatus();
    if(status.closed||status.pending||status.blocked)return;
    binding?.hide();if(!parked)hidePrivate();
    busy=true;
    const controller=new AbortController();attempt=controller;
    if(run)syncAttempt=controller;
    showSessionControls(run?'Synchronisatie wordt uitgevoerd.':'Synchronisatiestatus controleren.');
    let observation=null,message='',failed=false;
    const live=()=>session===current&&!closing&&!controller.signal.aborted&&canShow();
    try{
      await Promise.all([...draining]);
      if(!live())return;
      const settings=await current.getDeviceSettings({signal:controller.signal});
      if(!live())return;
      const configured=!!settings?.github?.token;
      let due=true;
      if(returning&&configured&&navigator.onLine){
        const meta=await current.readSyncStatus({signal:controller.signal});
        if(!live()||!enforceIdle()||meta.durableRevision!==current.getStorageStatus().durableRevision)return;
        const age=meta.lastSyncAt===null?Infinity:Date.now()-meta.lastSyncAt;
        due=meta.dirty||age<0||age>30000;
      }
      if(run&&due&&configured&&navigator.onLine&&(!automatic||settings.autoSync===true)){
        // A sync writes a new revision even without news, and it can fail or
        // be interrupted after that. Keep what the waiting view shows, so
        // unpark() can compare; hidePrivate() discards it with the view.
        if(parked&&parked.revision===current.getDataRevision())parked.shown=current.getData();
        await current.syncNow({...syncOptions,settings:settings.github,signal:controller.signal});
        if(live())syncFailed=false;
      }
      if(!live())return;
      const meta=await current.readSyncStatus({signal:controller.signal});
      if(!live()||meta.durableRevision!==current.getStorageStatus().durableRevision)return;
      observation={revision:meta.durableRevision,mutationEpoch,status:describeSync({configured,online:navigator.onLine,meta,storage:current.getStorageStatus()})};
    }catch(error){
      failed=true;if(run&&session===current&&!controller.signal.aborted)syncFailed=true;
      if(error?.name==='UpdateRequiredError'){updateRequired=true;hidePrivate();}
      if(live())message=updateRequired?'Synchronisatie vereist een nieuwere appversie.':
        'Synchronisatie of statuscontrole niet bevestigd. Controleer de verbinding en opslag.';
    }finally{
      if(attempt===controller)attempt=null;
      if(syncAttempt===controller)syncAttempt=null;
      if(run&&controller.signal.aborted&&parked)parked.autoSync=true; // an interrupted sync may follow later
      const storage=current.getStorageStatus();
      if(session===current&&(storage.pending||storage.blocked))hidePrivate(); // a storage fault does not keep the view
      finishBusy();
      if(session===current&&!lockRequest)showSessionControls('Kluis afgeschermd.');
    }
    if(!live()||updateRequired)return;
    const storage=current.getStorageStatus();
    if(storage.pending||storage.blocked){if(message)notice.textContent=message;return;}
    // An uncertain or cancelled upload is not an acknowledgement. On an
    // ordinary error leave covered; user may explicitly reveal or retry.
    if(failed){notice.textContent=message;return;}
    await reveal();
    if(!live()||covered||!observation||mutationEpoch!==observation.mutationEpoch||current.getStorageStatus().durableRevision!==observation.revision)return;
    const labels={off:'Synchronisatie niet ingesteld.',offline:'Offline; synchronisatie niet uitgevoerd.',
      pending:'Lokale wijzigingen wachten op synchronisatie.',unconfirmed:'Nog geen bevestigde synchronisatie.',
      ok:'Synchronisatie bevestigd.'};
    const observed=observation.status;
    notice.textContent=(labels[observed.state]??'Synchronisatiestatus onbekend.')+
      (observed.lastSyncAt!==null?' Laatst bevestigd: '+new Date(observed.lastSyncAt).toLocaleString('nl-NL')+'.':'');
  }
  function requestPersistentStorage(active){
    if(!persistentStorage||persistenceChecked||!active())return;
    const storage=navigator.storage;
    if(typeof storage?.persisted!=='function'||typeof storage.persist!=='function')return;
    persistenceChecked=true;
    // A browser preference is not a durable write, and a denial is not a
    // storage failure. Never request after this authenticated view retires.
    void Promise.resolve().then(()=>active()?storage.persisted():null).then(already=>{
      if(already===false&&active())return storage.persist();
    }).catch(()=>{});
  }
  function setCovered(value){
    if(value){
      // The private view is already gone while one of these forms is open.
      if(covered&&(heldForms()||parked&&!pageSuspended))return;
      if(!park())hidePrivate();
      if(session)showSessionControls(closing?'De kluis blijft afgeschermd.':'Kluis afgeschermd.');
      return;
    }
    if(!session||closing||updateRequired||policyUnconfirmed||!canShow())throw new Error('Geen actuele sessie.');
    if(unpark())return;
    // First retire the old app capability. Render while the DOM is hidden.
    // The gate has already confirmed the durable revision.
    hidePrivate();covered=false;
    const current=session;
    let nav=null,settingsPage=null,settingsOpen=false,viewEpoch=0,panelEpoch=0;
    const appRoot=sharedHeader?h('main',{id:'app-root',class:'app-root app-content'}):h('div',{class:'app-content'});
    const onboardingNotice=onboarding?h('div',{...(sharedHeader?{id:'app-notice'}:{}),class:'notice',hidden:true,dataset:{action:'passkey-onboarding'}}):null;
    // base.css deliberately hides #app-root while settings are selected.
    // Use a separate sibling for settings; never leave previous private
    // app content hidden in the DOM.
    const settingsRoot=sharedHeader?h('section',{class:'settings stack',hidden:true,'aria-label':'Instellingen'}):appRoot;
    const panel=h('section',{hidden:true,'aria-label':'Centrale instellingen',dataset:{action:'shell-settings-panel'}});
    const canAccess=()=>session===current&&!closing&&!covered&&canShow()&&enforceIdle();
    const active=()=>owner?.ctx===context&&canAccess();
    const centralPages=[
      {id:'device',label:'Apparaatinstellingen',open:()=>void openDevicePolicy()},
      ...(syncOptions?[sharedHeader?{id:'sync',label:'Synchronisatie'}:{id:'sync',label:'Synchronisatie',open:()=>void openConnection()}]:[]),
      {id:'security',label:'Beveiliging',open:()=>void openSecurity()},
      {id:'backup',label:'Back-up',open:()=>openBackup()},
      ...(aboutPage?[{id:'about',label:'Over deze app'}]:[]),
      {id:'danger',label:'Dit apparaat wissen',open:()=>void openReset()}
    ];
    const availablePages=[...centralPages,...appPages];
    const orderedPages=menuOrder?menuOrder.map(id=>availablePages.find(p=>p.id===id)):availablePages;
    const showShellSettings=group=>{
      if(!hasSettingsPanel||!active())return;
      const generation=++panelEpoch;
      panel.replaceChildren();
      panel.hidden=!group;
      if(!group)return;
      const selected=centralPages.filter(p=>group==='all'||group===p.id);
      panel.hidden=selected.length===0;
      for(const entry of selected)panel.append(button(entry.label,'shell-group-'+entry.id,()=>{
        if(active()&&panelEpoch===generation&&!panel.hidden)openSettings(entry.id);
      }));
    };
    const leaveSettings=()=>{
      if(!active())return;
      settingsOpen=false;settingsPage=null;viewEpoch++;showShellSettings(null);
      nav?.hideSettings();renderCurrent();
    };
    const openSettings=(page)=>{
      if(!active()||!owner.isIdle())return;
      closeSyncDetails();
      // Preserve the legacy settings lifecycle before any new controls or
      // private page are rendered. A listener can retire the current scope.
      document.dispatchEvent(new CustomEvent('settings:open',{detail:{section:page}}));
      if(!active()||!owner.isIdle())return;
      const central=centralPages.find(p=>p.id===page);
      if(central?.open)return central.open();
      settingsPage=(page==='about'&&aboutPage)||(page==='sync'&&sharedHeader&&syncOptions)||appPages.some(p=>p.id===page)?page:null;
      settingsOpen=true;viewEpoch++;showShellSettings(null);
      nav?.showSettings();renderCurrent();
    };
    const ui={
      get screen(){return nav?.screen??null;},
      get syncConfigured(){const status=current.getStorageStatus();return !!syncOptions&&syncConfigured&&!policyUnconfirmed&&!updateRequired&&!status.closed&&!status.pending&&!status.blocked;},
      go:id=>nav?.select(id),
      setBadge:(id,count)=>nav?.setBadge(id,count),
      openSettings,showShellSettings,
      toast(message,kind='info'){notice.dataset.kind=kind;notice.textContent=String(message);},
      confirm:message=>window.confirm(message)
    };
    owner=createIndexedVaultAppContext({session:current,canAccess,ui,sync:syncOptions,
      onUpdateRequired:()=>{if(session===current){updateRequired=true;binding?.hide();hidePrivate();showSessionControls('Synchronisatie vereist een nieuwere appversie.');}},
      onSyncDataChanged:()=>{
        if(owner?.ctx!==context||!canAccess())return;
        cancelAutoSync();mutationEpoch++;notice.textContent='';
        try{renderCurrent();}catch(error){binding?.hide();hidePrivate();showSessionControls('Kluis afgeschermd.');throw error;}
      },
      onStorageFault:error=>storageFault(error,current),
      onMutation:()=>{if(session===current&&!covered){deferAutoSync();mutationEpoch++;notice.textContent='';}},
      onDataCommitted:()=>{
        // A confirmed local mutation is visible without depending on sync.
        if(!active())return;
        const status=current.getStorageStatus();
        if(status.closed||status.busy||status.pending||status.blocked){
          storageFault(new Error('Opslag niet bevestigd.'),current);return;
        }
        renderCurrent();
        if(active())autoDeferred=autoEnabled;
      },
      onSettingsStarted:()=>beginPolicyWrite(current),
      onSettingsCommitted:settings=>confirmPolicyWrite(current,settings),
      onSettingsFailed:(revision,active)=>unconfirmedPolicyWrite(current,revision,active),
      onQueueChanged:()=>{
        if(!active())return;
        if(autoDeferred&&owner.isIdle()){
          autoDeferred=false;
          const status=current.getStorageStatus();
          if(!status.closed&&!status.busy&&!status.pending&&!status.blocked)scheduleAutoSync(current);
        }
        refreshHeaderStatus();
      }});
    const context=owner.ctx;
    let headerSync=null,syncDialog=null;
    const closeSyncDetails=()=>{
      const previous=syncDialog;syncDialog=null;
      if(previous){if(previous.dialog.open)previous.dialog.close();previous.dialog.remove();}
    };
    const syncLabels={off:'Synchronisatie niet ingesteld',offline:'Offline',pending:'Lokale wijzigingen wachten op synchronisatie',
      unconfirmed:'Nog geen bevestigde synchronisatie',ok:'Synchronisatie bevestigd',error:'Synchronisatie mislukt',
      blocked:'Synchronisatie geblokkeerd','storage-error':'Lokale opslag niet bevestigd',syncing:'Synchronisatie wordt uitgevoerd'};
    const showTimestamp=(node,time)=>{
      if(time===null){node.textContent='Onbekend';return;}
      node.replaceChildren(h('time',{datetime:new Date(time).toISOString()},new Date(time).toLocaleString('nl-NL')));
    };
    const refreshHeaderStatus=()=>{
      if(!headerSync||!active())return;
      // Clear any old confirmation before computing the new presentation.
      // No full IndexedDB read here; only the last confirmed local revision.
      headerSync.dataset.state='off';
      headerSync.setAttribute('aria-label','Synchronisatie: status niet bevestigd');
      headerSync.title=headerSync.getAttribute('aria-label');
      const configured=ui.syncConfigured,storage=current.getStorageStatus();
      let meta=null;
      if(owner.isIdle()&&!policyUnconfirmed&&!storage.closed&&!storage.busy&&!storage.pending&&!storage.blocked){
        try{meta=current.getConfirmedSyncStatus();}catch{/* Show unknown, not a previous acknowledgement. */}
      }
      const observed=describeSync({configured,online:navigator.onLine,blocked:storage.blocked,failed:syncFailed,meta,storage});
      const unknown=configured&&!meta;
      const label=unknown?'Synchronisatiestatus niet bevestigd':syncLabels[observed.state]??'Synchronisatiestatus onbekend';
      const colors={offline:observed.dirty?'pending':'off',unconfirmed:'off',blocked:'error','storage-error':'error'};
      headerSync.dataset.state=unknown?'off':colors[observed.state]??observed.state;
      headerSync.title=label+(observed.state==='ok'&&!unknown?' '+new Date(observed.lastSyncAt).toLocaleString('nl-NL'):'');
      headerSync.setAttribute('aria-label',(headerSyncDetails?'Synchronisatiedetails: ':'Synchroniseren: ')+headerSync.title);
      if(!syncDialog)return;
      const {phase,confirmed,changed,local,action}=syncDialog;
      phase.textContent=label;
      showTimestamp(confirmed,configured&&!unknown?observed.lastSyncAt:null);
      if(changed){
        let time=null;
        if(meta)try{time=resolveMutationTimestamp(mutationTimestamp,current.getData());}catch{/* Unknown. */}
        showTimestamp(changed,time);
      }
      local.textContent=!meta?'Lokale status niet bevestigd':observed.pendingStorage?'Lokale opslag nog niet bevestigd':
        observed.dirty?'Lokale wijzigingen wachten op synchronisatie':'Geen openstaande lokale wijzigingen';
      action.textContent=configured?'Nu synchroniseren':'Synchronisatie instellen';
      action.setAttribute('aria-disabled',String(!owner.isIdle()||policyUnconfirmed||storage.busy||storage.pending||storage.blocked||
        (configured&&(!navigator.onLine||!meta))));
    };
    const openSyncDetails=()=>{
      if(!active()||!owner.isIdle()||syncDialog)return;
      const phase=h('p',{role:'status'}),confirmed=h('dd'),changed=mutationTimestamp?h('dd'):null,local=h('p',{class:'hint'});
      const action=button('Nu synchroniseren','sync-details-action',()=>{
        if(!active()||syncDialog?.dialog!==dialog||!dialog.open||!owner.isIdle()||action.getAttribute('aria-disabled')==='true')return;
        if(ui.syncConfigured){if(navigator.onLine)void syncAction(true);}
        else{closeSyncDetails();openSettings('sync');}
      });
      const close=button('Sluiten','sync-details-close',()=>{if(syncDialog?.dialog===dialog)closeSyncDetails();});
      close.autofocus=true;
      const dialog=h('dialog',{class:'sheet',id:'dlg-core-sync-details','aria-labelledby':'core-sync-title'},
        h('header',{class:'sheet-header'},h('h2',{id:'core-sync-title'},'Synchronisatie')),
        h('div',{class:'sheet-body'},phase,h('dl',{},h('dt',{},'Laatst bevestigd'),confirmed,
          changed&&h('dt',{},'Laatste bekende gegevensmutatie'),changed),local,h('div',{class:'button-row'},action,close)));
      dialog.addEventListener('close',()=>{if(syncDialog?.dialog===dialog)closeSyncDetails();});
      syncDialog={dialog,phase,confirmed,changed,local,action};
      privateRoot.append(dialog);
      refreshHeaderStatus();
      try{dialog.showModal();}catch{closeSyncDetails();}
    };
    // A platform capability probe is only advisory. It never authenticates
    // or enrols, and an asynchronous result cannot survive a retired view.
    const onboardingLive=()=>active()&&!privateRoot.hidden&&!busy&&!updateRequired&&!policyUnconfirmed&&!settingsOpen&&!syncDialog&&
      onboardingNotice&&privateRoot.contains(onboardingNotice);
    const offerPasskey=async()=>{
      if(!onboardingNotice||!onboardingLive())return;
      try{
        if(current.isPasskeyEnrolled()||onboardingDismissed||(!preferExistingPasskey&&onboarding.isDismissed()))return;
        if(await onboarding.isSupported()!==true||!onboardingLive()||current.isPasskeyEnrolled()||onboardingDismissed||
          (!preferExistingPasskey&&onboarding.isDismissed()))return;
        const preferExisting=preferExistingPasskey;
        const choose=(action,control)=>{
          if(!onboardingLive()||onboardingNotice.hidden||!onboardingNotice.contains(control)||!owner.isIdle()||draining.size)return;
          if(current.isPasskeyEnrolled())return;
          document.dispatchEvent(new CustomEvent('settings:open',{detail:{section:'security'}}));
          if(!onboardingLive()||!owner.isIdle()||draining.size)return;
          const status=current.getStorageStatus();
          if(status.closed||status.busy||status.pending||status.blocked||current.isPasskeyEnrolled())return;
          const captured=Object.freeze({session:current,revision:status.durableRevision});
          settingsOffer=captured;preferExistingPasskey=false;
          // Reuse the security route, including the explicit lock following
          // registration and the existing PRF/CAS/privacy checks.
          void changeSecurity(captured,action);
        };
        const enable=button('Nieuwe passkey','onboarding-new',()=>choose('new',enable));
        const existing=button('Bestaande gebruiken','onboarding-existing',()=>choose('existing',existing));
        (preferExisting?existing:enable).classList.add('btn-primary');
        const later=button('Niet nu','onboarding-later',()=>{
          if(!onboardingLive()||onboardingNotice.hidden||!onboardingNotice.contains(later))return;
          onboardingDismissed=true;preferExistingPasskey=false;
          onboardingNotice.hidden=true;onboardingNotice.replaceChildren();
          try{onboarding.dismiss();}catch{/* Session-only dismissal. */}
        });
        onboardingNotice.replaceChildren(h('p',{},h('strong',{},'Sneller ontgrendelen?'),
          ' Gebruik Face ID, Touch ID of een passkey. Je kluis wordt na het instellen vergrendeld. Je wachtwoord blijft beschikbaar.'),
          h('div',{class:'button-row'},...(preferExisting?[existing,enable,later]:[enable,existing,later])));
        onboardingNotice.hidden=false;
      }catch{/* Capability or preference unavailable: keep password fallback. */}
    };
    const renderCurrent=()=>{
      if(!active())return;
      try{
        let result;
        shownRevision=current.getDataRevision();
        refreshHeaderStatus();
        if(settingsOpen){
          if(onboardingNotice)onboardingNotice.hidden=true;
          if(sharedHeader){appRoot.replaceChildren();appRoot.hidden=true;settingsRoot.hidden=false;}
          const generation=++viewEpoch;
          const valid=()=>active()&&settingsOpen&&viewEpoch===generation;
          const title=centralPages.find(p=>p.id===settingsPage)?.label??appPages.find(p=>p.id===settingsPage)?.label??'Instellingen';
          const heading=h('h2',{tabindex:'-1'},title);
          const content=h(appPages.some(p=>p.id===settingsPage)?'section':'div',{class:'stack'});
          settingsRoot.replaceChildren(heading,button('Terug','settings-back',()=>{
            if(!valid())return;
            if(settingsPage)openSettings();else leaveSettings();
          }),content);
          if(settingsPage==='about'){
            const message=h('p',{role:'status','aria-live':'polite'});
            const checkButton=button('Zoek naar updates','check-update',async()=>{
              if(!valid()||!content.contains(checkButton)||checkButton.disabled)return;
              checkButton.disabled=true;message.textContent='Controleren op updates…';
              try{
                const outcome=await aboutPage.checkUpdate();
                if(!valid()||!content.contains(checkButton))return;
                const labels={available:'Nieuwe versie gevonden. Gebruik het updateaanbod.',
                  none:'Geen nieuwe versie gevonden.',offline:'Offline; updatecontrole niet uitgevoerd.',
                  unavailable:'Updatecontrole niet beschikbaar.'};
                message.textContent=labels[outcome]??'Updatecontrole niet bevestigd.';
              }catch{if(valid()&&content.contains(checkButton))message.textContent='Controleren op updates is mislukt.';}
              finally{if(valid()&&content.contains(checkButton))checkButton.disabled=false;}
            });
            content.append(h('p',{},aboutPage.name+' · versie '+aboutPage.version),checkButton,message);
          }else if(settingsPage==='sync'&&sharedHeader&&syncOptions){
            // Central trusted actions; no token or editable connection
            // values in this private settings view.
            const actions=[
              ['Synchronisatiestatus','status',()=>void syncAction(false)],
              ['Nu synchroniseren','now',()=>void syncAction(true)],
              ['Verbinding instellen','connection',()=>void openConnection()],
              ['Ander apparaat koppelen','pair',()=>void openPairOut()],
              ['Gekoppelde apparaten','devices',()=>void openSyncDevices()]
            ];
            for(const [label,id,run] of actions){
              const control=button(label,'settings-sync-'+id,()=>{
                if(valid()&&content.contains(control)&&owner.isIdle())run();
              });
              content.append(control);
            }
          }else if(settingsPage)result=settingsRenderer(settingsPage,content,context);
          else for(const entry of orderedPages)content.append(button(entry.label,'settings-page-'+entry.id,()=>{
            if(valid())openSettings(entry.id);
          }));
          if(valid())heading.focus({preventScroll:true});
        }else{
          if(sharedHeader){settingsRoot.replaceChildren();settingsRoot.hidden=true;appRoot.hidden=false;}
          if(onboardingNotice&&onboardingNotice.childNodes.length)onboardingNotice.hidden=false;
          result=render(appRoot,context);
        }
        if(result&&typeof result.then==='function'){
          Promise.resolve(result).catch(()=>{});
          throw new Error('Asynchroon renderen is niet ondersteund.');
        }
      }catch(error){binding?.hide();hidePrivate();showSessionControls('Kluis afgeschermd.');fail(error);throw error;}
    };
    try{
      owner.activate();
      let layout;
      if(sharedHeader){
        const header=sharedHeader.cloneNode(true);
        const lockButton=header.querySelector('#btn-lock');
        headerSync=header.querySelector('#btn-sync');
        const liveControl=control=>active()&&!privateRoot.hidden&&privateRoot.contains(control);
        lockButton.addEventListener('click',()=>{if(liveControl(lockButton))void lock();});
        headerSync.hidden=!syncOptions;
        if(headerSyncDetails)headerSync.setAttribute('aria-haspopup','dialog');else headerSync.removeAttribute('aria-haspopup');
        headerSync.addEventListener('click',()=>{
          if(!syncOptions||!liveControl(headerSync)||!owner.isIdle())return;
          if(headerSyncDetails)openSyncDetails();else if(ui.syncConfigured)void syncAction(true);else openSettings('sync');
        });
        layout=h('div',{id:'screen-app',class:'screen'},header,
          h('div',{class:'app-main'},onboardingNotice,appRoot,settingsRoot,hasSettingsPanel?panel:null));
      }else layout=h('div',{},onboardingNotice,appRoot,hasSettingsPanel?panel:null);
      privateRoot.append(layout);
      if(navigation){
        nav=navigation.createNav({screens:navigation.screens,host:layout,
          isCurrent:active,
          onChange:()=>{closeSyncDetails();settingsOpen=false;settingsPage=null;viewEpoch++;showShellSettings(null);renderCurrent();},
          onSettings:()=>openSettings(),onLeaveSettings:()=>{}});
      }
      renderCurrent();
      if(owner?.ctx!==context||!canAccess())return;
      view={session:current,owner,render:renderCurrent,refresh:refreshHeaderStatus};
      privateRoot.hidden=false;refreshVisibleSync=refreshHeaderStatus;notice.textContent='';showSessionControls();
      requestPersistentStorage(active);void offerPasskey();
    }catch(error){hidePrivate();showSessionControls('Kluis afgeschermd.');throw error;}
  }
  async function reveal(){
    if(!binding||resumeSyncOffer||heldForms()||closing||busy||updateRequired||policyUnconfirmed||!canShow()||!enforceIdle())return;
    try{await binding.reveal();}catch(error){fail(error);}
  }
  function attach(opened){
    session=opened;resumeSyncOffer=null;autoEnabled=false;syncConfigured=false;syncFailed=false;policyUnconfirmed=false;cancelAutoSync();
    binding=bindIndexedVaultShellLifecycle({session:opened,setCovered,
      canReveal:()=>session===opened&&!resumeSyncOffer&&!heldForms()&&!closing&&!busy&&!updateRequired&&!policyUnconfirmed&&canShow()&&enforceIdle(),
      onResume:resumeForeground,
      abortRequests:()=>retireContext(),onError:fail});
  }
  function lock(){
    if(lockRequest)return lockRequest.promise;
    if(!session)return Promise.resolve();
    let resolve;
    const promise=new Promise(done=>{resolve=done;});
    lockRequest={promise,resolve,session};
    // The intent takes effect immediately, even during a host operation.
    // The operation may already have committed; wait for its outcome.
    closing=true;resumeSyncOffer=null;clearIdle();attempt?.abort();hidePrivate();
    const previous=binding;binding=null;
    if(previous){
      previous.dispose();
      const drain=previous.drain();draining.add(drain);
      void drain.then(()=>draining.delete(drain));
    }
    showSessionControls('Kluis wordt vergrendeld.');
    if(!busy)void finishLock();
    return promise;
  }
  async function finishLock(){
    const request=lockRequest;
    if(!request||busy)return;
    busy=true;
    try{
      await Promise.all([...draining]);
      if(session!==request.session)throw new Error('Kluis is intussen gewijzigd.');
      if(!session.getStorageStatus().closed&&session.getStorageStatus().blocked){
        showSessionControls('De opslag is geblokkeerd. Bewaar eerst versleutelde herstelkopieën.');return;
      }
      if(!session.getStorageStatus().closed)await session.close();
      session=null;closing=false;notice.textContent='';idleMessage('Kluis vergrendeld.');
    }catch(error){
      fail(error);showSessionControls('Kluis blijft afgeschermd. Laat dit tabblad open en probeer opnieuw te vergrendelen.');
    }finally{busy=false;lockRequest=null;request.resolve();}
  }
  function retireForExternalUpdate(){
    if(externalUpdate||disposed)return;
    // The browser may activate a worker without this document's consent.
    // Revoke the old document, never discard pending data or reload it.
    externalUpdate=true;updateHandoff=true;updateRequired=true;invalidate();
    if(session)void lock();
    else{hidePrivate();idleMessage();}
  }
  async function prepareUpdate(){
    if(updateHandoff||busy||lockRequest||!canShow()||(owner&&!owner.isIdle())||(parked&&!parked.owner.isIdle()))return false;
    const status=session?.getStorageStatus();
    if(status&&(status.busy||status.pending||status.blocked))return false;
    updateHandoff=true;
    invalidate();
    if(session)await lock();
    if(session||!canShow()||externalUpdate){
      if(!externalUpdate)updateHandoff=false;
      return false;
    }
    hidePrivate();
    auth.hidden=false;
    replaceAuth(h('p',{role:'status'},'De kluis is vergrendeld. De app kan worden bijgewerkt.'));
    return true;
  }
  // Match the existing shared password meter thresholds. It is advisory:
  // only the existing minimum length and equality checks govern creation.
  function passwordScore(pw){
    if(pw.length<minPasswordLength)return 0;
    const kinds=[/[a-z]/,/[A-Z]/,/\d/,/[^\w\s]/,/\s/].filter(r=>r.test(pw)).length;
    const words=pw.trim().split(/[\s\-_.]+/).filter(w=>w.length>=3).length;
    if(pw.length>=20||words>=4||(pw.length>=14&&kinds>=3))return 3;
    if(pw.length>=16||kinds>=3)return 2;
    return 1;
  }
  // Presentation only: preserve the legacy app-specific autofill hint. Never
  // include this input in the fields used to construct authentication parameters.
  function passwordAccountHint(){
    if(passwordAccountName===undefined)return null;
    return h('input',{type:'text',name:'username',autocomplete:'username',value:passwordAccountName,
      class:'visually-hidden',tabindex:'-1','aria-hidden':'true'});
  }
  function field(label,name,type='password',attributes={},strength=false){
    const input=h(type==='textarea'?'textarea':'input',{name,...(type==='textarea'?{}:{type}),...attributes});
    // A GitHub token is not a password; never offer a reveal control for it.
    if(type!=='password'||name==='token')return {input,element:h('label',{class:'field'},h('span',{},label),input)};
    const toggle=h('button',{type:'button',class:'pw-toggle','aria-label':'Wachtwoord tonen','aria-pressed':'false'},'Toon');
    const caption=h('span',{},label);
    const wrapper=h('span',{class:'pw-field'},input,toggle);
    const meterLabel=strength?h('span',{class:'pw-meter-label','aria-live':'polite'}):null;
    const meter=strength?h('span',{class:'pw-meter',hidden:true},h('span',{class:'pw-meter-bar','aria-hidden':'true'}),meterLabel):null;
    const updateMeter=()=>{
      if(!meter)return;
      const score=passwordScore(input.value);
      meter.hidden=!input.value;
      meter.dataset.score=String(score);
      meterLabel.textContent=input.value?['Te kort: minimaal '+minPasswordLength+' tekens','Matig: maak het langer of voeg een woord toe','Goed','Sterk'][score]:'';
    };
    const mask=()=>{
      input.type='password';toggle.textContent='Toon';toggle.setAttribute('aria-pressed','false');
      toggle.setAttribute('aria-label','Wachtwoord tonen');updateMeter();
    };
    const live=()=>auth.contains(input)&&auth.contains(toggle)&&!busy&&!closing&&canShow();
    toggle.addEventListener('click',()=>{
      if(!live())return;
      if(input.type!=='password'){mask();return;}
      input.type='text';toggle.textContent='Verberg';toggle.setAttribute('aria-pressed','true');
      toggle.setAttribute('aria-label','Wachtwoord verbergen');
    });
    input.addEventListener('input',()=>{if(live())updateMeter();});
    passwordControls.set(input,mask);
    // Keep the text label associated with its input, not the toggle.
    const element=h('div',{class:'field'},h('label',{},caption,wrapper),meter);
    return {input,element};
  }
  // A fresh password and an explicit, one-use action are required after
  // a rejected unlock. Never expose a session or offer replacement/reset.
  function showInvalidRecovery(current){
    auth.hidden=false;
    const password=field('Kluiswachtwoord','password','password',{required:true,autocomplete:'current-password'});
    const form=h('form',{class:'stack',dataset:{action:'recover-invalid'}},password.element,
      h('button',{type:'submit',class:'btn btn-primary'},'Versleutelde herstelkopie aanbieden'));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(busy||offer!==current||!canShow()||!form.isConnected)return;
      const value=password.input.value;clearField(password.input);
      if(!value)return;
      void execute(current,'recoverInvalid',{password:value});
    });
    replaceAuth(h('p',{},'De app kan deze kluisinhoud niet veilig openen. De bestaande kluis blijft ongewijzigd. Je kunt bewust een versleutelde herstelkopie bewaren met je kluiswachtwoord.'),form,
      button('Annuleren','cancel-invalid-recovery',()=>{
        if(offer===current&&canShow()){invalidate();idleMessage();}
      }));
  }
  function showOffer(current,incoming){
    auth.hidden=false;replaceAuth(h('p',{},descriptions[current.state]));
    const pairAction=current.actions.find(action=>action==='pair'||action==='pairResume');
    if(incoming?.invalid)notice.textContent='Deze koppellink bevat geen geldige koppelcode.';
    else if(incoming?.code&&!pairAction)notice.textContent='Een koppellink kan de bestaande kluis niet vervangen.';
    const foreign=current.state==='marker-lost'&&current.found!=='none';
    if(foreign){
      replaceAuth(h('p',{},foreignDescriptions[current.found]),
        h('p',{},'Bewaar eerst een kopie van wat er nu staat. Daarna herstel je je bestaande kluis met het wachtwoord van die kluis.'+
          (current.found==='vault'?' De kopie is een gewone versleutelde back-up; die opent met het wachtwoord van die andere kluis.':'')),
        button(foreignKept===current.foreign?'Kopie opnieuw bewaren':'Kopie bewaren','export-foreign',()=>void execute(current,'exportForeign',{})));
    }
    const waiting=[];
    for(const action of current.actions){
      if(action==='exportForeign'||action==='restoreRemote'&&!syncOptions||
        action==='restoreMarker'&&foreign&&foreignKept!==current.foreign)continue;
      const form=h('form',{class:'stack',dataset:{action}});
      const fields=[];
      let confirmation=null;
      if(action==='pair'||action==='pairResume'){
        fields.push(field('Koppelcode','input','textarea',{required:true,autocomplete:'off',spellcheck:'false'}),
          field('Pincode (bij oudere koppelcode)','pin','text',{autocomplete:'off'}),
          field('Wachtwoord (bij oudere koppelcode)','password','password',{autocomplete:'current-password'}));
        if(action===pairAction&&incoming?.code)fields[0].input.value=incoming.code;
      }else if(action==='restoreRemote'){
        const destination=[['Eigenaar','owner'],['Repository','repo'],['Branch','branch'],['Bestandspad','path']];
        fields.push(...destination.map(([label,name])=>field(label,name,'text',{required:true,autocomplete:'off',value:syncDefaults[name]??''})),
          field('Toegangstoken','token','password',{required:true,autocomplete:'off'}),
          field('Wachtwoord van je kluis','password','password',{required:true,autocomplete:'current-password'}));
      }else if(action==='restoreBackup'){
        fields.push(field('Versleutelde back-up','restoreFile','file',{accept:'.json,application/json',required:true}),
          field('Wachtwoord van de back-up','password','password',{required:true,autocomplete:'off'}));
      }else if(['create','createNew','migrate','resume','open','restoreMarker'].includes(action)){
        const fresh=action==='create'||action==='createNew';
        fields.push(field(action==='restoreMarker'?'Wachtwoord van je bestaande kluis':'Wachtwoord','password','password',{required:true,autocomplete:fresh?'new-password':'current-password'},fresh));
        if(fresh)fields.push(field('Herhaal wachtwoord','confirm','password',{required:true,autocomplete:'new-password'}));
      }
      if(action==='open'){
        const hint=passwordAccountHint();if(hint)form.append(hint);
      }
      for(const entry of fields)form.append(entry.element);
      if(action==='createNew'||action==='restoreMarker'&&foreign){
        confirmation=h('input',{type:'checkbox',name:'confirmRecovery',required:true});
        form.append(h('label',{},confirmation,action==='createNew'?
          ' Ik begrijp dat mijn oude gegevens hiermee niet terugkomen.':' Ik heb gecontroleerd dat de kopie is opgeslagen.'));
      }
      form.append(h('button',{type:'submit',class:'btn btn-primary'},labels[action]));
      form.addEventListener('submit',event=>{
        event.preventDefault();
        if(busy||offer!==current||!canShow()||confirmation&&!confirmation.checked)return;
        const values=Object.fromEntries(fields.map(({input})=>[input.name,input.type==='file'?input.files[0]:input.value]));
        for(const {input} of fields)clearField(input);
        if((action==='create'||action==='createNew')&&(values.password.length<minPasswordLength||values.password!==values.confirm)){
          notice.textContent='Gebruik minimaal '+minPasswordLength+' tekens en herhaal hetzelfde wachtwoord.';return;
        }
        const params={};
        if(['create','createNew','migrate','resume','open',...recoveryActions].includes(action))params.password=values.password;
        if(action==='createNew')params.confirmedLoss=true;
        if(action==='restoreMarker'&&foreign)params.foreignKept=current.foreign;
        if(action==='restoreBackup'){
          if(!values.restoreFile||!values.password)return;
          params.file=values.restoreFile;
        }
        if(action==='restoreRemote'){
          const github=Object.fromEntries(['owner','repo','branch','path','token'].map(name=>[name,values[name].trim()]));
          github.path=github.path.replace(/^\/+/, '');
          if(!Object.values(github).every(Boolean)||!values.password){notice.textContent='Vul alle GitHub-gegevens en je wachtwoord in.';return;}
          params.github=github;
        }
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
      if(action==='restoreRemote'||action==='restoreBackup')waiting.push(form);
      auth.append(folded[action]?h('details',{dataset:{fold:action}},h('summary',{},folded[action]),form):form);
      if(action==='open'&&hasPasskey())auth.append(button('Ontgrendel met passkey','passkey',
        ()=>void execute(current,'open',{authentication:'passkey'})));
    }
    holdable.set(current,waiting);
    auth.append(button('Status opnieuw controleren','inspect',()=>void refresh()));
  }
  function hasPasskey(){
    if(!passkeyPolicy)return true;
    try{return passkeyPolicy.isEnrolled()===true;}catch{return false;}
  }
  function cancelAutoPasskey(){clearTimeout(autoPasskeyTimer);autoPasskeyTimer=null;}
  function scheduleAutoPasskey(current){
    cancelAutoPasskey();
    if(!passkeyPolicy?.autoUnlock||current.state!=='active'||!current.actions.includes('open')||!hasPasskey())return;
    const generation=epoch;
    autoPasskeyTimer=setTimeout(()=>{
      autoPasskeyTimer=null;
      if(!entryStarted||updateHandoff||busy||session||offer!==current||epoch!==generation||!canShow()||!hasPasskey())return;
      void execute(current,'open',{authentication:'passkey'});
    },300);
  }
  async function refresh(incoming,allowAutoPasskey=false){
    if(!entryStarted||linkRemovalFailed||updateHandoff||busy||session||!canShow())return;
    invalidate();const started=epoch,controller=new AbortController();attempt=controller;busy=true;
    replaceAuth(h('p',{},'Kluisstatus controleren…'));notice.textContent='';
    try{
      const current=await startup.inspect({signal:controller.signal});
      if(started!==epoch||controller.signal.aborted||!canShow())return;
      offer=current;showOffer(current,incoming);
      if(allowAutoPasskey&&!incoming)scheduleAutoPasskey(current);
    }catch(error){if(started===epoch&&canShow()){idleMessage();fail(error);}}
    finally{if(attempt===controller)attempt=null;finishBusy();}
  }
  async function execute(current,action,params){
    if(!entryStarted||linkRemovalFailed||updateHandoff||busy||session||!canShow()||offer!==current)return;
    cancelAutoPasskey();offer=null;const started=++epoch,controller=new AbortController();attempt=controller;busy=true;
    replaceAuth(h('p',{},'Handeling wordt uitgevoerd…'));notice.textContent='';
    let inspectAgain=false,passkeyFailure=false,recoveryMessage='';
    try{
      const {file,...values}=params,input={...values,signal:controller.signal};
      if(file)input.envelope=JSON.parse(await file.text());
      if(action==='create'||action==='createNew')input.initialData=initialData();
      const result=await startup.execute(current,action,input);
      if(action==='recoverInvalid'){
        if(started===epoch&&!controller.signal.aborted&&canShow()){
          await saveRecovery('kluis-herstel.json',result.text);
          if(started===epoch&&!controller.signal.aborted&&canShow()){
            idleMessage();
            notice.textContent='Versleutelde herstelkopie aangeboden. Controleer zelf of je die hebt opgeslagen. De oorspronkelijke kluis blijft ongewijzigd.';
          }
        }
      }else if(action==='exportForeign'){
        await saveRecovery('andere-kluis-kopie.json',result.text);
        foreignKept=result.foreign;
        inspectAgain=true;recoveryMessage='Kopie aangeboden. Controleer zelf of die is opgeslagen. Er is nog niets gewijzigd.';
      }else if(action==='open'){
        // Retain a late session until close succeeds; never reveal it.
        attach(result);
        if(started!==epoch||controller.signal.aborted||!canShow()){
          closing=true;binding.dispose();binding=null;hidePrivate();
          showSessionControls('Ontgrendeling onderbroken. Vergrendel de kluis opnieuw.');
          try{await session.close();session=null;closing=false;idleMessage();}
          catch(error){fail(error);}
        }else{
          try{
            const settings=await result.getDeviceSettings({signal:controller.signal});
            if(started!==epoch||controller.signal.aborted||!canShow())void lock();
            else{
              installIdle(result,settings?.autoLockMinutes);applySyncSettings(result,settings);
              if(migrationOptions)await result.prepareLocalPayload({...migrationOptions,signal:controller.signal});
              if(started!==epoch||controller.signal.aborted||!canShow())void lock();
            }
          }catch(error){
            if(error?.name==='UpdateRequiredError'&&!controller.signal.aborted&&canShow()){
              updateRequired=true;showSessionControls('Lokale kluis vereist een nieuwere appversie.');
            }else{void lock();fail(error);}
          }
        }
      }else if(started===epoch&&!controller.signal.aborted&&canShow()){
        if((action==='pair'||action==='pairResume')&&isFullPairCode(params.input)){
          preferExistingPasskey=true;onboardingDismissed=false;
        }
        inspectAgain=true;
        if(action==='restoreMarker')recoveryMessage='Je kluis is hersteld. Ontgrendel hem met je wachtwoord.';
        else if(['restoreRemote','restoreBackup'].includes(action))recoveryMessage='Je kluis is teruggezet. Ontgrendel hem met je wachtwoord.';
      }
    }catch(error){
      if(started===epoch&&!controller.signal.aborted&&canShow()){
        if(action==='open'&&error?.name==='PayloadValidationError'){
          offer=current;showInvalidRecovery(current);
        }else if(action==='open'&&params.authentication==='passkey'&&passkeyPolicy){
          // A cancelled or failed passkey consumes the one-use offer. Read a
          // fresh offer once for password/manual fallback; never retry the
          // authenticator automatically.
          inspectAgain=true;passkeyFailure=true;idleMessage();
        }else if(recoveryActions.includes(action)){
          // Nothing was replaced; show the same choices again with the reason.
          inspectAgain=true;recoveryMessage=recoveryErrorText(error);idleMessage();
        }else{idleMessage();fail(error);}
      }
    }
    finally{if(attempt===controller)attempt=null;finishBusy();}
    if(session&&!closing&&started===epoch&&!controller.signal.aborted&&canShow()){
      if(syncLifecycle&&syncConfigured&&navigator.onLine)await syncAction(true);
      else await reveal();
    }else if(inspectAgain&&started===epoch&&!controller.signal.aborted&&canShow()){
      await refresh();
      if(recoveryMessage&&offer&&canShow())notice.textContent=recoveryMessage;
      if(passkeyFailure&&offer?.state==='active'&&canShow())notice.textContent='Passkey niet bevestigd. Ontgrendel met je wachtwoord of probeer bewust opnieuw.';
    }
  }
  function resumeLockedAuth(){
    if(!passkeyPolicy||!resumeAuth||!entryStarted||updateHandoff||busy||session||!canShow())return;
    const allowAuto=resumeMayAuto&&!resumeInterrupted;resumeAuth=false;resumeMayAuto=false;resumeInterrupted=false;
    void inspectLink(true,allowAuto);
  }
  function pauseStartup(foregroundReturn=false,retire=false){
    updatePrivacyCover();
    const forms=retire?null:heldForms();
    if(forms){beginHold(forms);return;}
    // A real background transition may allow one new automatic attempt.
    // A blur/focus (including OS authenticator UI) alone never does.
    if(passkeyPolicy&&entryStarted&&!session&&!updateHandoff){
      if(!resumeAuth){resumeMayAuto=false;resumeInterrupted=false;}
      resumeAuth=true;
      // Multiple background events may describe the same transition.
      // An interrupted authentication must never become auto-retryable
      // merely because a later event arrives after busy has cleared.
      if(busy){resumeInterrupted=true;resumeMayAuto=false;}
      else if(foregroundReturn&&!resumeInterrupted)resumeMayAuto=true;
    }
    if(session){
      if(syncLifecycle&&foregroundReturn&&!closing&&!updateRequired&&!updateHandoff&&!policyUnconfirmed)
        resumeSyncOffer={session,returned:false,running:false};
      else if(resumeSyncOffer)resumeSyncOffer.returned=false;
      attempt?.abort();if(settingsOffer){hidePrivate();showSessionControls('Kluis afgeschermd.');}return;
    }
    if(updateHandoff)return;
    if(!entryStarted){pendingIncoming=null;idleMessage();return;}
    invalidate();hidePrivate();idleMessage('Kluis afgeschermd.');
  }
  const pagehide=()=>{pageSuspended=true;pauseStartup(true,true);};
  const pageshow=()=>{pageSuspended=false;updatePrivacyCover();enforceIdle();settleHold();resumeLockedAuth();};
  const blur=()=>{focusLost=true;pauseStartup();};
  const focus=()=>{focusLost=false;updatePrivacyCover();enforceIdle();settleHold();resumeLockedAuth();};
  const visibility=()=>{if(document.hidden)pauseStartup(true);else{updatePrivacyCover();enforceIdle();settleHold();resumeLockedAuth();}};
  function readIncomingLink(){
    // Remove URL credentials immediately, even while the worker gate is
    // waiting. No storage inspection or pairing is authorized by the link.
    try{
      const incoming=takeIncomingPairCode();linkRemovalFailed=false;return incoming;
    }catch{
      pendingIncoming=null;linkRemovalFailed=true;
      if(canShow())notice.textContent='De koppellink kon niet veilig worden gewist. Open de app zonder deze link.';
      return null;
    }
  }
  async function inspectLink(inspectWithoutLink=false,allowAutoPasskey=false){
    const incoming=readIncomingLink();
    if(linkRemovalFailed)return;
    if(!entryStarted){
      pendingIncoming=canShow()?incoming:null;
      return;
    }
    const selected=incoming??pendingIncoming;pendingIncoming=null;
    if(selected||inspectWithoutLink)await refresh(selected,allowAutoPasskey);
  }
  async function start(){
    if(disposed||updateHandoff)return;
    const first=!entryStarted;
    if(first){entryStarted=true;idleMessage();}
    if(first&&passkeyPolicy&&!canShow()){resumeAuth=true;resumeMayAuto=true;return;}
    await inspectLink(true,first);
  }
  const hashchange=()=>{void inspectLink();};
  const listeners=[[window,'pagehide',pagehide],[window,'pageshow',pageshow],
    [window,'blur',blur],[window,'focus',focus],[window,'hashchange',hashchange],[document,'visibilitychange',visibility],
    [window,'online',reconnect],[window,'offline',offline],
    [document,'pointerdown',activity],[document,'keydown',activity],[document,'input',activity],
    [auth,'pointerdown',cancelAutoPasskey],[auth,'keydown',cancelAutoPasskey],[auth,'input',cancelAutoPasskey]];
  for(const [target,event,handler] of listeners)target.addEventListener(event,handler);
  idleMessage();
  // Capture an incoming link without a storage/lock request; only the
  // verified entry is allowed to enable startup controls and inspection.
  pendingIncoming=readIncomingLink()??initialIncoming??null;initialIncoming=null;
  if(!canShow()||linkRemovalFailed)pendingIncoming=null;updatePrivacyCover();
  return Object.freeze({start,lock,prepareUpdate,retireForExternalUpdate,async dispose(){
    if(busy)throw new Error('Er loopt een handeling.');
    invalidate();hidePrivate();if(session){await lock();if(session)throw new Error('Kluis blijft afgeschermd.');}
    disposed=true;clearIdle();endHold();for(const [target,event,handler] of listeners)target.removeEventListener(event,handler);
    root.replaceChildren();
  }});
}
