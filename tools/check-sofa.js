// Supervised visitor-side check of native seating, poses, HUD, and standing.
(function(){
    'use strict';
    var E={MyAvatar:MyAvatar,Script:Script,Entities:Entities,Messages:Messages,
        Controller:Controller,location:location,Window:Window,print:print,Uuid:Uuid,
        AnimationCache:AnimationCache,Settings:Settings,Quat:Quat,Vec3:Vec3,Tablet:Tablet,HMD:HMD};
    var Client=Script.require(Script.resolvePath('../seat-client.js'));
    var timer=null,client=null,points=[],index=0,started=0,checking=false,results=[],finished=false;
    function cleanup(){if(timer)Script.clearInterval(timer);if(client)client.close(true);client=null;}
    Script.scriptEnding.connect(cleanup);
    function finish(error){
        if(finished)return;finished=true;cleanup();
        print('ROBOTDOLLY_SOFA_CHECK '+JSON.stringify({ok:!error,error:error||'',results:results}));
        Window.alert(error?'Sofa test: '+error:'Both sofa places passed seating, pose switching and standing.');Script.stop();
    }
    if(MyAvatar.isSeated()){finish('Stand up before running this test.');return;}
    points=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,['id','name','userData','position']);})
        .filter(function(p){return /^Robot Dolly sofa SIT [12]$/.test(p.name);});
    points.sort(function(a,b){return a.name<b.name?-1:1;});
    if(points.length!==2){finish('Expected one installed two-seat sofa within 12 metres.');return;}
    function start(){
        started=Date.now();checking=false;
        client=Client.create(E,JSON.parse(points[index].userData).robotdollySit,function(){});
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
            if(!posesOK){finish('A pose could not load for seat '+(index+1));return;}
            results.push({seat:index+1,seated:true,poses:true,stood:true});index++;
            if(index===2){finish();return;}start();
        },1700);
    }
    timer=Script.setInterval(step,200);start();
}());
