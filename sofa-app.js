// Install this visitor app once via Running Scripts > From URL.
(function () {
    'use strict';
    var client = null,setup=null;
    var E={MyAvatar:MyAvatar,Script:Script,Entities:Entities,Messages:Messages,
        Controller:Controller,location:location,Window:Window,print:print,Uuid:Uuid,
        AnimationCache:AnimationCache,Settings:Settings,Quat:Quat,Vec3:Vec3,Tablet:Tablet,HMD:HMD};
    var Client=Script.require(Script.resolvePath('seat-client.js'));
    var L=Script.require(Script.resolvePath('seat-layout.js'));
    try{
        E.serverURL=Script.resolvePath('seat-server.js');E.setupHTML=Script.require(Script.resolvePath('setup-page.js'));
        setup=Script.require(Script.resolvePath('seat-setup.js')).create(E,L,Script.require(Script.resolvePath('seat-builder.js')),function(){return !client;});
    }
    catch(e){print('ROBOTDOLLY_SEAT_SETUP_ERROR '+String(e)+' '+String(e.stack||''));}
    function click(id,event) {
        if(event&&(event.isLeftButton===false||event.button&&event.button!=='Primary'))return;
        if(setup&&setup.isPicking()){setup.pick(id);return;}
        var p=Entities.getEntityProperties(id,['id','name','userData','parentID','position']);
        var c,controller,tag=L.data(p);
        if(!tag)return;
        if(tag.version===2&&tag.kind==='controller'&&setup){setup.pick(id);return;}
        try {
            controller=Entities.getEntityProperties(tag.version===2?p.parentID:tag.controllerID,['id','type','name','userData','parentID']);
            c=L.point(id,p,controller);if(!c)return;
        } catch(e){return;}
        if(Vec3.distance(MyAvatar.position,p.position)>4){Window.alert('Move closer to the seat.');return;}
        if(client){Window.alert('Use Stand up before choosing another seat.');return;}
        print('ROBOTDOLLY_SIT_CLICK '+c.index);
        var closed=false;
        var next=Client.create(E,c,function(){closed=true;client=null;});
        if(!closed)client=next;
    }
    Entities.mousePressOnEntity.connect(click);
    Script.scriptEnding.connect(function(){Entities.mousePressOnEntity.disconnect(click);if(client)client.close(true);if(setup)setup.close();});
    print('ROBOTDOLLY_SIT_APP_READY');
}());
