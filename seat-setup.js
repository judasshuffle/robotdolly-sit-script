'use strict';
module.exports.create=function(E,L,Builder,canEdit){
    var B=Builder.create(E,L),tablet=E.Tablet.getTablet('com.highfidelity.interface.tablet.system');
    var button=null,selected=null,picking=false,shown=false,closed=false,pending=null;
    var notice='Choose furniture, set its number of sitters, then save.',busy=false;
    var page='data:text/html;charset=utf-8,'+encodeURIComponent(E.Script.require(E.Script.resolvePath('setup-page.js')));
    function state(){return {app:'robotdolly-seat-setup',kind:'state',name:selected?selected.furniture.name||'Furniture':'No furniture selected',
        layout:selected?selected.layout:null,installed:!!(selected&&selected.controller),picking:picking,busy:busy,notice:notice,maxSeats:L.MAX_SEATS};}
    function render(){if(shown)tablet.emitScriptEvent(JSON.stringify(state()));}
    function show(){if(closed)return;shown=true;tablet.gotoWebScreen(page);if(E.HMD.active)E.HMD.openTablet();render();}
    function select(id){selected=B.describe(id);notice=selected.controller?'Saved settings loaded from the furniture.':'Ready to add a 20 cm controller cube to this furniture.';picking=false;show();}
    function clearPending(){
        if(!pending)return;
        E.Script.clearTimeout(pending.timeout);if(pending.poll)E.Script.clearInterval(pending.poll);
        if(pending.channel){E.Entities.callEntityServerMethod(pending.id,'releaseEdit',[pending.token]);E.Messages.unsubscribe(pending.channel);}
        pending=null;
    }
    function end(error){
        var result=pending&&pending.result;clearPending();busy=false;
        if(!error&&result){selected=B.describe(selected.furniture.id);notice='Saved with this furniture: '+result.count+' sitter'+(result.count===1?'':'s')+'.';}
        else notice=String(error||'Seat setup could not be saved.');
        E.print('ROBOTDOLLY_SEAT_SETUP '+notice);render();
    }
    function save(values){
        if(busy)return;
        if(!canEdit()){notice='Stand up before changing furniture setup.';render();return;}
        try{
            if(!selected)throw Error('Choose furniture first.');
            var latest=B.describe(selected.furniture.id);
            if(selected.revision&&latest.revision!==selected.revision)throw Error('These settings changed. Use Reload saved before editing them.');
            selected=latest;B.allowed(selected);values=L.validate(values);
            busy=true;notice='Saving seat settings…';render();
            pending={id:selected.controller?String(selected.controller.id):'',token:String(E.Uuid.generate()),values:values,timeout:null};
            pending.timeout=E.Script.setTimeout(function(){end('The seat server did not confirm the save. Reopen the saved settings before trying again.');},8000);
            if(selected.controller){
                pending.channel='robotdolly.sit.'+pending.id;pending.stage='prepare';E.Messages.subscribe(pending.channel);
                E.Entities.callEntityServerMethod(pending.id,'prepareEdit',[pending.token]);
            }else{
                pending.result=B.apply(selected.furniture.id,values);
                E.Script.setTimeout(function(){if(!pending)return;E.Entities.getServerScriptStatus(pending.result.controllerID,function(ok,running,status,error){
                    if(!pending)return;end(ok&&running?'':'Settings saved, but the seat server is not running: '+String(error||status));
                });},1500);
            }
        }catch(e){end(String(e.message||e));}
    }
    function message(ch,text){
        if(!pending||ch!==pending.channel)return;
        var m;try{m=JSON.parse(text);}catch(e){return;}
        if(m.token!==pending.token||!L.same(m.recipient,E.MyAvatar.sessionUUID))return;
        if(m.error){end(m.error);return;}
        if(m.kind==='edit'&&m.ok&&pending.stage==='prepare'){
            try{
                pending.result=B.apply(selected.furniture.id,pending.values);pending.stage='finish';
                pending.poll=E.Script.setInterval(function(){if(pending)E.Entities.callEntityServerMethod(pending.id,'finishEdit',[pending.token,pending.result.revision]);},500);
            }catch(e){end(String(e.message||e));}
        }else if(m.kind==='editDone'&&m.ready&&pending.stage==='finish')end();
    }
    function receive(raw){
        if(!shown)return;
        var m;try{m=typeof raw==='string'?JSON.parse(raw):raw;}catch(e){return;}
        if(!m||m.app!=='robotdolly-seat-setup')return;
        if(m.action==='ready')render();
        else if(m.action==='pick'&&!busy){
            if(!canEdit()){notice='Stand up before choosing furniture.';render();return;}
            picking=true;notice='Click the furniture model to configure its seats.';render();tablet.gotoHomeScreen();shown=false;
        }else if(m.action==='save')save(m.layout);
        else if(m.action==='reload'&&selected&&!busy){try{select(selected.furniture.id);}catch(e){notice=String(e.message||e);render();}}
    }
    function open(){
        if(!selected){
            var near=E.Entities.findEntities(E.MyAvatar.position,12).map(B.read).filter(function(p){var c=L.data(p);return c&&c.kind==='controller';});
            near.sort(function(a,b){return E.Vec3.distance(E.MyAvatar.position,a.position)-E.Vec3.distance(E.MyAvatar.position,b.position);});
            if(near.length){try{selected=B.describe(near[0].id);}catch(e){notice=String(e.message||e);}}
        }
        show();
    }
    function close(){
        if(closed)return;closed=true;clearPending();
        if(button){button.clicked.disconnect(open);tablet.removeButton(button);}
        tablet.webEventReceived.disconnect(receive);E.Messages.messageReceived.disconnect(message);
        tablet.screenChanged.disconnect(screen);
        E.HMD.displayModeChanged.disconnect(reopen);
        if(shown)tablet.gotoHomeScreen();
    }
    function reopen(){if(shown)show();}
    function screen(type,url){shown=String(url)===page;}
    button=tablet.addButton({text:'SEATS',sortOrder:19});button.clicked.connect(open);
    tablet.webEventReceived.connect(receive);tablet.screenChanged.connect(screen);E.Messages.messageReceived.connect(message);E.HMD.displayModeChanged.connect(reopen);
    return {close:close,isPicking:function(){return picking;},pick:function(id){try{select(id);}catch(e){picking=false;notice=String(e.message||e);show();}}};
};
