import {parse} from './vendor/acorn/acorn.mjs';
import {openRendererArchive} from './asar-reader.mjs';
import {createHash} from 'node:crypto';

const literal=n=>n?.type==='Literal'?n.value:undefined;
const property=n=>(n?.property??n?.key)?.name??literal(n?.property??n?.key);
const one=items=>items.length===1?items[0]:null;
function visit(node,fn){
  if(!node?.type)return;fn(node);
  for(const value of Object.values(node)){
    if(Array.isArray(value)){for(const item of value)if(item?.type)visit(item,fn);}
    else if(value?.type)visit(value,fn);
  }
}
function has(node,fn){let result=false;visit(node,n=>{if(fn(n))result=true;});return result;}
const text=(node,value)=>has(node,n=>literal(n)===value);
const method=(node,value)=>has(node,n=>n.type==='MemberExpression'&&property(n)===value);
const objectKeys=(node,keys)=>node?.type==='ObjectExpression'&&keys.every(key=>node.properties.some(p=>property(p)===key));
const unwrap=n=>n?.type==='SequenceExpression'?n.expressions.at(-1):n;

export function discoverComposerContracts(source){
  const variants=new Set();let ast;
  try{ast=parse(source,{ecmaVersion:'latest',sourceType:'module'});}catch{return [];}
  visit(ast,n=>{
    // The newer view's handleSubmit is only a click wrapper. Its parent
    // carries the native options-based submitter alongside the block flags.
    if(objectKeys(n,['area','status','submit','view'])){
      const field=key=>n.properties.find(p=>property(p)===key)?.value;
      if(objectKeys(field('area'),['composerLink','submitComposer','historyBlocksSubmit','isInteractionBlocked'])&&
        objectKeys(field('status'),['conversationId','hasMessageContent','isResponseInProgress'])&&
        objectKeys(field('submit'),['blocked','audioBlocked','hasExecutionBlock','isSendLocked'])&&
        objectKeys(field('view'),['editor','inputInert']))variants.add('composer-input');
    }
    if(!objectKeys(n,['handleSubmit','submitDisabled']))return;
    if(objectKeys(n,['inputStatus','viewProps','historyBlocksSubmit','sendBlockReasons']))variants.add('status-view');
    else if(objectKeys(n,['isResponseInProgress']))variants.add('response-state');
  });
  return [...variants].sort();
}

