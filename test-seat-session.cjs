const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Core = require('./seat-session.js');
const identity = {x: 0, y: 0, z: 0, w: 1};
const nil = '{00000000-0000-0000-0000-000000000000}';
function rig() {
    let seated = false, end, loading = false, pins = 0;
    const camera = {yaw:0,pitch:0};
    const history = [], installed = {}, settings = {}, entities = {};
    const A = {position: {x: 1, y: 2, z: 3}, orientation: identity, parentID: nil,
        skeletonModelURL: 'test-avatar', sessionUUID: 'visitor', collisionsEnabled: false,
        hmdLeanRecenterEnabled: true, isSeated: () => seated, getJointIndex: () => 0,
        getAnimationRoles: () => ['seatedIdle01', 'seatedTalk02', 'seatedLookLeft', 'leftHand', 'rightHand', 'walkFwd'],
        beginSit: (p, q) => { seated = true; A.pinJoint(0,p,q); A.collisionsEnabled = false; A.hmdLeanRecenterEnabled = false; },
        endSit: (p, q) => { seated = false; end = p; },
        pinJoint: (i, p, q) => { pins++; A.position=p; A.orientation=q; camera.yaw=0; camera.pitch=0; return true; },
        overrideRoleAnimation: (r, u) => { history.push('set:' + r); assert(!installed[r], 'must restore before replacing'); installed[r] = u; },
        restoreRoleAnimation: r => { history.push('restore:' + r); delete installed[r]; }};
    const E = {MyAvatar: A, Uuid: {NULL: nil}, location: {domainID: 'domain'},
        Script: {resourcesPath: () => 'qrc:///'},
        AnimationCache: {prefetch: () => ({}), getAnimation: () => ({getFrames: () => loading ? [] : Array(801)})},
        Settings: {getValue: (k, d) => settings[k] || d, setValue: (k, v) => settings[k] = v},
        Entities: {getEntityProperties: id => entities[id] || {}},
        Vec3: {sum: (a,b) => ({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}), multiplyQbyV: (q,v) => v},
        Quat: {multiply: (a,b) => b, fromPitchYawRollDegrees: () => identity}};
    const S = Core.create(E, () => {});
    return {S, A, E, installed, history, settings, entities, camera, pins:()=>pins, pinned: () => A.position, end: () => end,
        loading: v => loading = v};
}
const anchor = {position:{x:3,y:1,z:5},rotation:identity};
for(const initial of [true,false]){
    const r=rig();r.A.collisionsEnabled=initial;
    assert(r.S.start(anchor));assert.equal(r.A.collisionsEnabled,false);
    r.S.stop(true);assert.equal(r.A.collisionsEnabled,true,'standing restores solid movement even after an interrupted noclip state');
}
{
    const r = rig(); assert(r.S.start(anchor));
    assert.deepEqual(Object.keys(r.installed), ['seatedIdle01', 'seatedTalk02']);
    assert(r.S.select('sit2')); assert(r.S.select('passenger'));
    r.S.adjust('y', .02); assert.equal(r.pinned().y, 1.02);
    for(let i=0;i<40;i++) r.S.adjust('y', 99);
    assert.equal(r.S.state().offset.y, .35);
    r.S.adjust('yaw', NaN); assert.equal(r.S.state().yaw, 0);
    r.S.stop(true); assert.deepEqual(r.end(), {x:1,y:2,z:3});
    assert.equal(r.A.collisionsEnabled, true); assert.equal(r.A.hmdLeanRecenterEnabled, true);
    assert.equal(Object.keys(r.installed).length, 0);
    r.S.stop(true); assert(r.S.start(anchor)); assert.equal(r.S.state().offset.y, .35);
    r.S.reset(); assert.equal(r.pinned().y, 1); r.S.stop(true);
}
{
    const r=rig(); r.entities.chair={type:'Box',position:{x:10,y:0,z:0},rotation:identity};
    assert(r.S.start({...anchor,entityID:'chair'})); assert.equal(r.pinned().x,13);
    r.entities.chair.position.x=20; r.S.update(); assert.equal(r.pinned().x,23);
    delete r.entities.chair; r.S.update(); assert.equal(r.S.state().seated,false);
    assert.deepEqual(r.end(),{x:1,y:2,z:3});
}
{
    const r=rig(); r.S.start(anchor); r.E.location.domainID='elsewhere';
    r.A.position={x:50,y:60,z:70}; r.S.update(); assert.deepEqual(r.end(),r.A.position);
}
{
    const r=rig(); r.A.parentID='train'; assert.equal(r.S.start(anchor),false);
    r.A.parentID=nil; r.loading(true); assert.equal(r.S.start(anchor),false);
    r.loading(false); r.S.start(anchor); r.S.stop(true); assert(!r.S.state().seated);
    assert.equal(Object.keys(r.installed).length,0);
}
{
    const r=rig();r.entities.chair={type:'Box',position:{x:10,y:0,z:0},rotation:identity};
    assert(r.S.start({...anchor,entityID:'chair'}));assert.equal(r.pins(),1);
    r.camera.yaw=1.3;r.camera.pitch=-.4;
    for(let i=0;i<120;i++)r.S.update();
    r.S.select('sit2');r.S.adjust('y',.02);r.entities.chair.position.x=20;r.S.update();
    assert.deepEqual(r.camera,{yaw:1.3,pitch:-.4},'orbit direction survives frames, poses, adjustment and furniture movement');
    assert.equal(r.pins(),1,'do not reset native look-at after the initial sit');
    assert.equal(r.pinned().x,23);assert.equal(r.pinned().y,1.02);assert(r.S.state().seated);
    r.S.stop(true);
}
// Exercise the actual viewer adapter with desktop and HMD surfaces and event messages.
function adapter(hmd) {
    const signals = [];
    function signal(){const callbacks=new Set();const s={connect:f=>callbacks.add(f),disconnect:f=>callbacks.delete(f),emit:(...v)=>[...callbacks].forEach(f=>f(...v)),count:()=>callbacks.size};signals.push(s);return s;}
    const r=rig(), panels=[];let opened=0,home=0;
    const button={clicked:signal(),editProperties:()=>{}};
    const tablet={addButton:()=>button,removeButton:()=>{},webEventReceived:signal(),emitScriptEvent:()=>{},gotoWebScreen:()=>{},gotoHomeScreen:()=>home++};
    const E={...r.E,Tablet:{getTablet:()=>tablet},HMD:{active:hmd,displayModeChanged:signal(),openTablet:()=>opened++,closeTablet:()=>{}},
        Controller:{keyPressEvent:signal()},OverlayWebWindow:function(p){this.visible=p.visible;this.webEventReceived=signal();this.emitScriptEvent=()=>{};this.setVisible=v=>this.visible=v;this.close=()=>this.visible=false;panels.push(this);}};
    E.Entities.mousePressOnEntity=signal();E.MyAvatar.onLoadComplete=signal();E.location.hostChanged=signal();
    E.MyAvatar.getJointPosition=()=>({x:1,y:1,z:1});E.MyAvatar.getHeight=()=>1.8;
    E.Quat.cancelOutRollAndPitch=q=>q;E.Script={...E.Script,require:()=>Core,resolvePath:p=>p,update:signal(),scriptEnding:signal()};
    vm.runInNewContext(fs.readFileSync(__dirname+'/sit-hud.js','utf8'), E);
    const events=hmd?tablet.webEventReceived:panels[0].webEventReceived;
    events.emit(JSON.stringify({app:'darkride-sit',action:'here'}));assert(E.MyAvatar.isSeated());
    events.emit(JSON.stringify({app:'darkride-sit',action:'pose',id:'sit3'}));
    events.emit(JSON.stringify({app:'untrusted',action:'stand'}));assert(E.MyAvatar.isSeated());
    events.emit(JSON.stringify({app:'darkride-sit',action:'stand'}));assert(!E.MyAvatar.isSeated());
    if(hmd) assert.equal(opened,1);else assert(panels[0].visible);
    E.Script.scriptEnding.emit();assert(signals.every(s=>s.count()===0), 'all hooks disconnected');
    if(hmd) assert.equal(home,1);
}
adapter(false);adapter(true);
console.log('Passed: pose cycling/restoration, untouched hand/look roles, adjustment bounds/persistence, moving/deleted anchors, domain exit, parent conflict, loading failure, desktop + VR event adapters and complete cleanup.');
