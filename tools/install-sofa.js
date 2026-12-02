// One-time installer. Run from the GitHub commit URL while near the supplied sofa.
// Creates only three tagged child entities; leaves the sofa's own properties intact.
(function () {
    'use strict';
    var MODEL = 'https://raw.githubusercontent.com/judasshuffle/robotdolly-world-assets/main/assets/texture-repair/texture-repair-20261020/abdc07dfa0090a2f5462/model.fbx';
    var PREFIX = 'Robot Dolly sofa ', made = [], done = false;
    function valid(id) { return id && !/^\{?0{8}-0{4}-0{4}-0{4}-0{12}\}?$/.test(String(id)); }
    function report(body) {
        print('ROBOTDOLLY_SOFA_INSTALL ' + JSON.stringify(body));
    }
    function installApp(){
        ScriptDiscoveryService.getRunning().forEach(function(s){
            if(/^https:\/\/raw\.githubusercontent\.com\/judasshuffle\/robotdolly-sit-script\/[^/]+\/sofa-app\.js$/.test(s.url))ScriptDiscoveryService.stopScript(s.url,false);
        });
        Script.load(Script.resolvePath('../sofa-app.js'));
    }
    function fail(message) {
        report({ok:false,error:message,created:made});
        Window.alert('Robot Dolly Sit: ' + message); Script.stop();
    }
    function add(p) {
        var id = Entities.addEntity(p);
        if(!valid(id)) throw new Error('The domain did not allow a seat entity to be created.');
        made.push(id); return id;
    }
    var sofas=Entities.findEntities(MyAvatar.position,12).map(function(id){
        return Entities.getEntityProperties(id,['id','type','name','modelURL','position','rotation','dimensions','registrationPoint','script','serverScripts','userData']);
    }).filter(function(p){return p.modelURL===MODEL;});
    sofas.sort(function(a,b){return Vec3.distance(MyAvatar.position,a.position)-Vec3.distance(MyAvatar.position,b.position);});
    if(!sofas.length){fail('The supplied sofa was not found within 12 metres. Move next to it and run this installer again.');return;}
    var sofa=sofas[0],children=Entities.getChildrenIDs(sofa.id);
    var existing=children.map(function(id){return Entities.getEntityProperties(id,['id','name','userData']);}).filter(function(p){
        if(p.name!==PREFIX+'seat controller')return false;
        try{return JSON.parse(p.userData).robotdollySit.sofaID===sofa.id;}catch(e){return false;}
    });
    if(existing.length){
        var controllerID=existing[0].id,updated=[];
        children.forEach(function(id){
            var p=Entities.getEntityProperties(id,['name','userData']);
            try{
                var c=JSON.parse(p.userData).robotdollySit;
                if(!c||c.sofaID!==sofa.id)return;
                if(id===controllerID){
                    c.seats.forEach(function(s){s.rotation=Quat.fromPitchYawRollDegrees(0,180,0);});
                    Entities.editEntity(id,{serverScripts:Script.resolvePath('../seat-server.js'),userData:JSON.stringify({robotdollySit:c})});updated.push(id);
                }
                else if(c.controllerID===controllerID&&/^Robot Dolly sofa SIT [12]$/.test(p.name)){
                    Entities.editEntity(id,{script:Script.resolvePath('../seat-point.js')});updated.push(id);
                }
            }catch(e){}
        });
        print('ROBOTDOLLY_SOFA_UPDATED '+JSON.stringify({sofaID:sofa.id,controllerID:controllerID,updated:updated}));
        Script.setTimeout(function(){
            Entities.getServerScriptStatus(controllerID,function(success,running,status,error){
                print('ROBOTDOLLY_SOFA_SERVER_STATUS '+JSON.stringify({success:success,running:running,status:status,error:error}));
                if(running)installApp();
                Window.alert(running?'Robot Dolly Sit updated the existing seats. The reservation server is running. Click SIT 1 or SIT 2.':'Seat scripts updated, but the reservation server is not running: '+String(error||status));
                Script.stop();
            });
        },2000);
        return;
    }
    if(!Entities.canRez()){fail('You need entity creation permission in this domain to add the sofa seats.');return;}
    var d=sofa.dimensions,r=sofa.registrationPoint||{x:.5,y:.5,z:.5};
    if(!d || d.x<.7 || d.y<.2 || d.z<.3){fail('Unexpected sofa dimensions. No entities were added.');return;}
    var center={x:(.5-r.x)*d.x,y:(.5-r.y)*d.y,z:(.5-r.z)*d.z};
    var seats=[-1,1].map(function(side,i){return {
        name:i===0?'Sofa / seat 1':'Sofa / seat 2',
        position:{x:center.x+side*d.x*.22,y:center.y-d.y*.08,z:center.z+d.z*.14},
        rotation:Quat.fromPitchYawRollDegrees(0,180,0)
    };});
    report({stage:'before',sofa:sofa,seats:seats});
    try{
        var controller=add({type:'Box',name:PREFIX+'seat controller',parentID:sofa.id,
            localPosition:{x:0,y:0,z:0},dimensions:{x:.02,y:.02,z:.02},visible:false,collisionless:true,dynamic:false,
            grab:{grabbable:false},userData:JSON.stringify({robotdollySit:{version:1,sofaID:sofa.id,seats:seats}}),
            serverScripts:Script.resolvePath('../seat-server.js')});
        var points=seats.map(function(s,i){return add({type:'Text',name:PREFIX+'SIT '+(i+1),parentID:sofa.id,
            localPosition:{x:s.position.x,y:s.position.y+.32,z:s.position.z+.12},
            localRotation:{x:0,y:0,z:0,w:1},dimensions:{x:.32,y:.12,z:.01},
            text:'SIT '+(i+1),lineHeight:.075,textColor:{red:242,green:218,blue:175},backgroundColor:{red:24,green:32,blue:42},
            backgroundAlpha:.85,billboardMode:'yaw',unlit:true,collisionless:true,dynamic:false,
            grab:{grabbable:false},script:Script.resolvePath('../seat-point.js'),
            userData:JSON.stringify({robotdollySit:{version:1,controllerID:controller,sofaID:sofa.id,index:i}})});});
        Script.setTimeout(function(){
            var saved=made.map(function(id){return Entities.getEntityProperties(id,['id','type','name','parentID','localPosition','script','serverScripts','userData']);});
            if(saved.some(function(p){return !p.type;})){fail('Some seat entities did not persist. Check creation permission.');return;}
            var result={ok:true,sofaID:sofa.id,controllerID:controller,pointIDs:points,entities:saved};
            report(result);done=true;
            print('ROBOTDOLLY_SOFA_TWO_SEATS_READY '+sofa.id);
            installApp();
            Window.alert('Robot Dolly Sit added two places to the sofa. Click SIT 1 or SIT 2 to sit and open your pose HUD. Each place can hold one person.');
            Script.stop();
        },2500);
    }catch(e){fail(String(e.message||e));}
}());
