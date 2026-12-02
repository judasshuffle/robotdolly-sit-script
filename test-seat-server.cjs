const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let clock=1000,caller='',replies=[],sweep;
const people={alice:{sessionUUID:'alice',position:{x:0,y:0,z:0}},bob:{sessionUUID:'bob',position:{x:0,y:0,z:0}},eve:{sessionUUID:'eve',position:{x:0,y:0,z:0}}};
const config={sofaID:'sofa',seats:[{position:{x:-.5,y:0,z:0}},{position:{x:.5,y:0,z:0}}]};
const ctx={Script:{remoteCallerID:'',setInterval:f=>(sweep=f,1),clearInterval:()=>{}},AvatarList:{getAvatar:id=>people[id]},
 Entities:{getEntityProperties:id=>id==='controller'?{userData:JSON.stringify({robotdollySit:config})}:{type:'Model',position:{x:0,y:0,z:0},rotation:{}}},
 Vec3:{sum:(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),multiplyQbyV:(q,v)=>v,distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)},
 Messages:{sendMessage:(ch,body)=>replies.push(JSON.parse(body))},Date:{now:()=>clock},print:()=>{}};
const C=vm.runInNewContext(fs.readFileSync(__dirname+'/seat-server.js','utf8'),ctx),server=new C();server.preload('controller');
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
console.log('Passed: two simultaneous people, occupied-seat rejection, retry, caller/token checks, release, lease expiry, disconnect and range limits.');
