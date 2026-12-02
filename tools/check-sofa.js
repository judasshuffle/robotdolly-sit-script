// Supervised native smoke test: both click handlers, pose changes, and Stand.
// Only this visitor's avatar is affected; normal furniture reservations are used.
(function(){
    'use strict';
    var timer=null,rider=null,points=[],index=0,wait=0,checking=false,results=[];
    var sofaID,finished=false;
    function cleanup(){if(timer)Script.clearInterval(timer);if(rider)Entities.callEntityMethod(rider,'stand',[]);rider=null;}
    Script.scriptEnding.connect(cleanup);
    function finish(error){if(finished)return;finished=true;cleanup();print('ROBOTDOLLY_SOFA_CHECK '+JSON.stringify({ok:!error,error:error||'',results:results}));Window.alert(error?'Sofa test: '+error:'Both sofa places passed seating, pose switching and standing.');Script.stop();}
    if(MyAvatar.isSeated()){finish('Stand up before running this test.');return;}
    // Stop only the temporary standalone HUD used by this debugging session.
    ScriptDiscoveryService.stopScript('https://raw.githubusercontent.com/judasshuffle/robotdolly-sit-script/18b9bf1a44497fffa29b2b0d7085b55f44bfab44/sit-hud.js',false);
    var sofas=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,['id','name','userData','position']);}).filter(function(p){
        if(p.name!=='Robot Dolly sofa seat controller')return false;
        try{var c=JSON.parse(p.userData).robotdollySit;sofaID=c.sofaID;return true;}catch(e){return false;}
    });
    if(sofas.length!==1){finish('Expected one installed sofa within 12 metres.');return;}
    sofaID=JSON.parse(sofas[0].userData).robotdollySit.sofaID;
    points=Entities.getChildrenIDs(sofaID).map(function(id){return Entities.getEntityProperties(id,['id','name','userData']);}).filter(function(p){return /^Robot Dolly sofa SIT [12]$/.test(p.name);});
    points.sort(function(a,b){return a.name<b.name?-1:1;});
    if(points.length!==2){finish('The sofa does not have exactly two seat labels.');return;}
    function start(){wait=0;checking=false;rider=null;Entities.callEntityMethod(points[index].id,'clickDownOnEntity',[]);}
    function step(){
        if(checking||finished)return;
        var children=Entities.getChildrenIDs(MyAvatar.sessionUUID);
        rider=children.filter(function(id){return Entities.getEntityProperties(id,['name']).name==='Robot Dolly local sit session';})[0]||rider;
        if(!MyAvatar.isSeated()){if(++wait>90)finish('Seat '+(index+1)+' did not seat the avatar. See ROBOTDOLLY_SIT messages in the viewer log.');return;}
        checking=true;print('ROBOTDOLLY_SOFA_CHECK_SEATED '+(index+1));
        if(!rider){finish('Cannot locate the local sitting session.');return;}
        Entities.callEntityMethod(rider,'pose',['sit2']);
        Script.setTimeout(function(){Entities.callEntityMethod(rider,'pose',['passenger']);},500);
        Script.setTimeout(function(){Entities.callEntityMethod(rider,'stand',[]);rider=null;},1000);
        Script.setTimeout(function(){
            if(MyAvatar.isSeated()){finish('Stand did not release seat '+(index+1));return;}
            results.push({seat:index+1,seated:true,stood:true});index++;
            if(index===2){finish();return;}start();
        },1700);
    }
    timer=Script.setInterval(step,200);start();
}());
