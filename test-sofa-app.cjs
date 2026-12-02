const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function signal(){const f=new Set();return{connect:x=>f.add(x),disconnect:x=>f.delete(x),emit:(...a)=>[...f].forEach(x=>x(...a)),count:()=>f.size};}
const mouse=signal(),ending=signal(),alerts=[],configs=[];
let closeCount=0,onClose,picked=[];
const sofa='sofa',controller='controller',config={sofaID:sofa,controllerID:controller,index:0};
// Native entity IDs may be UUID objects, while JSON userData contains strings.
const uuid={toString:()=>sofa};
const props={label:{name:'Robot Dolly sofa SIT 1',parentID:uuid,position:{x:1,y:0,z:0},userData:JSON.stringify({robotdollySit:config})},
 controller:{id:controller,name:'Robot Dolly sofa seat controller',parentID:uuid,userData:JSON.stringify({robotdollySit:{sofaID:sofa}})}};
const E={MyAvatar:{position:{x:0,y:0,z:0}},Entities:{mousePressOnEntity:mouse,getEntityProperties:id=>props[id]||{}},
 Script:{resolvePath:p=>p,scriptEnding:ending,require:p=>p==='seat-layout.js'?require('./seat-layout.js'):p==='seat-setup.js'?{create:()=>({isPicking:()=>false,pick:id=>picked.push(id),close:()=>{}})}:({create:(e,c,done)=>{configs.push(c);onClose=done;return{close:()=>{closeCount++;done();}};}})},
 Vec3:{distance:(a,b)=>Math.abs(a.x-b.x)},Window:{alert:m=>alerts.push(m)},print:()=>{}};
for(const key of ['Messages','Controller','location','Uuid','AnimationCache','Settings','Quat','Tablet','HMD'])E[key]={};
vm.runInNewContext(fs.readFileSync(__dirname+'/sofa-app.js','utf8'),E);
mouse.emit('unrelated',{});mouse.emit('label',{isLeftButton:false});assert.equal(configs.length,0);
mouse.emit('label',{button:'Secondary'});assert.equal(configs.length,0);
mouse.emit('label',{isLeftButton:true});assert.equal(configs.length,1);
mouse.emit('label',{});assert.equal(configs.length,1);assert.match(alerts.pop(),/Stand/);
onClose();props.label.parentID='other';mouse.emit('label',{});assert.equal(configs.length,1);
props.label.parentID=sofa;E.MyAvatar.position.x=10;mouse.emit('label',{});assert.match(alerts.pop(),/closer/);
E.MyAvatar.position.x=0;mouse.emit('label',{});onClose();
props.controller.userData=JSON.stringify({robotdollySit:{version:2,kind:'controller',seats:Array(12).fill({})}});
props.label.parentID={toString:()=>controller};props.label.userData=JSON.stringify({robotdollySit:{version:2,kind:'point',index:11}});
mouse.emit('label',{});assert.equal(configs.at(-1).index,11);assert.equal(configs.at(-1).sofaID,controller);
onClose();mouse.emit('controller',{});assert.deepEqual(picked,['controller']);
props.label.userData=JSON.stringify({robotdollySit:{version:2,kind:'point',index:12}});const before=configs.length;mouse.emit('label',{});assert.equal(configs.length,before);
props.label.userData=JSON.stringify({robotdollySit:{version:2,kind:'point',index:0}});mouse.emit('label',{});ending.emit();assert.equal(closeCount,1);assert.equal(mouse.count(),0);
console.log('Passed: native visitor click routing, furniture validation, duplicate and distance rejection, app exit cleanup.');
