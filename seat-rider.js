// A local avatar child keeps the session alive even if the sofa's click label unloads.
(function () {
    'use strict';
    var id, config, session, hud, token, channel, timer, closed=false, waiting=true, attempts=0, beginAt=0, stage='preload';
    function rpc(method,args){Entities.callEntityServerMethod(config.controllerID,method,args||[token]);}
    function close(home){
        if(closed)return;closed=true;
        if(timer)Script.clearInterval(timer);
        if(config)rpc('releaseSeat');
        if(session)session.stop(home);
        if(hud)hud.close();
        Script.update.disconnect(update);Messages.messageReceived.disconnect(receive);
        if(channel)Messages.unsubscribe(channel);
        location.hostChanged.disconnect(leaving);MyAvatar.onLoadComplete.disconnect(leaving);
        Controller.keyPressEvent.disconnect(key);Controller.actionEvent.disconnect(action);
        if(id)Entities.deleteEntity(id);
    }
    function leaving(){close(false);}
    function key(e){if(e.isControl&&e.isShifted&&String(e.text).toLowerCase()==='s')close(true);}
    function action(id,value){if(id===50&&value>0&&!waiting)close(true);}
    function update(){
        if(!session||closed)return;
        session.update();
        if(!waiting&&!session.state().seated)close(false);
    }
    function receive(ch,text){
        if(ch!==channel||closed)return;
        var r;try{r=JSON.parse(text);}catch(e){return;}
        if(r.token!==token||String(r.recipient).toLowerCase()!==String(MyAvatar.sessionUUID).toLowerCase())return;
        if(r.error){print('ROBOTDOLLY_SIT '+r.error);close(true);Window.alert(r.error);return;}
        if(!waiting||r.index!==config.index||r.sofaID!==config.sofaID||!r.seat)return;
        waiting=false;
        var anchor={entityID:r.sofaID,position:r.seat.position,rotation:r.seat.rotation,name:r.seat.name};
        if(!session.start(anchor)){print('ROBOTDOLLY_SIT '+session.state().notice);close(false);return;}
        print('ROBOTDOLLY_SIT_SEATED '+r.index+' '+r.seat.name);
        try {
            hud=Script.require(Script.resolvePath('sofa-hud.js')).open(session,function(){close(true);},{
                tablet:Tablet.getTablet('com.highfidelity.interface.tablet.system'),
                html:Script.require(Script.resolvePath('hud-page.js')),HMD:HMD,Controller:Controller});
            hud.render(session.state());
        } catch(e) {
            print('ROBOTDOLLY_SIT_HUD_ERROR '+String(e)+' '+String(e.stack||'')+' line='+String(e.lineNumber||''));
            Window.alert('You are seated, but the HUD could not open. Press Jump or Ctrl+Shift+S to stand.');
        }
    }
    function tick(){
        if(closed)return;
        if(waiting){
            // Bundled FBX parsing can take a moment after first prefetch. Retry only while unreserved.
            if(Date.now()-beginAt>18000){
                var reason=session.ready()?'The sofa reservation server did not respond.':'The bundled sitting animation is unavailable.';
                print('ROBOTDOLLY_SIT_TIMEOUT '+reason);close(false);Window.alert(reason);return;
            }
            if(++attempts>=2 && session.ready())rpc('reserve',[token,String(config.index)]);
        }else rpc('heartbeat');
    }
    this.preload=function(entityID){
        id=entityID;
        try{
            config=JSON.parse(Entities.getEntityProperties(id,['userData']).userData).robotdollySit;
            token=String(Uuid.generate());channel='robotdolly.sit.'+config.controllerID;
            stage='session module';var Core=Script.require(Script.resolvePath('seat-session.js'));
            session=Core.create({MyAvatar:MyAvatar,Script:Script,AnimationCache:AnimationCache,Settings:Settings,Entities:Entities,Quat:Quat,Vec3:Vec3,Uuid:Uuid,location:location},function(s){if(hud)hud.render(s);});
            session.tell('Reserving your sofa seat…');beginAt=Date.now();
            stage='reservation signals';
            Messages.subscribe(channel);Messages.messageReceived.connect(receive);
            Script.update.connect(update);location.hostChanged.connect(leaving);MyAvatar.onLoadComplete.connect(leaving);
            Controller.keyPressEvent.connect(key);Controller.actionEvent.connect(action);
            timer=Script.setInterval(tick,1000);tick();
        }catch(e){print('ROBOTDOLLY_SIT_ERROR stage='+stage+' '+String(e)+' '+String(e.stack||'')+' line='+String(e.lineNumber||''));close(false);}
    };
    this.unload=function(){close(false);};
    this.stand=function(){close(true);};
    this.pose=function(entityID,params){
        if(session&&!waiting&&!closed)print('ROBOTDOLLY_SIT_POSE '+String(params&&params[0])+' '+session.select(String(params&&params[0])));
    };
});
