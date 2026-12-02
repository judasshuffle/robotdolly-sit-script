const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let clock=1000,caller='',replies=[],sweep,timers=0;
const people={alice:{sessionUUID:'alice',position:{x:0,y:0,z:0}},bob:{sessionUUID:'bob',position:{x:0,y:0,z:0}},eve:{sessionUUID:'eve',position:{x:0,y:0,z:0}}};
const config={sofaID:'sofa',seats:[{position:{x:-.5,y:0,z:0}},{position:{x:.5,y:0,z:0}}]};
const ctx={Script:{remoteCallerID:'',setInterval:f=>(sweep=f,timers++,1),clearInterval:()=>timers--},AvatarList:{getAvatar:id=>people[id]},
 Entities:{getEntityProperties:id=>id==='controller'?{type:'Box',position:{x:0,y:0,z:0},rotation:{},userData:JSON.stringify({robotdollySit:config})}:{type:'Model',position:{x:0,y:0,z:0},rotation:{}}},
 Vec3:{sum:(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),multiplyQbyV:(q,v)=>v,distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)},
 Messages:{sendMessage:(ch,body)=>replies.push(JSON.parse(body))},Date:{now:()=>clock},print:()=>{}};
const C=vm.runInNewContext(fs.readFileSync(__dirname+'/seat-server.js','utf8'),ctx),server=new C();server.preload('controller');
assert.equal(timers,0,'empty chairs do not poll');
function call(who,method,args){ctx.Script.remoteCallerID=who;server[method]('controller',args);return replies.at(-1);}
assert.equal(call('alice','reserve',['a','0']).index,0);
assert(call('bob','reserve',['b','0']).error,'two people cannot get one seat');
assert.equal(call('bob','reserve',['b','1']).index,1,'second person can reserve second seat');
assert.equal(call('alice','reserve',['a','0']).index,0,'retry preserves lease');
call('eve','releaseSeat',['a']);assert(call('eve','reserve',['e','0']).error,'another caller cannot release a lease');
call('alice','releaseSeat',['wrong']);assert(call('eve','reserve',['e','0']).error,'token required');
call('alice','releaseSeat',['a']);assert.equal(call('eve','reserve',['e','0']).index,0);
clock+=17000;sweep();assert.equal(call('alice','reserve',['a2','1']).index,1,'expiry frees seat');
delete people.alice;sweep();assert.equal(call('bob','reserve',['b2','1']).index,1,'disconnect frees seat');
people.eve.position.x=50;assert(call('eve','reserve',['e2','0']).error,'distance is checked on server');
call('bob','heartbeat',['wrong']);assert(replies.at(-1).evict,'heartbeat with invalid lease is rejected');
call('bob','releaseSeat',['b2']);assert.equal(timers,0);
config.version=2;config.kind='controller';config.revision='r1';delete config.sofaID;
config.seats=Array.from({length:12},(_,i)=>({position:{x:i*.6,y:0,z:0}}));
people.alice={sessionUUID:'alice',position:{x:0,y:0,z:0}};people.bob.position.x=6.6;people.eve.position.x=0;
assert.equal(call('bob','reserve',['last','11']).index,11,'twelve independent places are supported');
assert.equal(replies.at(-1).sofaID,'controller','portable cube is the seat anchor');
assert(call('alice','prepareEdit',['edit']).error,'occupied furniture cannot be reconfigured');
call('bob','releaseSeat',['last']);assert.equal(call('alice','prepareEdit',['edit']).ok,true);
assert(call('bob','reserve',['wait','11']).error,'editor holds the empty furniture against new reservations');
assert.equal(call('alice','finishEdit',['edit','r2']).ready,false,'server waits for the actual persisted revision');
config.revision='r2';assert.equal(call('alice','finishEdit',['edit','r2']).ready,true);assert.equal(timers,0);
assert.equal(call('bob','reserve',['after','11']).index,11);call('bob','releaseSeat',['after']);
call('alice','prepareEdit',['lost']);clock+=11000;sweep();assert.equal(timers,0,'abandoned edit lock expires and returns to sleep');
assert.equal(call('bob','reserve',['recovered','11']).index,11);call('bob','releaseSeat',['recovered']);
config.seats=config.seats.slice(0,1);assert.equal(call('alice','reserve',['one','0']).index,0);call('alice','releaseSeat',['one']);assert.equal(timers,0);
console.log('Passed: 1–12 places, simultaneous people, caller/token checks, occupancy, expiry, distance, safe edit locks, persisted revision confirmation and sleeping empty chairs.');
