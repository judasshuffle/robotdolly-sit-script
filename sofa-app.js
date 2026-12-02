// Install this visitor app once via Running Scripts > From URL.
(function () {
    'use strict';
    var client = null;
    var E={MyAvatar:MyAvatar,Script:Script,Entities:Entities,Messages:Messages,
        Controller:Controller,location:location,Window:Window,print:print,Uuid:Uuid,
        AnimationCache:AnimationCache,Settings:Settings,Quat:Quat,Vec3:Vec3,Tablet:Tablet,HMD:HMD};
    var Client=Script.require(Script.resolvePath('seat-client.js'));
    function same(a,b){return String(a).toLowerCase()===String(b).toLowerCase();}
    function click(id,event) {
        if(event&&(event.isLeftButton===false||event.button&&event.button!=='Primary'))return;
        var p=Entities.getEntityProperties(id,['name','userData','parentID','position']);
        if(!/^Robot Dolly sofa SIT [12]$/.test(p.name))return;
        var c,controller;
        try {
            c=JSON.parse(p.userData).robotdollySit;
            if(!c||!same(c.sofaID,p.parentID)||[0,1].indexOf(c.index)<0)return;
            controller=Entities.getEntityProperties(c.controllerID,['name','userData','parentID']);
            if(controller.name!=='Robot Dolly sofa seat controller'||!same(controller.parentID,c.sofaID))return;
            if(!same(JSON.parse(controller.userData).robotdollySit.sofaID,c.sofaID))return;
        } catch(e){return;}
        if(Vec3.distance(MyAvatar.position,p.position)>4){Window.alert('Move closer to the sofa.');return;}
        if(client){Window.alert('Use Stand up before choosing another seat.');return;}
        print('ROBOTDOLLY_SIT_CLICK '+c.index);
        var closed=false;
        var next=Client.create(E,c,function(){closed=true;client=null;});
        if(!closed)client=next;
    }
    Entities.mousePressOnEntity.connect(click);
    Script.scriptEnding.connect(function(){Entities.mousePressOnEntity.disconnect(click);if(client)client.close(true);});
    print('ROBOTDOLLY_SIT_APP_READY');
}());
