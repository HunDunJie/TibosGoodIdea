const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const moduleSource = `export const uct=window.fixture.scopes.root, MQn=window.fixture.scopes.composer;
export const ZCn='event', ZAn='navigation', b0n='binding', VJn='host', Sft='draft', Hft='prompt', normalized='normalized';
export function ICn(){if(window.fixture.mode==='broken-completion')throw Error('fixture event interface failed')}
export function fpt(){if(window.fixture.mode==='broken-send')throw Error('fixture draft interface failed')}
export function Ntr(key,fallback){return window.fixture.storage[key]??fallback}
export async function tjn(store,id,host){return window.fixture.navigate(id)}
export function HQn(value){return value.clientThreadId}
export async function fetchQuota(store,{signal}){signal.throwIfAborted();window.fixture.fetches=(window.fixture.fetches??0)+1;if(window.fixture.fetchError)throw Error('fixture offline');return structuredClone(window.fixture.serverQuota??{...window.fixture.quota,account_id:window.fixture.account,user_id:'user-'+window.fixture.account})}
export function openUsage(store,modal,options){window.fixture.usageOpens++;window.fixture.usageOptions=options;window.fixture.usageStoreMatches=store.scope===window.fixture.scopes.root}
export function usageModal(){} export function recordReset(store,record){window.fixture.resetRecords??=[];window.fixture.resetRecords.push(record)} export function decodeConversation(value){return value}
export const turn='turn',localTemplate='/local/:conversationId',otherTemplate='/other/:conversationId';
export const hs='hosts',hc='clients';export function monitorInit(){}
`;
(async () => {
  const nativeSource = await fs.readFile(path.join(root,'native-features.js'),'utf8');
  const server = http.createServer((req,res) => {
    if(req.url==='/assets/runtime-fixture.js'){res.setHeader('Content-Type','text/javascript');return res.end("import * as api from '../initial.js';export function __webpack_require__(id){if(id!=='fixture')throw Error('Unknown fixture module');return api}__webpack_require__.C=chunk=>{window.fixture.chunkInstalled=!!chunk.__webpack_modules__};__webpack_require__.e=async id=>{window.fixture.usageChunks??=[];window.fixture.usageChunks.push(id)};");}
    if(req.url==='/assets/async/application.js'){res.setHeader('Content-Type','text/javascript');return res.end('export const __webpack_modules__={};');}
    if (req.url === '/adapter.js') { res.setHeader('Content-Type','text/javascript; charset=utf-8'); return res.end(nativeSource); }
    if (req.url === '/initial.js' || req.url === '/shared.js') { res.setHeader('Content-Type','text/javascript; charset=utf-8'); return res.end(moduleSource); }
    if (req.url === '/index-fixture.js') { res.setHeader('Content-Type','text/javascript; charset=utf-8'); return res.end(''); }
    res.setHeader('Content-Type','text/html; charset=utf-8'); res.end('<div data-app-shell-frame><nav data-app-navigation-rail><button aria-label="账户"></button></nav><main><div data-codex-composer-root><div class="ProseMirror" contenteditable="true"></div></div></main></div><script type="module" src="/index-fixture.js"></script>');
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({headless:true,channel:'msedge'});
  try {
    const page = await browser.newPage();
    async function setup(mode = 'normal',profile = '账户',routing = 'browser',cacheMode = 'legacy',contract='response-state') {
      await page.goto(`http://127.0.0.1:${server.address().port}/${routing === 'browser' ? 'start' : 'index.html'}`);
      await page.evaluate(({mode,profile,routing,cacheMode,contract}) => {
        const f = window.fixture = {scopes:{root:{},composer:{}},storage:{},account:'A',events:[],submits:[],visits:[],usageOpens:0,mode};
        f.storage['composer-prompt-drafts-v2'] = {'local:one':{prompt:'fixture one'},'alias-one':{prompt:'fixture one'},'local:two':{prompt:'fixture two'},'local:three':{prompt:'fixture three'},'local:empty':{prompt:'   '}};
        f.storage['client-thread-bindings-v1'] = {'alias-one':'one'};
        f.quota={credits:{balance:'1234.5'},rate_limit:{primary_window:{used_percent:25,limit_window_seconds:18000,reset_at:Date.now()/1000+18000},secondary_window:{used_percent:50,limit_window_seconds:604800,reset_at:Date.now()/1000+604800}},rate_limit_reset_credits:{available_count:2}};
        const rootStore = {scope:f.scopes.root,set(){},get(atom,key) { if(atom==='hosts')return f.hosts; if(atom==='clients')return f.clients[key]; if (atom === 'navigation') return f.navigation; if (atom === 'binding') return f.storage['client-thread-bindings-v1'][key] ?? null; if (atom === 'host') return 'local'; return f.lastEvent; },watch(callback) { f.watch = callback; callback({get:() => f.lastEvent}); return () => { f.watch = null; }; },queryClient:{getQueryData(key) { return key[0] === 'vscode' ? {accountId:f.account} : {...f.quota,account_id:f.account}; },getQueryState() { return {dataUpdatedAt:Date.now()}; },getQueryCache(){return {getAll:()=>[]}}}};
        f.hosts=['local','durable'];f.work=[];f.threadPages=[{data:[{id:'background',status:{type:'idle'}}],nextCursor:null}];f.threadCalls=[];
        f.clients={local:{status:'ready',client:{rpc:{getWorkInProgress:async()=>f.work,getLoadedConversationHistory:async()=>f.history??{turns:[]},sendRequest:async(method,params)=>{f.threadCalls.push({method,params});if(f.threadError)throw Error('offline');return f.threadPages[params.cursor??0];}}}},durable:{status:'unavailable',client:null}};
        window.__codexRoot={_internalRoot:{current:{memoizedProps:{client:rootStore.queryClient}}}};
        const avatar = document.querySelector('nav button'); avatar.setAttribute('aria-label',profile); avatar.__reactFiber$fixture = {memoizedState:{memoizedState:{current:rootStore}}};
        const composer = document.querySelector('[data-codex-composer-root]');
        const composerStore = {scope:f.scopes.composer,value:{kind:'local',conversationId:'start'},get(){},watch(){}};
        composer.__reactFiber$fixture = {memoizedState:{memoizedState:{current:composerStore}},child:{memoizedProps:{submitDisabled:false,isResponseInProgress:false,handleSubmit:async options => {
          const id = composerStore.value.conversationId; if (id === 'three') throw new Error('Fixture rejection');
          f.submits.push(id); options.onAccepted();
          for (const key of Object.keys(f.storage['composer-prompt-drafts-v2'])) if (key === 'local:'+id || f.storage['client-thread-bindings-v1'][key] === id) delete f.storage['composer-prompt-drafts-v2'][key];
          if (f.mode === 'account-switch') f.account = 'B';
        }}}};
        const submitProps=composer.__reactFiber$fixture.child.memoizedProps;
        if(contract!=='response-state')delete submitProps.isResponseInProgress;
        if(contract==='status-view')Object.assign(submitProps,{inputStatus:{},viewProps:{},historyBlocksSubmit:false,sendBlockReasons:[]});
        if(contract==='composer-input'){
          const nativeSubmit=submitProps.handleSubmit;
          const action=async options=>{
            if(options.followUpGesture!=='primary'||options.focusComposerAfterSubmit!==false)throw Error('Wrong native options');
            await nativeSubmit({...options,onAccepted:options.onSubmitted});
          };
          const input=f.input={area:{historyBlocksSubmit:false,composerLink:null,submitComposer:action,isInteractionBlocked:false},
            view:{inputInert:false,editor:{}},status:{get conversationId(){return composerStore.value.conversationId},hasMessageContent:true,isResponseInProgress:false},
            submit:{blocked:false,hasExecutionBlock:false,isSendLocked:false,audioBlocked:false}};
          composer.__reactFiber$fixture.child={memoizedProps:{input},child:{memoizedProps:{
            inputStatus:{},viewProps:{},historyBlocksSubmit:false,sendBlockReasons:[],submitDisabled:false,handleSubmit:()=>{f.wrongWrapper=true}
          }}};
        }
        if(contract==='ambiguous')composer.__reactFiber$fixture.child.sibling={memoizedProps:{...submitProps,isResponseInProgress:false,handleSubmit:async()=>{throw Error('Ambiguous fixture must not submit')}}};
        f.navigate = async id => { f.visits.push(id); composerStore.value = {kind:'local',conversationId:id}; if (mode === 'normal' && id === 'one') f.storage['composer-prompt-drafts-v2']['local:two'].prompt = 'edited during the round'; };
        f.navigation = {navigate:async route => { f.visits.push(route); },navigateToLocalConversation:async id=>f.navigate(id)};
        if (routing === 'memory') Object.assign(f.navigation,{pathname:'/local/start',search:'?tab=activity',hash:'#draft'});
        window.__codexBottomBarFeatureBindings = {initial:'initial.js',shared:'shared.js',scope:'uct',initEvents:'ICn',completionEvent:'ZCn',initComposer:'fpt',composerScope:'MQn',readStorage:'Ntr',navigation:'ZAn',navigateLocal:'tjn',conversationBinding:'b0n',host:'VJn',monitor:{hosts:'hs',clients:'hc',init:['monitorInit']}};
        if(mode==='rspack'){
          const p=window.__codexBottomBarFeatureBindings;
          p.rspack={entry:'runtime-fixture.js',chunk:'async/application.js'};
          p.references=Object.fromEntries(['uct','ZCn','MQn','Ntr','ZAn','b0n','VJn','hs','hc'].map(key=>[key,{id:'fixture',export:key}]));
          p.quotaFetch='nativeQuota';p.references.nativeQuota={id:'fixture',export:'fetchQuota'};
          p.initEvents='__cqbReady';p.initSend=[];p.monitor.init=[];p.navigationMode='native-method';
          if(contract==='composer-input')p.composerContracts=[contract];
          if(contract==='composer-input'){
            const frame=document.querySelector('[data-app-shell-frame]');
            frame.setAttribute('data-app-shell-feature-navigation','false');
            frame.querySelector('nav').remove();
            const row=document.createElement('div');row.setAttribute('data-app-shell-workspace-row','');
            const main=frame.querySelector('main');main.setAttribute('data-app-shell-workspace','');
            row.append(main);frame.append(row);
            const memo=value=>({memoizedState:[value,[]]});
            frame.__reactFiber$fixture={memoizedState:{...memo(composerStore),next:memo(rootStore)}};
            composer.__reactFiber$fixture.memoizedState={...memo(rootStore),next:memo(composerStore)};
          }
          const entry=document.createElement('script');entry.type='module';entry.src='/assets/runtime-fixture.js';document.head.append(entry);
        }
        const initial=key=>({module:'initial.js',export:key});
        window.__codexBottomBarBindings={profileModule:'initial.js',scope:{module:'shared.js',export:'uct'},openModal:initial('openUsage'),usageModal:initial('usageModal'),turn:initial('turn'),recordReset:initial('recordReset'),decodeConversation:initial('decodeConversation')};
        if(mode==='rspack'){
          const ref=key=>({id:'fixture',export:key});
          window.__codexBottomBarBindings={rspack:{entry:'runtime-fixture.js',chunks:[12,34]},scope:ref('uct'),openModal:ref('openUsage'),usageModal:ref('usageModal'),turn:ref('turn'),recordReset:ref('recordReset'),decodeConversation:ref('decodeConversation')};
          document.querySelector('script[src="/index-fixture.js"]').remove();
        }
        f.refetches=[];f.updatedAt=Date.now();
        const client=rootStore.queryClient;
        client.getQueryData=key=>{
          if(key[0]==='vscode')return {accountId:f.account,...(cacheMode==='scoped'?{userId:'user-'+f.account}:{})};
          if(f.quotaMissing)return undefined;
          const matches=cacheMode==='scoped'?key.length===3&&key[1]==='user-'+f.account&&key[2]===f.account:key.length===1;
          return matches?{...f.quota,account_id:f.quotaAccount??f.account,...(cacheMode==='scoped'?{user_id:f.quotaUser??'user-'+f.account}:{})}:undefined;
        };
        client.getQueryState=key=>client.getQueryData(key)?{dataUpdatedAt:f.updatedAt}:undefined;
        client.refetchQueries=async options=>{f.refetches.push(options)};
        client.getQueryCache=()=>({find:({queryKey})=>({fetch:async()=>{f.refetches.push({queryKey,exact:true,type:'all'});return {...f.quota,account_id:f.account,user_id:'user-'+f.account}}})});
        client.setQueryData=(key,raw,options)=>{f.quotaMissing=false;f.quota=raw;f.quotaAccount=raw.account_id;f.quotaUser=raw.user_id;f.updatedAt=options.updatedAt};
      },{mode,profile,routing,cacheMode,contract});
      await page.addScriptTag({path:path.join(root,'quota-cache.js')});
      await page.addScriptTag({url:`http://127.0.0.1:${server.address().port}/adapter.js`});
      await page.evaluate(() => window.__cqbNativeFeatures.connect(event => window.fixture.events.push(event)));
    }
    await setup('rspack','账户','memory','scoped');
    assert.equal(await page.evaluate(()=>window.fixture.chunkInstalled),true,'Rspack factories register with the existing runtime');
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.connect(event=>window.fixture.events.push(event))),{completion:true,send:true,shutdown:true,reasons:{}},'Rspack bindings retain independently verified capabilities');
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:2,failed:1,skipped:0},'Rspack draft submission uses native handlers in isolated fixtures');
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot())).known,true,'Rspack task snapshots use the native root store');
    await setup('rspack','账户','memory','scoped','status-view');
    await page.evaluate(()=>{
      const node=document.createElement('div');node.setAttribute('data-codex-composer-root','');node.style.display='none';node.__reactFiber$fixture=document.querySelector('[data-codex-composer-root]').__reactFiber$fixture;document.querySelector('main').prepend(node);
    });
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.validateSend())).available,true,'Modern status/view props validate without the removed response prop');
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.diagnostics())).liveComposer.contract,'status-view');
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:2,failed:1,skipped:0},'Modern submission and hidden retained composers use the verified native handler');
    await setup('rspack','账户','memory','scoped','composer-input');
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.diagnostics())).liveComposer.contract,'composer-input');
    assert.equal(await page.evaluate(()=>{
      const f=fixture.input;
      for(const [obj,key] of [[f.submit,'isSendLocked'],[f.submit,'hasExecutionBlock'],[f.area,'historyBlocksSubmit'],[f.view,'inputInert']]){
        obj[key]=true;if(!window.__cqbNativeFeatures.diagnostics().liveComposer.blocked)return false;obj[key]=false;
      }
      const submit=f.area.submitComposer;
      f.area.composerLink={submit:options=>{fixture.linked=true;return submit(options)}};
      return !window.__cqbNativeFeatures.diagnostics().liveComposer.blocked;
    }),true);
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:2,failed:1,skipped:0});
    assert.deepEqual(await page.evaluate(()=>[fixture.linked,!!fixture.wrongWrapper,fixture.visits.at(-1)]),[true,false,'/local/start?tab=activity#draft']);
    await setup('rspack','账户','memory','scoped','composer-input');
    await page.evaluate(()=>{
      const child=document.querySelector('[data-codex-composer-root]').__reactFiber$fixture.child;
      child.sibling={memoizedProps:{input:fixture.input}};
    });
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.validateSend())).available,false);
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.sendRound())).sent,0);
    await setup('rspack','账户','memory','scoped','composer-input');
    await page.evaluate(()=>{
      Object.assign(window.__codexBottomBarBindings,{conversationTemplate:{id:'fixture',export:'localTemplate'},conversationRoutes:['local']});
      fixture.lastEvent='active-turn';fixture.navigation.pathname='/local/memory-id';
    });
    await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
    await page.waitForFunction(()=>window.__codexBottomBar?.status().dataAvailable);
    await page.locator('[data-cqb-slot="resets"]').click();
    await page.waitForFunction(()=>fixture.usageOpens===1);
    await page.evaluate(()=>fixture.usageOptions.onResetComplete());
    assert.deepEqual(await page.evaluate(()=>fixture.resetRecords),[{accountId:'A',conversationId:'memory-id',turnId:'active-turn'}]);
    for(const contract of ['unknown','ambiguous']){
      await setup('rspack','账户','memory','scoped',contract);
      assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.connect(()=>{}))).send,false,'Unknown or ambiguous live structures disable scheduled sending');
      const result=await page.evaluate(()=>window.__cqbNativeFeatures.sendRound());
      assert.equal(result.sent,0);assert.equal(result.skipped,3);assert.ok(result.error,'Interface failures are explained instead of silently skipping all drafts');
      assert.equal(await page.evaluate(()=>fixture.submits.length),0);
    }
    for(const profile of ['账户','Profile','プロフィール'])for(const route of ['/local/current%20chat','/remote/current%20chat','/hotkey-window/thread/current%20chat','/start']){
      await setup('rspack',profile,'browser','scoped');
      await page.evaluate(({route,profile})=>{
        history.replaceState(null,'',route);fixture.lastEvent='current-turn';
        const avatar=document.querySelector('nav button'),fiber=avatar[Object.keys(avatar).find(key=>key.startsWith('__reactFiber$'))];
        if(profile==='Profile')fiber.memoizedState.memoizedState=fiber.memoizedState.memoizedState.current;
        if(profile==='プロフィール'){fiber.memoizedProps={value:fiber.memoizedState.memoizedState.current};fiber.memoizedState=null;}
      },{route,profile});
      await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
      await page.waitForFunction(()=>window.__codexBottomBar.quotaSample()?.availableResets===2);
      await page.locator('[data-cqb-slot="resets"]').click();
      await page.waitForFunction(()=>fixture.usageOpens===1);
      assert.equal(await page.evaluate(()=>window.__codexBottomBar.status().lastUsagePath),'direct','Numbered modules open Usage directly in '+profile+' '+route);
      assert.deepEqual(await page.evaluate(()=>fixture.usageChunks),[12,34],'Loads the native dependency group');
      assert.equal(await page.evaluate(()=>fixture.usageStoreMatches&&fixture.usageOptions.defaultResetCreditsOpen&&fixture.usageOptions.initialAvailableCount===2&&!fixture.usageOptions.isRateLimitReached),true);
      assert.equal(await page.locator('[role="menu"]').count(),0,'Direct opening does not mount the profile menu');
      await page.evaluate(()=>fixture.usageOptions.onResetComplete());
      assert.deepEqual(await page.evaluate(()=>fixture.resetRecords??[]),route==='/start'?[]:[{accountId:'A',conversationId:'current chat',turnId:'current-turn'}],'Preserves reset completion context');
    }
    for(const route of ['/local/current%20chat','/hotkey-window/thread/current%20chat','/remote/current%20chat']){
      await setup('rspack','账户','browser','scoped');
      await page.evaluate(route=>{
        history.replaceState(null,'',route);fixture.lastEvent='current-turn';
        window.__codexBottomBarBindings.conversationRoutes=['hotkey-window/thread','local'];
      },route);
      await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
      await page.waitForFunction(()=>window.__codexBottomBar.quotaSample()?.availableResets===2);
      await page.locator('[data-cqb-slot="resets"]').click();
      await page.waitForFunction(()=>fixture.usageOpens===1);
      await page.evaluate(()=>fixture.usageOptions.onResetComplete());
      assert.deepEqual(await page.evaluate(()=>fixture.resetRecords??[]),route.startsWith('/remote/')?[]:[{accountId:'A',conversationId:'current chat',turnId:'current-turn'}],'Reset completion uses only the routes read by the native conversation hook');
    }
    await setup('normal','账户','browser','scoped');
    await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
    await page.waitForFunction(()=>window.__codexBottomBar.quotaSample()?.availableResets===2);
    assert.equal(await page.locator('[data-cqb-slot="fiveHour"] .cqb-value').textContent(),'75%');
    assert.equal(await page.locator('[data-cqb-slot="weekly"] .cqb-value').textContent(),'50%');
    assert.equal(await page.evaluate(()=>window.__codexBottomBar.quotaSample().weekly.remaining),50);
    assert.equal(await page.evaluate(()=>window.__codexBottomBar.quotaSample().weeklyLimit),'limited');
    assert.equal(await page.locator('[data-cqb-slot="credits"] .cqb-value').textContent(),'1234.5');
    assert.notEqual(await page.locator('[data-cqb-slot="fiveHour"] .cqb-time').textContent(),'时间暂不可用');
    assert.equal(await page.evaluate(()=>window.__codexBottomBar.quotaSample().updatedAt===fixture.updatedAt),true,'Reminder sample uses the scoped query timestamp');
    await page.evaluate(async()=>{await window.__codexBottomBar.refreshQuota();await window.__cqbNativeFeatures.refreshQuota()});
    assert.deepEqual(await page.evaluate(()=>fixture.refetches),[{queryKey:['rate-limit-status','user-A','A'],exact:true,type:'all'}],'Quota readers share the ten-second request limit');
    await page.locator('[data-cqb-slot="resets"]').click();
    await page.waitForFunction(()=>window.fixture.usageOpens===1);
    assert.equal(await page.evaluate(()=>fixture.usageOptions.initialAvailableCount),2,'Native usage dialog reads scoped reset inventory');
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:1,failed:1,skipped:1},'Scoped identity supports native draft delegation');
    await page.evaluate(()=>{fixture.quotaUser='other-user';window.__codexBottomBar.refresh()});
    await page.waitForFunction(()=>!window.__codexBottomBar.status().dataAvailable);
    assert.equal(await page.evaluate(()=>window.__cqbNativeFeatures.identity()),null,'Another user cannot supply quota for sending');
    await page.evaluate(()=>{delete fixture.quotaUser;fixture.account='B';fixture.quotaAccount='A';window.__codexBottomBar.refresh()});
    assert.equal(await page.evaluate(()=>window.__codexBottomBar.quotaSample()),null,'Account switching clears previous reminder samples');
    for(const profile of ['账户','Profile','プロフィール']) {
      await setup('cancel',profile);
      assert.equal(await page.evaluate(()=>window.__cqbNativeFeatures.identity()?.accountId),'A','Account bridge connects in '+profile);
      const cancelled=await page.evaluate(()=>window.__cqbNativeFeatures.sendRound({isCurrent:()=>false}));
      assert.deepEqual(cancelled,{sent:0,failed:0,skipped:3});
      await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
      await page.waitForFunction(()=>window.__codexBottomBar.quotaSample()?.availableResets===2);
      await page.locator('[data-cqb-slot="resets"]').click();
      await page.waitForFunction(()=>window.fixture.usageOpens===1);
      assert.equal(await page.evaluate(()=>window.__codexBottomBar.status().lastUsagePath),'direct','Usage opens directly in '+profile);
    }
    await setup();
    const counts = await page.evaluate(() => window.__cqbNativeFeatures.sendRound());
    assert.deepEqual(counts,{sent:1,failed:1,skipped:1});
    const result = await page.evaluate(() => ({submits:fixture.submits,edited:fixture.storage['composer-prompt-drafts-v2']['local:two'].prompt,failurePreserved:!!fixture.storage['composer-prompt-drafts-v2']['local:three'],lastVisit:fixture.visits.at(-1)}));
    assert.deepEqual(result.submits,['one']); assert.equal(result.failurePreserved,true); assert.equal(result.edited,'edited during the round'); assert.equal(result.lastVisit,'/start');
    await page.evaluate(() => { fixture.lastEvent={hostId:'other-host',conversationId:'other-chat',turnId:'next',status:'completed'}; fixture.watch({get:() => fixture.lastEvent}); });
    assert.equal(await page.evaluate(() => fixture.events.length),1,'completion events include another chat and host');
    await setup('account-switch'); const changed = await page.evaluate(() => window.__cqbNativeFeatures.sendRound());
    assert.deepEqual(changed,{sent:1,failed:0,skipped:2});
    await setup('cancel'); const cancelled = await page.evaluate(() => window.__cqbNativeFeatures.sendRound({isCurrent:() => false}));
    assert.deepEqual(cancelled,{sent:0,failed:0,skipped:3});
    assert.equal(await page.evaluate(() => fixture.submits.length),0);
    for(const mode of ['broken-completion','broken-send']){
      await setup(mode);
      const caps=await page.evaluate(()=>window.__cqbNativeFeatures.connect(()=>{}));
      assert.equal(caps.completion,mode!=='broken-completion');assert.equal(caps.send,mode!=='broken-send');
      if(mode==='broken-send')await assert.rejects(()=>page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),/interface|接口/);
    }
    await setup();
    await page.evaluate(()=>{window.__codexBottomBarFeatureBindings.navigationMode='native-method';window.__codexBottomBarFeatureBindings.initSend=['fpt'];});
    const nativeMethod=await page.evaluate(()=>window.__cqbNativeFeatures.sendRound());
    assert.deepEqual(nativeMethod,{sent:1,failed:1,skipped:1},'Updated native navigation delegates safely');
    for (const navigationMode of ['native-method','legacy']) {
      await setup('normal','账户','memory');
      await page.evaluate(mode=>{window.__codexBottomBarFeatureBindings.navigationMode=mode},navigationMode);
      assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:1,failed:1,skipped:1});
      assert.equal(await page.evaluate(()=>fixture.visits.at(-1)),'/local/start?tab=activity#draft','Restore the in-app chat route instead of the Electron shell URL');
      assert.equal(await page.evaluate(()=>location.pathname),'/index.html','The browser URL is intentionally different from the chat route');
      await page.evaluate(()=>{fixture.lastEvent={hostId:'local',conversationId:'one',turnId:'scheduled-turn',status:'completed'};fixture.watch({get:()=>fixture.lastEvent})});
      assert.equal(await page.evaluate(()=>fixture.events.length),1,'Completion events still arrive after a scheduled send');
      assert.equal(await page.locator('[data-app-shell-frame]').count(),1,'The shell remains mounted after completion');
    }
    await setup('normal','账户','memory-no-route');
    await page.evaluate(()=>window.__cqbNativeFeatures.sendRound());
    assert.equal(await page.evaluate(()=>fixture.visits.includes('/index.html')),false,'Never restore an HTML shell when the native route is unavailable');
    await setup('normal','账户','memory');
    await page.evaluate(()=>{fixture.storage['composer-prompt-drafts-v2']={}});
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:0,failed:0,skipped:0});
    assert.deepEqual(await page.evaluate(()=>fixture.visits),[],'A round without drafts does not navigate');
    await setup('normal','账户','memory');
    await page.evaluate(()=>{fixture.navigation.navigate=()=>{throw Error('fixture restore failure')}});
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.sendRound()),{sent:1,failed:1,skipped:1},'A synchronous restore failure does not discard submission counts');
    await setup();
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot()),{known:true,busy:false,localSafe:true});
    await page.evaluate(()=>{fixture.normalizedClients={local:fixture.clients.local,durable:{status:'loading',client:null}};window.__codexBottomBarFeatureBindings.monitor.rawClients='hc';window.__codexBottomBarFeatureBindings.monitor.clients='normalized';const store=document.querySelector('nav button').__reactFiber$fixture.memoizedState.memoizedState.current,original=store.get;store.get=(atom,key)=>atom==='normalized'?fixture.normalizedClients[key]:original(atom,key);});
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot()),{known:true,busy:false,localSafe:true},'Only a verified uninitialized durable host is ignored');
    await page.evaluate(()=>{fixture.clients.durable={status:'request-only',client:null}});
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot()),{known:false,busy:false,localSafe:false},'A real pending cloud connection still blocks shutdown');
    await setup();
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot()),{known:true,busy:false,localSafe:true});
    assert.equal(await page.evaluate(()=>fixture.threadCalls.length),2,'Checks both active and archived pages without opening a chat');
    await page.evaluate(()=>{fixture.threadPages=[{data:[{id:'other-project',status:{type:'active'}}],nextCursor:'1'},{data:[],nextCursor:null}];fixture.work=[{kind:'active-turn',conversationId:'other-project'}];fixture.history={turns:[{status:'inProgress',items:[{type:'reasoning'}]}]}});
    assert.deepEqual(await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot()),{known:true,busy:true,localSafe:true});
    await page.evaluate(()=>{fixture.history={turns:[{status:'inProgress',items:[{type:'commandExecution',status:'inProgress'}]}]}});
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot())).localSafe,false,'Local commands protect against offline shutdown');
    await page.evaluate(()=>{fixture.clients.durable={status:'disconnected',client:null}});
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot())).known,false,'Disconnected host never appears idle');
    await setup();await page.evaluate(()=>{fixture.threadPages=[{data:[],nextCursor:'0'}]});
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot())).known,false,'Repeated pagination cursor is rejected');
    await setup();await page.evaluate(()=>{fixture.threadError=true});
    assert.equal((await page.evaluate(()=>window.__cqbNativeFeatures.taskSnapshot())).known,false,'Native query failure is unknown, not idle');
    // DevTools resource loads bypass emulated offline flags. A rejecting loopback proxy
    // exercises the actual browser transport without changing the user's network.
    let rejected=0;const proxy=require('node:http').createServer();
    proxy.on('connect',(_req,socket)=>{rejected++;socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n')});
    await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
    const offlineContext=await browser.newContext({proxy:{server:`http://127.0.0.1:${proxy.address().port}`}});
    const offlinePage=await offlineContext.newPage(),networkSession=await offlineContext.newCDPSession(offlinePage);
    try{
      const {checkShutdownNetwork}=await import('../shutdown-engine.mjs');
      assert.equal((await checkShutdownNetwork({cdp:{call:(method,params)=>networkSession.send(method,params)}})).available,false,'Real client session detects a failed proxy connection');
      assert.ok(rejected>=2,'Both probes use the browser context proxy');
    }finally{await offlineContext.close();await new Promise(resolve=>proxy.close(resolve));}
    await setup('rspack','账户','browser','scoped');
    await page.clock.install({time:Date.now()});
    await page.evaluate(()=>{
      fixture.updatedAt=Date.now()-60000;
      fixture.serverQuota={...structuredClone(fixture.quota),account_id:'A',user_id:'user-A'};
      fixture.serverQuota.rate_limit.primary_window.used_percent=35;
    });
    await page.addScriptTag({path:path.join(root,'bottom-bar.js')});
    await page.waitForFunction(()=>fixture.fetches===1&&document.querySelector('[data-cqb-slot="fiveHour"] .cqb-value').textContent==='65%');
    await page.evaluate(()=>{fixture.serverQuota.rate_limit.primary_window.used_percent=45});
    await page.clock.fastForward(30010);
    await page.waitForFunction(()=>fixture.fetches===2&&document.querySelector('[data-cqb-slot="fiveHour"] .cqb-value').textContent==='55%');
    await page.clock.fastForward(10001);
    await page.evaluate(()=>{fixture.serverQuota.rate_limit.primary_window.used_percent=55;window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'))});
    await page.waitForFunction(()=>fixture.fetches===3&&document.querySelector('[data-cqb-slot="fiveHour"] .cqb-value').textContent==='45%');
    await page.clock.fastForward(10001);
    await page.evaluate(async()=>{fixture.quotaMissing=true;window.__codexBottomBar.refresh();await window.__codexBottomBar.refreshQuota()});
    assert.equal(await page.evaluate(()=>fixture.fetches),4,'An empty cache refreshes without requiring a complete five-hour quota sample');
    assert.equal(await page.evaluate(()=>fixture.refetches.length),0,'Verified native usage reads bypass disabled query refetching');
    await page.evaluate(()=>window.__codexBottomBar.dispose());await page.clock.fastForward(60000);
    assert.equal(await page.evaluate(()=>fixture.fetches),4,'Disposal stops periodic usage requests');
    console.log(JSON.stringify({passed:true,threeNativeProfileLanguages:true,threeDirectUsageLanguages:true,nativeSubmissionDelegation:true,draftAliasDeduplication:true,emptyDraftSkipped:true,changedDraftPreserved:true,failedDraftPreserved:true,accountSwitchStopsRound:true,roundCancellation:true,allHostCompletionSubscription:true,memoryRouterRestored:true,shellRouteRejected:true,emptyRoundDidNotNavigate:true,realDraftsSent:false}));
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.stack); process.exitCode=1; });
