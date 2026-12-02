const assert=require('node:assert/strict'),L=require('./seat-layout.js'),Setup=require('./seat-setup.js');
function signal(){const s=new Set();return{connect:f=>s.add(f),disconnect:f=>s.delete(f),emit:(...a)=>[...s].forEach(f=>f(...a)),count:()=>s.size};}
const web=signal(),screen=signal(),messages=signal(),display=signal(),clicked=signal();
const rpc=[],subscriptions=new Set(),states=[],timeouts=new Map(),intervals=new Map();
let seq=0,mutations=0,removed=0,allowed=true;
const snapshot={furniture:{id:'furniture',name:'Bench'},controller:{id:'cube'},layout:{count:2,spacing:.6,x:0,height:0,depth:0,yaw:180}};
const tablet={webEventReceived:web,screenChanged:screen,addButton:()=>({clicked}),removeButton:()=>removed++,
 gotoWebScreen:url=>screen.emit('Web',url),gotoHomeScreen:()=>screen.emit('Home',''),emitScriptEvent:s=>states.push(JSON.parse(s))};
const B={create:()=>({describe:()=>JSON.parse(JSON.stringify(snapshot)),allowed:()=>{},read:()=>({id:'cube',position:{x:0,y:0,z:0},userData:JSON.stringify({robotdollySit:{kind:'controller'}})}),
 apply:(id,v)=>{mutations++;snapshot.layout=v;return{controllerID:'cube',revision:'new',count:v.count};}})};
const E={setupHTML:'<html></html>',Tablet:{getTablet:()=>tablet},HMD:{active:false,displayModeChanged:display},MyAvatar:{position:{x:0,y:0,z:0},sessionUUID:'visitor'},
 Script:{require:()=>'<html></html>',resolvePath:p=>p,setTimeout:f=>{const id=++seq;timeouts.set(id,f);return id;},clearTimeout:id=>timeouts.delete(id),
 setInterval:f=>{const id=++seq;intervals.set(id,f);return id;},clearInterval:id=>intervals.delete(id)},Uuid:{generate:()=>String(++seq)},print:()=>{},
 Messages:{messageReceived:messages,subscribe:c=>subscriptions.add(c),unsubscribe:c=>subscriptions.delete(c)},
 Entities:{findEntities:()=>['cube'],callEntityServerMethod:(id,m,args)=>rpc.push({id,m,args})},Vec3:{distance:()=>0}};
const setup=Setup.create(E,L,B,()=>allowed);
clicked.emit();assert.equal(states.at(-1).layout.count,2);
const emit=m=>web.emit(JSON.stringify({app:'robotdolly-seat-setup',...m}));
function reply(body){const req=rpc.filter(r=>r.m==='prepareEdit').at(-1);messages.emit('robotdolly.sit.cube',JSON.stringify({recipient:'visitor',token:req.args[0],...body}));}
emit({action:'save',layout:{...snapshot.layout,count:3}});assert.equal(mutations,0,'wait for the server before editing');
reply({kind:'edit',error:'Wait until everyone has stood up'});assert.equal(mutations,0);assert.match(states.at(-1).notice,/stood/);assert.equal(subscriptions.size,0);
emit({action:'save',layout:{...snapshot.layout,count:3}});reply({kind:'edit',ok:true});assert.equal(mutations,1);assert.equal(intervals.size,1);
[...intervals.values()][0]();assert.equal(rpc.at(-1).m,'finishEdit');
reply({kind:'editDone',ready:false});assert(states.at(-1).busy);
reply({kind:'editDone',ready:true});assert(!states.at(-1).busy);assert.equal(states.at(-1).layout.count,3);assert.match(states.at(-1).notice,/Saved with this furniture/);
assert.equal(intervals.size,0);assert.equal(timeouts.size,0);assert.equal(subscriptions.size,0);
allowed=false;emit({action:'save',layout:snapshot.layout});assert.equal(mutations,1);assert.match(states.at(-1).notice,/Stand/);
allowed=true;screen.emit('Web','https://example.com/');emit({action:'save',layout:snapshot.layout});assert.equal(mutations,1,'other tablet pages cannot edit this selection');
setup.close();assert.equal(removed,1);assert.equal(web.count()+screen.count()+messages.count()+display.count()+clicked.count(),0);
console.log('Passed: setup HUD loads saved layouts, waits for empty furniture, confirms server persistence, blocks seated edits and unrelated pages, and cleans up.');
