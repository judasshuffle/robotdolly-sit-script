const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Hud=require('./sofa-hud.js');
function run(failHUD=false,suppressHUD=false){
 const signals=[];function signal(){const s=new Set();const x={connect:f=>s.add(f),disconnect:f=>s.delete(f),emit:(...a)=>[...s].forEach(f=>f(...a)),count:()=>s.size};signals.push(x);return x;}
 let seated=false,tick,removed=0,deleted=[],rpc=[],lastState,alerts=[];
 const state=()=>({seated,pose:'sit1',offset:{x:0,y:0,z:0},yaw:0,poses:[]});
 const session={state,ready:()=>true,start:()=>{seated=true;return true;},stop:()=>seated=false,update:()=>{},tell:()=>{},select:()=>{},adjust:()=>{},reset:()=>{}};
 const button={clicked:signal(),editProperties:()=>{}};
 const tablet={addButton:()=>button,removeButton:()=>removed++,gotoWebScreen:()=>{if(failHUD)throw Error('HUD failure');},gotoHomeScreen:()=>{},webEventReceived:signal(),emitScriptEvent:v=>lastState=JSON.parse(v)};
 const config={controllerID:'controller',sofaID:'sofa',index:0};
 const ctx={MyAvatar:{sessionUUID:'visitor',onLoadComplete:signal()},location:{hostChanged:signal()},HMD:{active:false,displayModeChanged:signal()},Controller:{keyPressEvent:signal(),actionEvent:signal()},
 Tablet:{getTablet:()=>tablet},Script:{require:p=>p==='seat-session.js'?{create:()=>session}:p==='sofa-hud.js'?Hud:'<html></html>',resolvePath:p=>p,setInterval:f=>(tick=f,1),clearInterval:()=>{},update:signal()},
 Entities:{getEntityProperties:()=>({userData:JSON.stringify({robotdollySit:config})}),callEntityServerMethod:(id,m,args)=>rpc.push({m,args}),deleteEntity:id=>deleted.push(id)},
 Messages:{subscribe:()=>{},unsubscribe:()=>{},messageReceived:signal()},Uuid:{generate:()=> 'request'},AnimationCache:{},Settings:{},Quat:{},Vec3:{},Window:{alert:m=>alerts.push(m)},print:()=>{}};
 ctx.suppressHUD=suppressHUD;
 const rider=require('./seat-client.js').create(ctx,config,()=>deleted.push('closed'));tick();
 assert(rpc.some(x=>x.m==='reserve'),'reservation begins without constructing a HUD');
 ctx.Messages.messageReceived.emit('robotdolly.sit.controller',JSON.stringify({token:'request',recipient:'visitor',index:0,sofaID:'sofa',seat:{name:'Sofa / seat 1',position:{x:0,y:0,z:0},rotation:{w:1}}}));
 assert(seated,'HUD failure must not cancel seating');
 if(suppressHUD){assert.equal(removed,0);assert.equal(alerts.length,0);assert.equal(tablet.webEventReceived.count(),0);rider.close(true);}
 else if(failHUD){assert.equal(removed,1,'partial HUD is cleaned up');assert.equal(alerts.length,1);ctx.Controller.actionEvent.emit(50,1);}
 else{tablet.webEventReceived.emit(JSON.stringify({app:'darkride-sit',action:'ready'}));assert(lastState.shared);tablet.webEventReceived.emit(JSON.stringify({app:'darkride-sit',action:'stand'}));}
 assert(!seated);assert.deepEqual(deleted,['closed']);assert(rpc.some(x=>x.m==='releaseSeat'));assert(signals.every(s=>s.count()===0),'all client and HUD hooks cleaned up');
}
run();run(true);run(false,true);console.log('Passed: isolated HUD module, reservation before UI, desktop tablet, web events, partial HUD failure cleanup, diagnostics without HUD buttons, Jump exit and seat release.');
