const assert=require('node:assert/strict'),L=require('./seat-layout.js'),Builder=require('./seat-builder.js');
function scene(){
 let seq=0,permission=true,fail=false;
 const model={id:'model',type:'Model',name:'Chair',parentID:'nil',position:{x:0,y:0,z:0},dimensions:{x:2,y:1,z:.8},registrationPoint:{x:.5,y:.5,z:.5},userData:'{"original":true}'};
 const items={model},clone=x=>JSON.parse(JSON.stringify(x));
 const Q={fromPitchYawRollDegrees:(p,y,r)=>{const x=p*Math.PI/360,z=y*Math.PI/360;return{x:Math.sin(x)*Math.cos(z),y:Math.cos(x)*Math.sin(z),z:-Math.sin(x)*Math.sin(z),w:Math.cos(x)*Math.cos(z)};},
  multiply:(a,b)=>({x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z})};
 const E={serverURL:'seat-server.js',MyAvatar:{position:{x:0,y:0,z:0}},Vec3:{distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)},Quat:Q,Uuid:{generate:()=>`revision${++seq}`},Script:{resolvePath:p=>p},print:()=>{},
  Entities:{getEntityProperties:id=>clone(items[String(id)]||{}),getChildrenIDs:id=>Object.values(items).filter(p=>L.same(p.parentID,id)).map(p=>p.id),canRez:()=>permission,
   addEntity:p=>{if(fail&&p.type==='Text')return'{00000000-0000-0000-0000-000000000000}';const id='entity'+(++seq);items[id]={id,...clone(p),position:{x:0,y:0,z:0}};return id;},
   editEntity:(id,p)=>{if(!items[id])return null;Object.assign(items[id],clone(p));return id;},deleteEntity:id=>delete items[id]}};
 return {E,B:Builder.create(E,L),items,model,permission:v=>permission=v,fail:()=>fail=true};
}
const layout={count:3,spacing:.6,x:0,height:0,depth:.1,yaw:180};
{
 const r=scene(),result=r.B.apply('model',layout),cube=r.items[result.controllerID];
 assert.equal(cube.parentID,'model');assert.deepEqual(cube.dimensions,{x:.2,y:.2,z:.2});assert.equal(cube.visible,true);assert(cube.collisionless);
 assert.equal(r.model.userData,'{"original":true}');let markers=r.E.Entities.getChildrenIDs(cube.id).map(id=>r.items[id]);assert.equal(markers.length,3);
 assert.deepEqual(markers.map(p=>p.localPosition.x),[-.6,0,.6]);
 for(const p of markers){assert.equal(p.billboardMode,'none');assert.equal(p.localPosition.y,.015);assert(Math.abs(p.localRotation.x+Math.SQRT1_2)<1e-8);assert.equal(p.script,'');}
 assert.equal(r.B.describe(cube.id).layout.count,3);assert.equal(r.B.describe(markers[0].id).furniture.id,'model');
 // Hiding the cube is the owner's choice, preserved by subsequent HUD saves.
 cube.visible=false;r.B.apply('model',{...layout,count:1});assert.equal(cube.visible,false);assert.equal(r.E.Entities.getChildrenIDs(cube.id).length,1);
 assert.equal(L.data(cube).layout.count,1);assert.equal(r.B.describe('model').layout.count,1);
 const p=r.items[r.E.Entities.getChildrenIDs(cube.id)[0]];
 r.items.other={...r.model,id:'other',name:'Bench'};r.items.copy={...cube,id:'copy',parentID:'other'};r.items.copyPoint={...p,id:'copyPoint',parentID:'copy'};
 assert.equal(r.B.describe('copy').furniture.id,'other');assert.equal(L.point('copyPoint',r.items.copyPoint,r.items.copy).controllerID,'copy');
 assert.equal(L.point('copyPoint',{...r.items.copyPoint,parentID:'foreign'},r.items.copy),null);
 const before=JSON.stringify(r.items);for(const count of [0,13,1.5,NaN])assert.throws(()=>r.B.apply('model',{...layout,count}));assert.equal(JSON.stringify(r.items),before);
 r.permission(false);assert.throws(()=>r.B.apply('model',layout),/permission/);assert.equal(JSON.stringify(r.items),before);
}
{
 const r=scene();r.fail();assert.throws(()=>r.B.apply('model',layout));assert.deepEqual(Object.keys(r.items),['model'],'failed new installation removes only its own incomplete entities');
}
{
 const r=scene();r.items.old={id:'old',type:'Box',name:'Robot Dolly sofa seat controller',parentID:'model',position:{x:0,y:0,z:0},userData:JSON.stringify({other:'kept',robotdollySit:{version:1,sofaID:'model',seats:[{position:{x:-.4,y:-.1,z:.2}},{position:{x:.4,y:-.1,z:.2}}]}})};
 for(let i=0;i<2;i++)r.items['old'+i]={id:'old'+i,type:'Text',name:'Robot Dolly sofa SIT '+(i+1),parentID:'model',userData:JSON.stringify({robotdollySit:{controllerID:'old',sofaID:'model',index:i}})};
 const snapshot=r.B.describe('model');assert.equal(snapshot.layout.spacing,.8);r.B.apply('model',snapshot.layout);
 assert.equal(r.items.old0.parentID,'old');assert.equal(r.items.old1.parentID,'old');assert.equal(JSON.parse(r.items.old.userData).other,'kept');assert.equal(L.data(r.items.old).version,2);
 assert(!('sofaID' in L.data(r.items.old)),'portable controller stores no absolute furniture ID');
}
{
 const r=scene();
 // An earlier controller can have been removed while its old labels remain.
 for(let i=0;i<2;i++)r.items['orphan'+i]={id:'orphan'+i,type:'Text',name:'Robot Dolly sofa SIT '+(i+1),parentID:'model',userData:JSON.stringify({robotdollySit:{version:1,controllerID:'missing',sofaID:'model',index:i}})};
 const result=r.B.apply('model',{...layout,count:2});
 assert.equal(r.items.orphan0.parentID,result.controllerID);assert.equal(r.items.orphan1.parentID,result.controllerID);
 // Duplicate legacy labels are retired only after the current marker edits succeed.
 r.items.stale={id:'stale',type:'Text',name:'Robot Dolly sofa SIT 1',parentID:'model',userData:JSON.stringify({robotdollySit:{version:1,controllerID:'missing',sofaID:'model',index:0}})};
 r.items.unrelated={id:'unrelated',type:'Text',name:'Sign',parentID:'model',userData:'{}'};
 r.B.apply('model',{...layout,count:2});assert(!r.items.stale);assert(r.items.unrelated);
 assert.equal(r.E.Entities.getChildrenIDs(result.controllerID).length,2);
}
console.log('Passed: reusable 20 cm cubes, flat markers, persistent layouts, 3-to-1 resizing, manual visibility, cloning, legacy and orphan migration, validation and failure cleanup.');
