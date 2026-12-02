// Upgrade Judas's existing sofa and install the reusable visitor app.
(function(){
    'use strict';
    var MODEL='https://raw.githubusercontent.com/judasshuffle/robotdolly-world-assets/main/assets/texture-repair/texture-repair-20261020/abdc07dfa0090a2f5462/model.fbx';
    var E={Entities:Entities,Script:Script,MyAvatar:MyAvatar,Vec3:Vec3,Quat:Quat,Uuid:Uuid,print:print,serverURL:Script.resolvePath('../seat-server.js')};
    var L=Script.require(Script.resolvePath('../seat-layout.js'));
    var B=Script.require(Script.resolvePath('../seat-builder.js')).create(E,L);
    var oldApps=[],started=false;
    function app(){started=true;ScriptDiscoveryService.loadOneScript(Script.resolvePath('../sofa-app.js'));}
    function fail(e){print('ROBOTDOLLY_SOFA_INSTALL_ERROR '+String(e));if(!started&&oldApps.length)ScriptDiscoveryService.loadOneScript(oldApps[oldApps.length-1]);Window.alert('Seat setup: '+String(e));Script.stop();}
    try{
        var sofas=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,['id','modelURL','position']);}).filter(function(p){return p.modelURL===MODEL;});
        sofas.sort(function(a,b){return Vec3.distance(MyAvatar.position,a.position)-Vec3.distance(MyAvatar.position,b.position);});
        if(!sofas.length)throw Error("Move within 12 metres of Judas's sofa to upgrade it.");
        var snapshot=B.describe(sofas[0].id),layout=snapshot.layout,legacy=!!(snapshot.controller&&L.data(snapshot.controller).version!==2);
        print('ROBOTDOLLY_SOFA_CONFIG '+JSON.stringify({furnitureID:String(sofas[0].id),controllerID:snapshot.controller?String(snapshot.controller.id):'',layout:layout}));
        B.allowed(snapshot);
        ScriptDiscoveryService.getRunning().forEach(function(s){
            if(/^https:\/\/raw\.githubusercontent\.com\/judasshuffle\/robotdolly-sit-script\/[^/]+\/sofa-app\.js$/.test(s.url)){oldApps.push(s.url);ScriptDiscoveryService.stopScript(s.url,false);}
        });
        if(!snapshot.controller){layout.count=2;layout.spacing=snapshot.furniture.dimensions.x*.44;}
        var result=B.apply(sofas[0].id,layout),props={serverScripts:Script.resolvePath('../seat-server.js')};
        if(legacy){props.visible=true;props.ignorePickIntersection=false;props.dimensions={x:.2,y:.2,z:.2};props.color={red:65,green:183,blue:183};props.alpha=.45;}
        Entities.editEntity(result.controllerID,props);
        Script.setTimeout(function(){Entities.getServerScriptStatus(result.controllerID,function(ok,running,status,error){
            print('ROBOTDOLLY_SOFA_SERVER_STATUS '+JSON.stringify({success:ok,running:running,status:status,error:error}));
            if(!ok||!running){fail(error||status);return;}
            app();print('ROBOTDOLLY_SOFA_UPDATED '+JSON.stringify(result));
            Window.alert('Updated: flat cushion SIT labels and a visible 20 cm controller cube. Open SEATS to choose furniture, change the sitter count, and save its settings.');Script.stop();
        });},2000);
    }catch(e){fail(e.message||e);}
}());
