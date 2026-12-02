// One allocator per controller. Empty furniture has no polling timer.
(function () {
    'use strict';
    var id, config, timer, leases = {}, leaseMS = 16000, editing=null;
    function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
    function caller() { return String(Script.remoteCallerID || ''); }
    function avatar(who) { var a = AvatarList.getAvatar(who); return a && same(a.sessionUUID, who) ? a : null; }
    function refresh(){
        try{
            var c=JSON.parse(Entities.getEntityProperties(id,['userData']).userData).robotdollySit;
            if(!c||!c.seats||!c.seats.length||c.seats.length>12)return false;
            config=c;if(c.version===2)config.sofaID=String(id);return true;
        }catch(e){return false;}
    }
    function awake(){if(!timer)timer=Script.setInterval(sweep,2000);}
    function sleep(){if(timer&&!Object.keys(leases).length&&!editing){Script.clearInterval(timer);timer=null;}}
    function seatWorld(i) {
        var p = Entities.getEntityProperties(config.sofaID, ['type', 'position', 'rotation']);
        return p.type ? Vec3.sum(p.position, Vec3.multiplyQbyV(p.rotation, config.seats[i].position)) : null;
    }
    function sweep() {
        var now = Date.now(); Object.keys(leases).forEach(function (who) {
            if (now - leases[who].beat > leaseMS || !avatar(who)) delete leases[who];
        });
        if(editing&&(now>editing.until||!avatar(editing.who)))editing=null;
        sleep();
    }
    function reply(who, token, body) {
        body.recipient = who; body.token = token;
        Messages.sendMessage('robotdolly.sit.' + id, JSON.stringify(body));
    }
    this.remotelyCallable = ['reserve', 'heartbeat', 'releaseSeat','prepareEdit','finishEdit','releaseEdit'];
    this.preload = function (entityID) {
        id = entityID;refresh();print('ROBOTDOLLY_SIT_SERVER_READY ' + id);
    };
    this.reserve = function (entityID, params) {
        if (!refresh()) return;
        var who = caller(), a = avatar(who), token = String(params && params[0] || ''), i = Number(params && params[1]);
        if (!a || !token || token.length > 100 || i % 1 || !config.seats[i]) return;
        sweep(); var target = seatWorld(i);
        if(editing){reply(who,token,{error:'Seat setup is being changed. Try again in a moment.'});return;}
        if (!target || Vec3.distance(a.position, target) > 4) { reply(who, token, {error: 'Move closer to the seat.'}); return; }
        if (leases[who] && (leases[who].token !== token || leases[who].index !== i)) {
            reply(who, token, {error: 'You already have a seat. Stand before switching.'}); return;
        }
        var occupied = Object.keys(leases).some(function (k) { return k !== who && leases[k].index === i; });
        if (occupied) { reply(who, token, {error: 'That seat is occupied. Try another place.'}); return; }
        leases[who] = {index: i, token: token, beat: Date.now()};
        awake();
        reply(who, token, {index: i, sofaID: config.sofaID, seat: config.seats[i]});
    };
    this.heartbeat = function (entityID, params) {
        if (!refresh()) return;
        var who = caller(), token = String(params && params[0] || ''), a = avatar(who), lease = leases[who];
        sweep(); lease = leases[who];
        if (!lease || lease.token !== token) { if (a) reply(who, token, {error: 'Seat reservation expired. Please sit again.', evict: true}); return; }
        var target = seatWorld(lease.index);
        if (!a || !target || Vec3.distance(a.position, target) > 4) { delete leases[who];sleep();reply(who, token, {error: 'You left the seat.', evict: true}); return; }
        lease.beat = Date.now();
    };
    this.releaseSeat = function (entityID, params) {
        var who = caller(); if (leases[who] && leases[who].token === String(params && params[0] || '')) delete leases[who];sleep();
    };
    this.prepareEdit=function(entityID,params){
        if(!refresh())return;
        var who=caller(),a=avatar(who),token=String(params&&params[0]||''),target=seatWorld(0);
        if(!a||!token||token.length>100||!target||Vec3.distance(a.position,target)>12)return;
        sweep();
        if(Object.keys(leases).length){reply(who,token,{kind:'edit',error:'Wait until everyone has stood up before changing the seats.'});return;}
        if(editing&&(!same(editing.who,who)||editing.token!==token)){reply(who,token,{kind:'edit',error:'Another visitor is editing this furniture.'});return;}
        editing={who:who,token:token,until:Date.now()+10000};awake();reply(who,token,{kind:'edit',ok:true});
    };
    this.finishEdit=function(entityID,params){
        var who=caller(),token=String(params&&params[0]||'');
        if(!editing||!same(editing.who,who)||editing.token!==token)return;
        var ready=refresh()&&config.revision===String(params&&params[1]||'');
        if(ready){editing=null;sleep();}
        reply(who,token,{kind:'editDone',ready:ready});
    };
    this.releaseEdit=function(entityID,params){
        if(editing&&same(editing.who,caller())&&editing.token===String(params&&params[0]||'')){editing=null;sleep();}
    };
    this.unload = function () { if (timer) Script.clearInterval(timer); };
});