// Parse module factories and export declarations only. Never evaluate archive code.
export function discoverRspackBindings(initialSource,{entry,chunk,composerSource=initialSource,threadSource=''}){
  const modules=new Map(),defs=[];
  const source=initialSource+'\n'+threadSource;
  for (const source of [initialSource,threadSource].filter(Boolean)) {
  const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'});
  const declaration=one(ast.body.flatMap(n=>n.declaration?.declarations??[]).filter(n=>n.id?.name==='__webpack_modules__'));
  if(declaration?.init?.type!=='ObjectExpression')throw Error('Rspack module table unavailable');
  for(const p of declaration.init.properties){
    const fn=p.value,id=String(property(p));
    if(fn?.type!=='FunctionExpression'||modules.has(id))throw Error('Ambiguous Rspack factory');
    const m={id,exports:new Map(),imports:new Map(),defs:[],body:fn.body,functions:fn.body.body.filter(n=>n.type==='FunctionDeclaration'),source:source.slice(p.start,p.end),require:fn.params[2]?.name??null};
    for(const n of fn.body.body){
      if(n.type==='VariableDeclaration')for(const d of n.declarations)if(d.id.type==='Identifier'&&d.init){
        m.defs.push(d);
        if(d.init.type==='CallExpression'&&d.init.callee.name===m.require&&typeof literal(d.init.arguments[0])==='string')m.imports.set(d.id.name,literal(d.init.arguments[0]));
      }
    }
    visit(fn.body,n=>{
      if(n.type!=='CallExpression'||n.callee.type!=='MemberExpression'||n.callee.object.name!==m.require||property(n.callee)!=='d')return;
      for(const [index,arrow]of [[1,true],[2,false]])for(const p of n.arguments[index]?.properties??[]){
        const value=arrow?p.value?.body:p.value;
        if(value?.type==='Identifier')m.exports.set(value.name,String(property(p)));
      }
    });
    for(const d of m.defs)if(m.exports.has(d.id.name))defs.push({m,node:d.init,name:d.id.name,key:`${id}:${m.exports.get(d.id.name)}`});
    modules.set(id,m);
  }
  }
  const references={};
  function reference(m,node){
    node=unwrap(node);
    if(node?.type==='Identifier'&&m.exports.has(node.name))return {id:m.id,export:m.exports.get(node.name)};
    if(node?.type==='MemberExpression'&&m.imports.has(node.object.name))return {id:m.imports.get(node.object.name),export:String(property(node))};
    return null;
  }
  function add(ref){if(!ref||!/^[-\w$]+$/.test(ref.id)||!/^[-\w$]+$/.test(ref.export))return null;const key=`${ref.id}:${ref.export}`;references[key]=ref;return key;}
  const key=d=>d?add({id:d.m.id,export:d.m.exports.get(d.name)}):null;
  const calls=defs.filter(d=>d.node.type==='CallExpression');
  const event=one(calls.filter(d=>objectKeys(d.node.arguments[2],['onMount'])&&text(d.node,'turn-completed')&&method(d.node,'subscribe')));
  const composer=one(calls.filter(d=>literal(d.node.arguments[0])==='ComposerScope'));
  const legacyBinding=one(calls.filter(d=>d.m.source.includes('client-thread-bindings-v1')&&d.node.arguments[1]?.type==='ArrowFunctionExpression'&&text(d.node,'local:')));
  const threadBindings=[];
  for (const scope of calls.filter(d=>literal(d.node.arguments[0])==='ThreadScope'&&d.m.source.includes('draft-thread-identities-v1'))) {
    for (const derived of calls.filter(d=>d.m===scope.m&&d.node.arguments[0]?.name===scope.name&&method(d.node,'routeConversationId')&&has(d.node,n=>property(n)==='clientThreadId'))) {
      visit(derived.node.arguments[1],n=>{
        if(n.type!=='CallExpression'||n.callee.type!=='Identifier'||n.arguments.length!==2)return;
        const atom=calls.find(d=>d.m===scope.m&&d.name===n.arguments[0]?.name&&d.node.arguments[1]?.type==='ArrowFunctionExpression'&&literal(d.node.arguments[1].body)===null);
        if(atom)threadBindings.push(atom);
      });
    }
  }
  const threadBinding=one([...new Set(threadBindings)]),binding=threadSource?threadBinding:threadBinding??legacyBinding;
  const navigation=one(calls.filter(d=>objectKeys(d.node.arguments[1],['navigate','navigateToLocalConversation','prepareNavigation'])));
  const rootKeys=[event,binding,navigation].filter(Boolean).map(d=>JSON.stringify(reference(d.m,d.node.arguments[0])));
  const root=rootKeys.length>=2&&new Set(rootKeys).size===1?add(JSON.parse(rootKeys[0])):null;
  const mountedNavigation=[];
  if(root&&!navigation)for(const m of modules.values())visit(m.body,n=>{
    if(n.type!=='CallExpression'||n.callee.type!=='MemberExpression'||property(n.callee)!=='set'||!objectKeys(n.arguments[1],['navigate','navigateToLocalConversation','prepareNavigation']))return;
    const stores=[];
    visit(m.body,d=>{if(d.type==='VariableDeclarator'&&d.id.name===n.callee.object.name&&d.init?.type==='CallExpression')stores.push(reference(m,d.init.arguments[0]));});
    if(stores.length===1&&JSON.stringify(stores[0])===rootKeys[0]){const ref=reference(m,n.arguments[0]);if(ref)mountedNavigation.push(ref);}
  });
  const navigationKey=key(navigation)??add(one([...new Map(mountedNavigation.map(ref=>[JSON.stringify(ref),ref])).values()]));
  const host=one(calls.filter(d=>{
    const arrow=d.node.arguments[1],body=arrow?.body,last=body?.type==='BlockStatement'?body.body.at(-1)?.argument:body;
    if(JSON.stringify(reference(d.m,d.node.arguments[0]))!==rootKeys[0])return false;
    const hostSet=n=>method(n,'has')&&method(n,'values')&&method(n,'next');
    if(last?.type==='LogicalExpression'&&literal(last.right)==='local'&&hostSet(d.node))return true;
    const compute=last?.type==='CallExpression'&&property(last.callee)==='derived$'&&last.arguments[1]?.body;
    const lookup=compute?.left, getter=arrow?.params?.[2]?.properties?.find(p=>property(p)==='get')?.value;
    if(compute?.operator!=='??'||literal(compute.right)!=='local'||lookup?.type!=='CallExpression'||!getter||
      lookup.arguments[0]?.name!==getter.name||lookup.arguments[1]?.name!==arrow.params[1]?.name)return false;
    return d.m.functions.some(f=>f.id.name===lookup.callee.name&&hostSet(f)&&text(f,'local'));
  }));
  const storage=[];
  if(binding&&binding===legacyBinding)visit(binding.node.arguments[1],n=>{
    if(n.type==='CallExpression'&&n.arguments.length===2&&n.arguments[1]?.type==='UnaryExpression'&&n.arguments[1].operator==='void'){
      const ref=reference(binding.m,n.callee);if(ref)storage.push(add(ref));
    }
  });
  const draftStorageModules=new Set();
  if(threadBinding)for(const m of modules.values())if(m.source.includes('composer-prompt-drafts-v2')&&m.source.includes('composer-prompt-drafts-v1')) {
    draftStorageModules.add(m);
    const prompt=m.defs.find(d=>literal(d.init)==='composer-prompt-drafts-v2');
    if(prompt)for(const {init} of m.defs){
      if(init.type!=='CallExpression'||init.arguments[0]?.name!==prompt.id.name||
        !objectKeys(init.arguments[1],['legacyStorageKey'])||!text(init.arguments[1],'composer-prompt-drafts-v1'))continue;
      const target=modules.get(reference(m,init.callee)?.id);
      if(target)draftStorageModules.add(target);
    }
  }
  for(const m of draftStorageModules){
    const retained=m.defs.find(d=>literal(d.init)==='composer-retained-documents-v1');
    if(retained)visit(m.body,n=>{
      if(n.type==='CallExpression'&&n.arguments[0]?.name===retained.id.name&&n.arguments[1]?.type==='ObjectExpression'&&!n.arguments[1].properties.length){const ref=reference(m,n.callee);if(ref)storage.push(add(ref));}
    });
  }
  const readStorage=one([...new Set(storage)].filter(Boolean));
  const clients=one(calls.filter(d=>objectKeys(d.node.arguments[1]?.body,['status','client'])&&text(d.node.arguments[1].body,'unavailable')&&JSON.stringify(reference(d.m,d.node.arguments[0]))===rootKeys[0]));
  const hostRefs=[];
  if(clients)for(const d of clients.m.defs)visit(d.init,n=>{
    if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&property(n.callee)==='includes'&&n.callee.object.type==='CallExpression'){
      const ref=reference(clients.m,n.callee.object.arguments[0]);if(ref)hostRefs.push(add(ref));
    }
  });
  const hosts=one([...new Set(hostRefs)].filter(Boolean));
  const readyClients=clients&&one(calls.filter(d=>d.m===clients.m&&text(d.node,'ready')&&method(d.node,'client')&&has(d.node,n=>n.type==='Identifier'&&n.name===clients.name)));
  const monitor=root&&clients&&hosts&&['getWorkInProgress','getLoadedConversationHistory','sendRequest'].every(name=>source.includes(name+'(')||source.includes('get '+name+'('))?{clients:key(readyClients??clients),...(readyClients?{rawClients:key(clients)}:{}),hosts,init:[]}:null;
  const quotaReaders=[];
  for(const m of modules.values()){
    const reads=m.functions.filter(f=>has(f,n=>n.type==='CallExpression'&&property(n.callee)==='safeGet'&&literal(n.arguments[0])==='/wham/usage'));
    for(const f of m.functions)if(m.exports.has(f.id.name)&&has(f,n=>n.type==='CallExpression'&&reads.some(read=>read.id.name===n.callee.name)&&n.arguments[0]?.name===f.params[0]?.name&&objectKeys(n.arguments[1],['expectedIdentity'])))quotaReaders.push({m,name:f.id.name});
  }
  const composerContracts=discoverComposerContracts(composerSource);
  const completion=!!(root&&event),send=!!(root&&composer&&binding&&navigationKey&&host&&readStorage&&composerContracts.length&&['focusComposerAfterSubmit','onAccepted'].every(name=>composerSource.includes(name)));
  return {schema:2,discovery:'rspack-syntax',rspack:{entry,chunk},references,initial:chunk,shared:chunk,scope:root,
    initEvents:'__cqbReady',completionEvent:key(event),composerScope:key(composer),initSend:[],readStorage,navigation:navigationKey,conversationBinding:key(binding),host:key(host),navigationMode:'native-method',monitor,quotaFetch:key(one(quotaReaders)),
    draftIdentityMode:threadBinding?'thread-scope':'legacy-binding',composerContracts,capabilities:{completion,send,shutdown:!!monitor},reasons:{completion:completion?null:'completion-interface-unverified',send:send?null:'draft-interface-unverified'}};
}

