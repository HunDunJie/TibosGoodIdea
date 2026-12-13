(function () {
  'use strict';
  const t = globalThis.__cqbI18n?.t ?? (value=>value);
  const win = window, doc = document;
  let api = null, loading = null, unsubscribe = null, disposed = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const storeLike = (value,scope) => value?.scope === scope && typeof value.get === 'function' && typeof value.watch === 'function';
  function findStore(element,scope) {
    const key = element && Object.keys(element).find(k => k.startsWith('__reactFiber$'));
    for (let fiber = key && element[key], depth = 0; fiber && depth++ < 80; fiber = fiber.return) {
      for (let hook = fiber.memoizedState, count = 0; hook && count++ < 200; hook = hook.next) {
        const current = hook.memoizedState?.current;
        if (storeLike(current,scope)) return current;
        if (storeLike(hook.memoizedState,scope)) return hook.memoizedState;
        // React useMemo stores [value, dependencies]. Only accept the exact native scope.
        const memo = hook.memoizedState;
        if (Array.isArray(memo) && memo.length === 2 && storeLike(memo[0],scope)) return memo[0];
      }
      if (storeLike(fiber.memoizedProps?.value,scope)) return fiber.memoizedProps.value;
    }
    return null;
  }
  async function init() {
    if (api) return api;
    if (loading) return loading;
    loading = (async () => {
      const p = win.__codexBottomBarFeatureBindings;
      if (!p) throw new Error(t('当前客户端版本未适配任务事件与草稿接口'));
      const entry = [...doc.scripts].find(s => p.rspack ? s.src.endsWith('/assets/'+p.rspack.entry) : /\/index-[^/]+\.js(?:\?|$)/.test(s.src));
      if (!entry) throw new Error(t('找不到客户端模块入口'));
      const base = new URL('.',entry.src);
      let initial,shared;
      if(p.rspack){
        const runtime=await import(entry.src),require=runtime.__webpack_require__;
        if(typeof require!=='function'||typeof require.C!=='function')throw new Error(t('客户端功能接口不可用'));
        for(const name of p.rspack.chunks??[p.rspack.chunk]){const chunk=await import(new URL(name,base).href);require.C(chunk);}
        initial={__cqbReady(){}};
        for(const [key,ref]of Object.entries(p.references))Object.defineProperty(initial,key,{get:()=>require(ref.id)[ref.export]});
        shared=initial;
      }else [initial,shared]=await Promise.all([import(new URL(p.initial,base).href),import(new URL(p.shared,base).href)]);
      const result = {p,initial,shared,scope:shared[p.scope],support:{completion:false,send:false,shutdown:false},reasons:{}};
      if (!result.scope) throw new Error(t('客户端功能接口不可用'));
      for (const feature of ['completion','send']) {
        if (p.capabilities?.[feature] === false) { result.reasons[feature]=t('客户端功能接口不可用'); continue; }
        try {
          const inits=feature==='completion' ? [p.initEvents] : p.initSend ?? [p.initComposer];
          for (const name of new Set(inits)) {
            if (typeof initial[name] !== 'function') throw new Error(t('客户端功能接口不可用'));
            initial[name]();
          }
          if (feature==='completion' && !initial[p.completionEvent]) throw new Error(t('客户端功能接口不可用'));
          if (feature==='send' && (!initial[p.composerScope] || typeof initial[p.readStorage] !== 'function' || !initial[p.navigation] || !initial[p.conversationBinding] || !initial[p.host] || p.navigationMode!=='native-method' && typeof initial[p.navigateLocal]!=='function')) throw new Error(t('客户端功能接口不可用'));
          result.support[feature]=true;
        } catch (error) { result.reasons[feature]=error.message; }
      }
      result.composerScope=initial[p.composerScope];
      if(p.monitor)try{
        for(const name of p.monitor.init)initial[name]();
        if(!initial[p.monitor.hosts]||!initial[p.monitor.clients])throw Error();
        result.support.shutdown=true;
      }catch{result.reasons.shutdown=t('客户端任务检查接口不可用');}
      api = result; return result;
    })().catch(error => { loading = null; throw error; });
    return loading;
  }
  function rootStore() {
    const avatar = doc.querySelector('nav[data-app-navigation-rail] button:is([aria-label*="个人资料"],[aria-label*="profile" i],[aria-label="账户"],[aria-label*="account" i],[aria-label*="プロフィール"],[aria-label*="アカウント"])');
    if (!api) return null;
    return findStore(avatar,api.scope) ?? findStore(doc.querySelector('nav[data-app-navigation-rail]'),api.scope)
      ?? findStore(doc.querySelector('[data-app-shell-frame][data-app-shell-feature-navigation]'),api.scope);
  }
  function identity(store = rootStore()) {
    const usage = win.__cqbQuotaCache.read(store?.queryClient);
    return usage?.raw ? usage : null;
  }
  function matchesDraft(value,draft){return !draft || (draft.kind==='local'?value?.kind==='local'&&value.conversationId===draft.id:draft.kind==='cloud'?value?.kind==='cloud'&&value.taskId===draft.id:value?.kind==='chatgpt'&&value.conversationId===draft.id);}
  function currentComposer(draft) {
    const elements = [...doc.querySelectorAll('[data-codex-composer-root],.ProseMirror[contenteditable="true"]')];
    for (const node of elements) {
      if(!node.getClientRects().length||win.getComputedStyle(node).visibility==='hidden'||node.closest('[inert],[aria-hidden="true"]'))continue;
      const store = findStore(node,api.composerScope); if (store&&matchesDraft(store.value,draft)) return {node,store};
    }
    return null;
  }
  function unwrap(value) { return value && typeof value === 'object' && 'draft' in value ? value.draft : typeof value === 'string' || value && !('prompt' in value) ? {prompt:value} : value; }
  function nonempty(value) {
    const draft = unwrap(value); if (!draft) return false;
    if (typeof draft.prompt === 'string') return draft.prompt.trim().length > 0;
    return !!draft.prompt?.document?.content?.length;
  }
  function drafts(store,accountId) {
    const read = api.initial[api.p.readStorage];
    const saved = read('composer-prompt-drafts-v2',read('composer-prompt-drafts-v1',{}));
    const bindings = api.p.draftIdentityMode==='thread-scope'?{}:read('client-thread-bindings-v1',{});
    const records = new Map();
    for (const [key,value] of Object.entries(saved ?? {})) {
      if (!nonempty(value)) continue;
      let id = null, kind = 'local';
      if (key.startsWith('local:')) id = key.slice(6);
      else if (key.startsWith('cloud:')) { id = key.slice(6); kind = 'cloud'; }
      else if (key.startsWith('chatgpt:') && key !== 'chatgpt:new') { id = key.slice(8); kind = 'chatgpt'; }
      else id = bindings[key] ?? store.get(api.initial[api.p.conversationBinding],key);
      if (typeof id !== 'string' || !id || id.length > 300) continue;
      records.set(`${kind}:${id}`,{key,kind,id,stamp:JSON.stringify(value),storage:'codex'});
    }
    // Chat mode uses a separate account-qualified native draft record.
    const chat = read('chatgpt-conversation-prompt-drafts-v2',{});
    for (const [key,value] of Object.entries(chat ?? {})) {
      let parts; try { parts = JSON.parse(key); } catch { continue; }
      if (!Array.isArray(parts) || parts[1] !== accountId || typeof parts[2] !== 'string' || parts[2] === 'new-conversation' || !nonempty(value)) continue;
      const id = parts[2]; records.set(`chatgpt:${id}`,{key,kind:'chatgpt',id,stamp:JSON.stringify(value),storage:'chatgpt'});
    }
    return [...records.values()];
  }
  function handler(node,draft) {
    const key = Object.keys(node).find(k => k.startsWith('__reactFiber$'));
    const root = key ? node[key] : null, pending = root ? [root] : [], seen = new Set();
    let count = 0;const found=new Map(),candidates=new Set();
    const nested=api.p.composerContracts?.includes('composer-input');
    while (pending.length && count++ < 4000) {
      const f = pending.pop(); if (!f || seen.has(f)) continue; seen.add(f);
      const p = f.memoizedProps;
      if(nested && typeof p?.input?.area?.submitComposer==='function'){
        const {area,status,submit:flags,view}=p.input;
        const action=area.composerLink?.submit??area.submitComposer;
        candidates.add(f);
        if(typeof action==='function'&&typeof flags?.blocked==='boolean'&&typeof flags.hasExecutionBlock==='boolean'&&
          typeof status?.hasMessageContent==='boolean'&&'conversationId' in status&&'historyBlocksSubmit' in area&&view&&'inputInert' in view){
          const wrongThread=draft?.kind==='local'&&status.conversationId!==draft.id;
          const blocked=!!(wrongThread||flags.blocked||flags.hasExecutionBlock||flags.audioBlocked||flags.isSendLocked||
            flags.workspacePolicyBlocked||flags.homePolicyBlocked||flags.interactionBlockReason||
            area.historyBlocksSubmit||area.isInteractionBlocked||area.interactionsEnabled===false||area.modelChangePending||
            area.isResumePending||view.inputInert||status.isHidden||(!status.hasMessageContent&&!status.hasPendingAttachmentContent));
          found.set(f,{contract:'composer-input',submit:options=>action({...options,followUpGesture:'primary'}),blocked});
        }
      }else if (!nested && typeof p?.handleSubmit === 'function' && typeof p.submitDisabled==='boolean'){
        candidates.add(p.handleSubmit);
        const contract=['inputStatus','viewProps','historyBlocksSubmit','sendBlockReasons'].every(k=>k in p)?'status-view':'isResponseInProgress'in p?'response-state':null;
        if(contract&&(!api.p.composerContracts||api.p.composerContracts.includes(contract)))found.set(p.handleSubmit,{contract,submit:p.handleSubmit,blocked:!!(p.submitDisabled||p.isSubmitButtonLoading||p.isInteractionBlocked||p.historyBlocksSubmit)});
      }
      if (f.child) pending.push(f.child); if (f !== root && f.sibling) pending.push(f.sibling);
    }
    if(pending.length||found.size!==1||candidates.size!==1)return {recognized:false,error:t(candidates.size>1?'客户端存在多个提交接口，已停止本轮发送':'客户端提交接口未识别，请更新适配')};
    return {recognized:true,...found.values().next().value};
  }
  function chatRoute(navigation) {
    // Electron keeps /index.html in window.location while Codex navigates internally.
    const current = typeof navigation?.pathname === 'string' ? navigation : win.location;
    const pathname = current?.pathname;
    if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//') || /^\/(?:index|detached-window)\.html$/i.test(pathname)) return null;
    return pathname + (typeof current.search === 'string' ? current.search : '') + (typeof current.hash === 'string' ? current.hash : '');
  }
  win.__cqbNativeFeatures?.dispose?.();
  win.__cqbNativeFeatures = {
    async connect(onCompletion) {
      await init(); const store = rootStore(); if (!store) throw new Error(t('尚未取得客户端状态'));
      unsubscribe?.(); let first = true, previous;
      unsubscribe = null;
      const capabilities={...api.support,reasons:{...api.reasons}};
      if (capabilities.completion) try { unsubscribe = store.watch(({get}) => {
        const event = get(api.initial[api.p.completionEvent]);
        if (first) { first = false; previous = event; return; }
        if (!event || event === previous || disposed) return;
        previous = event;
        onCompletion({hostId:event.hostId,conversationId:event.conversationId,turnId:event.turnId,status:event.status,hasPendingContinuation:!!event.hasPendingContinuation});
      }); } catch { capabilities.completion=false; capabilities.reasons.completion=t('客户端功能接口不可用'); }
      if (capabilities.send) try {
        const nav=store.get(api.initial[api.p.navigation]);
        if (typeof nav?.navigate!=='function' || api.p.navigationMode==='native-method' && typeof nav.navigateToLocalConversation!=='function') throw Error();
        const composer=currentComposer(),submission=composer&&handler(composer.node);
        if(submission&&!submission.recognized){capabilities.send=false;capabilities.reasons.send=submission.error;}
      } catch { capabilities.send=false; capabilities.reasons.send=t('客户端功能接口不可用'); }
      return capabilities;
    },
    async validateSend(){
      await init();const store=rootStore(),nav=store?.get(api.initial[api.p.navigation]);
      const navigation=typeof nav?.navigate==='function'&&(api.p.navigationMode!=='native-method'||typeof nav.navigateToLocalConversation==='function');
      const composer=currentComposer(),submission=composer&&handler(composer.node);
      return {available:api.support.send&&navigation&&(!submission||submission.recognized),reason:submission&&!submission.recognized?submission.error:!api.support.send||!navigation?t('客户端功能接口不可用'):null};
    },
    diagnostics(){
      const composer=api&&currentComposer(),submission=composer&&handler(composer.node);
      return {discovery:api?.p.discovery??null,fingerprints:api?.p.fingerprints??null,composerContracts:api?.p.composerContracts??null,liveComposer:submission?{recognized:submission.recognized,contract:submission.contract??null,blocked:submission.blocked??null,error:submission.error??null}:null};
    },
    identity,
    currentPath(store){
      if(!api?.p.navigation||store?.scope!==api.scope)return null;
      try{return store.get(api.initial[api.p.navigation])?.pathname??null;}catch{return null;}
    },
    async taskSnapshot() {
      try{
        await init();const store=rootStore(),account=identity(store)?.accountId,p=api.p.monitor;
        if(!api.support.shutdown||!store||!account||!p)return {known:false,busy:false,localSafe:false};
        const hosts=store.get(api.initial[p.hosts]);
        if(!Array.isArray(hosts)||!hosts.includes('local')||new Set(hosts).size!==hosts.length||hosts.length>32)throw Error();
        let busy=false,localSafe=true;
        for(const host of hosts){
          const state=store.get(api.initial[p.clients],host);
          const raw=p.rawClients?store.get(api.initial[p.rawClients],host):state;
          // The built-in durable host exists even when no cloud client has been initialized.
          if(host==='durable'&&raw?.status==='unavailable'&&!raw.client&&!state?.client)continue;
          if(state?.status!=='ready'||!state.client?.rpc)throw Error();
          const rpc=state.client.rpc,work=await rpc.getWorkInProgress();
          if(!Array.isArray(work))throw Error();
          if(work.length)busy=true;
          if(work.some(w=>!['active-runtime','active-turn'].includes(w.kind)))localSafe=false;
          const active=new Set(work.map(w=>w.conversationId).filter(Boolean));
          for(const archived of [false,true]){
            let cursor=null;const seen=new Set();let done=false;
            for(let page=0;page<100;page++){
              const response=await rpc.sendRequest('thread/list',{limit:100,cursor,archived,modelProviders:null,sourceKinds:null});
              if(!Array.isArray(response?.data))throw Error();
              for(const thread of response.data){
                const type=thread.status?.type;
                if(type==='active'){busy=true;active.add(thread.id);}
                else if(!['idle','notLoaded'].includes(type))throw Error();
              }
              if(response.nextCursor===null){done=true;break;}
              if(typeof response.nextCursor!=='string'||seen.has(response.nextCursor))throw Error();
              seen.add(response.nextCursor);cursor=response.nextCursor;
            }
            if(!done)throw Error();
          }
          // Offline model calls may be stalled while shell/tool work still legitimately progresses.
          for(const id of active){
            if(host!=='local'){localSafe=false;continue;}
            const history=await rpc.getLoadedConversationHistory(id);
            if(!Array.isArray(history?.turns)){localSafe=false;continue;}
            if(!history.turns.some(t=>t.status==='inProgress'))localSafe=false;
            for(const turn of history.turns.filter(t=>t.status==='inProgress')){
              if(!Array.isArray(turn.items)){localSafe=false;continue;}
              for(const item of turn.items)if(!['agentMessage','reasoning','userMessage'].includes(item.type)&&!['completed','failed','declined','cancelled','interrupted'].includes(item.status))localSafe=false;
            }
          }
          const fresh=await rpc.getWorkInProgress();
          if(!Array.isArray(fresh))throw Error();
          if(fresh.length){busy=true;if(fresh.some(w=>!['active-runtime','active-turn'].includes(w.kind)||w.conversationId&&!active.has(w.conversationId)))localSafe=false;}
          if(store.get(api.initial[p.clients],host).client!==state.client)throw Error();
        }
        if(identity(store)?.accountId!==account||JSON.stringify(store.get(api.initial[p.hosts]))!==JSON.stringify(hosts))throw Error();
        return {known:true,busy,localSafe};
      }catch{return {known:false,busy:false,localSafe:false};}
    },
    async refreshQuota({client,force=true}={}) {
      try {await init();} catch(error) {if(client)return win.__cqbQuotaCache.refresh(client,{force});throw error;}
      const store=rootStore(),currentClient=store?.queryClient;
      if(client&&currentClient&&client!==currentClient)return {status:'account-changed'};
      const fetchNative=store&&api.p.quotaFetch&&typeof api.initial[api.p.quotaFetch]==='function'
        ? ({signal})=>api.initial[api.p.quotaFetch](store,{cause:'usage_settings',signal}) : undefined;
      return win.__cqbQuotaCache.refresh(currentClient??client,{fetchNative,force});
    },
    async sendRound({isCurrent = () => true} = {}) {
      await init(); const store = rootStore(), account = identity(store)?.accountId;
      if (!api.support.send) throw new Error(t('客户端功能接口不可用'));
      if (!account) throw new Error(t('当前账户和额度数据不一致'));
      const all = drafts(store,account);
      const nav = store.get(api.initial[api.p.navigation]);
      const original = chatRoute(nav);
      const results = {sent:0,failed:0,skipped:0};
      let navigationAttempted = false;
      try {
        for (const draft of all) {
          if (disposed || !isCurrent() || identity(store)?.accountId !== account) { results.skipped += all.length-results.sent-results.failed-results.skipped; break; }
          const fresh = drafts(store,account).find(d => d.kind === draft.kind && d.id === draft.id);
          if (!fresh || fresh.stamp !== draft.stamp) { results.skipped++; continue; }
          try {
            navigationAttempted = true;
            if (draft.kind === 'local') {
              const host=store.get(api.initial[api.p.host],draft.id);
              const navigated=api.p.navigationMode==='native-method'
                ? await nav.navigateToLocalConversation(draft.id,host==='local' ? undefined : host)
                : await api.initial[api.p.navigateLocal](store,draft.id,host);
              if(navigated===false)throw new Error(t('客户端功能接口不可用'));
            }
            else await nav.navigate(draft.kind === 'chatgpt' ? `/c/${encodeURIComponent(draft.id)}` : `/remote/${encodeURIComponent(draft.id)}`);
            let composer, submit, submission;
            for (let i = 0; i < 100; i++) {
              if (disposed || !isCurrent()) break;
              composer = currentComposer(draft);
              submission=composer&&handler(composer.node,draft);
              if(submission&&!submission.recognized)break;
              if(submission&&!submission.blocked){submit=submission.submit;break;}
              composer = null; await wait(100);
            }
            if(submission&&!submission.recognized){results.error=submission.error;results.skipped+=all.length-results.sent-results.failed-results.skipped;break;}
            const latest = drafts(store,account).find(d => d.kind === draft.kind && d.id === draft.id);
            if((!composer||!submit)&&!disposed&&isCurrent()&&identity(store)?.accountId===account)results.error??=t('聊天提交尚未就绪，草稿已保留');
            if (!composer || !submit || latest?.stamp !== draft.stamp || identity(store)?.accountId !== account || !isCurrent()) { results.skipped++; continue; }
            // Native submission owns context, attachments, permissions, queues and draft rollback.
            // Never synthesize plain text requests or manually delete a draft.
            let accepted = false;
            await submit({focusComposerAfterSubmit:false,onAccepted:() => { accepted = true; },onSubmitted:() => { accepted = true; }});
            accepted ? results.sent++ : results.failed++;
          } catch { results.failed++; }
        }
      } finally {
        if (navigationAttempted && original && !disposed && isCurrent() && identity(store)?.accountId === account) {
          try { await nav.navigate(original,{replace:true}); } catch { /* Restoration must not discard the send results. */ }
        }
      }
      return results;
    },
    dispose() { disposed = true; unsubscribe?.(); unsubscribe = null; },
  };
})();
