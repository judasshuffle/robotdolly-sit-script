// Supervised visitor-side check of native seating, poses, HUD, and standing.
(function(){
    'use strict';
    var E={MyAvatar:MyAvatar,Script:Script,Entities:Entities,Messages:Messages,
        Controller:Controller,location:location,Window:Window,print:print,Uuid:Uuid,
        AnimationCache:AnimationCache,Settings:Settings,Quat:Quat,Vec3:Vec3,Tablet:Tablet,HMD:HMD,suppressHUD:true};
    var Client=Script.require(Script.resolvePath('../seat-client.js'));
    var L=Script.require(Script.resolvePath('../seat-layout.js'));
    var timer=null,client=null,points=[],index=0,started=0,checking=false,results=[],finished=false;
    function cleanup(){if(timer)Script.clearInterval(timer);if(client)client.close(true);client=null;}
    Script.scriptEnding.connect(cleanup);
    function finish(error){
        if(finished)return;finished=true;cleanup();
        print('ROBOTDOLLY_SOFA_CHECK '+JSON.stringify({ok:!error,error:error||'',results:results}));
        Window.alert(error?'Seat test: '+error:results.length+' places passed seating, pose switching and standing.');
        // Give the UI thread time to process the final HUD button removal.
        Script.setTimeout(function(){Script.stop();},500);
    }
    if(MyAvatar.isSeated()){finish('Stand up before running this test.');return;}
    var controllers=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,['id','name','parentID','userData','position']);})
        .filter(function(p){var c=L.data(p);return c&&c.version===2&&c.kind==='controller';});
    controllers.sort(function(a,b){return Vec3.distance(MyAvatar.position,a.position)-Vec3.distance(MyAvatar.position,b.position);});
    if(!controllers.length){finish('No installed seat controller within 12 metres.');return;}
    var cube=controllers[0];
    points=Entities.getChildrenIDs(cube.id).map(function(id){return Entities.getEntityProperties(id,['id','name','parentID','userData']);})
        .filter(function(p){return !!L.point(p.id,p,cube);});
    points.sort(function(a,b){return L.data(a).index-L.data(b).index;});
    if(points.length!==L.data(cube).seats.length){finish('The controller does not have the expected number of SIT labels.');return;}
    function start(){
        started=Date.now();checking=false;
        client=Client.create(E,L.point(points[index].id,points[index],cube),function(){});
    }
    function step(){
        if(checking||finished)return;
        if(!MyAvatar.isSeated()){
            if(Date.now()-started>20000)finish('Seat '+(index+1)+' did not seat the avatar. See ROBOTDOLLY_SIT messages in the viewer log.');return;
        }
        checking=true;print('ROBOTDOLLY_SOFA_CHECK_SEATED '+(index+1));
        var posesOK=client.pose('sit2');
        print('ROBOTDOLLY_SOFA_CHECK_POSE sit2 '+posesOK+' '+JSON.stringify(client.state()));
        Script.setTimeout(function(){var ok=client.pose('passenger');posesOK=ok&&posesOK;print('ROBOTDOLLY_SOFA_CHECK_POSE passenger '+ok+' '+JSON.stringify(client.state()));},500);
        Script.setTimeout(function(){client.close(true);client=null;},1000);
        Script.setTimeout(function(){
            if(MyAvatar.isSeated()){finish('Stand did not release seat '+(index+1));return;}
            if(!MyAvatar.collisionsEnabled){finish('Stand left environment collisions disabled for seat '+(index+1));return;}
            if(!posesOK){finish('A pose could not load for seat '+(index+1));return;}
            results.push({seat:index+1,seated:true,poses:true,stood:true,collisions:true});index++;
            if(index===points.length){finish();return;}start();
        },1700);
    }
    timer=Script.setInterval(step,200);start();
}());