export async function readRspackBindings(asar){
  const archive=await openRendererArchive(asar);
  try{
    const entries=[];
    for(const name of archive.entryScripts){const bytes=await archive.read(name);if(bytes.includes('__webpack_require__'))entries.push({name,bytes});}
    const entry=one(entries);if(!entry)throw Error('Ambiguous Rspack entry');
    const names=archive.names.filter(n=>n.startsWith('async/'));
    if(names.length>10000||names.reduce((n,name)=>n+(archive.size(name)??0),0)>512*1024*1024)throw Error('Rspack discovery budget exceeded');
    const candidates=[],composers=[],threads=[];
    for(const name of names){
      if(archive.size(name)<1000)continue;
      const bytes=await archive.read(name);
      if(['composer-prompt-drafts-v2','getWorkInProgress','turn-completed'].every(text=>bytes.includes(text)))candidates.push({name,bytes});
      if(['draft-thread-identities-v1','ThreadScope'].every(text=>bytes.includes(text)))threads.push({name,bytes});
      if(['handleSubmit','submitDisabled','focusComposerAfterSubmit','onAccepted'].every(text=>bytes.includes(text))&&discoverComposerContracts(bytes.toString('utf8')).length)composers.push({name,bytes});
    }
    const main=one(candidates);if(!main)throw Error('Ambiguous Rspack application chunk');
    const composer=one(composers);
    const thread=main.bytes.includes('client-thread-bindings-v1')?null:one(threads);
    if(!main.bytes.includes('client-thread-bindings-v1')&&!thread)throw Error('Ambiguous or missing native thread identity chunk');
    const bindings=discoverRspackBindings(main.bytes.toString('utf8'),{entry:entry.name,chunk:main.name,composerSource:composer?.bytes.toString('utf8')??'',threadSource:thread&&thread.name!==main.name?thread.bytes.toString('utf8'):''});
    const chunks=[...new Map([main,...thread?[thread]:[]].map(m=>[m.name,m])).values()];
    return {...bindings,rspack:{...bindings.rspack,chunks:chunks.map(m=>m.name)},fingerprints:Object.fromEntries([entry,...chunks,...composer?[composer]:[]].map(({name,bytes})=>[name,createHash('sha256').update(bytes).digest('hex')]))};
  }finally{await archive.close();}
}
