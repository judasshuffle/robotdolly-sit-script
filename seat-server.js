// One persistent allocator per piece of furniture; two independently leased seats.
(function () {
    'use strict';
    var id, config, timer, leases = {}, leaseMS = 16000;
    function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
    function caller() { return String(Script.remoteCallerID || ''); }
    function avatar(who) { var a = AvatarList.getAvatar(who); return a && same(a.sessionUUID, who) ? a : null; }
    function seatWorld(i) {
        var p = Entities.getEntityProperties(config.sofaID, ['type', 'position', 'rotation']);
        return p.type ? Vec3.sum(p.position, Vec3.multiplyQbyV(p.rotation, config.seats[i].position)) : null;
    }
    function sweep() {
        var now = Date.now(); Object.keys(leases).forEach(function (who) {
            if (now - leases[who].beat > leaseMS || !avatar(who)) delete leases[who];
        });
    }
    function reply(who, token, body) {
        body.recipient = who; body.token = token;
        Messages.sendMessage('robotdolly.sit.' + id, JSON.stringify(body));
    }
    this.remotelyCallable = ['reserve', 'heartbeat', 'releaseSeat'];
    this.preload = function (entityID) {
        id = entityID; config = JSON.parse(Entities.getEntityProperties(id, ['userData']).userData).robotdollySit;
        timer = Script.setInterval(sweep, 2000); print('ROBOTDOLLY_SIT_SERVER_READY ' + id);
    };
    this.reserve = function (entityID, params) {
        if (!config) return;
        var who = caller(), a = avatar(who), token = String(params && params[0] || ''), i = Number(params && params[1]);
        if (!a || !token || token.length > 100 || i % 1 || !config.seats[i]) return;
        sweep(); var target = seatWorld(i);
        if (!target || Vec3.distance(a.position, target) > 4) { reply(who, token, {error: 'Move closer to the sofa.'}); return; }
        if (leases[who] && (leases[who].token !== token || leases[who].index !== i)) {
            reply(who, token, {error: 'You already have a sofa seat. Stand before switching.'}); return;
        }
        var occupied = Object.keys(leases).some(function (k) { return k !== who && leases[k].index === i; });
        if (occupied) { reply(who, token, {error: 'That seat is occupied. Try the other cushion.'}); return; }
        leases[who] = {index: i, token: token, beat: Date.now()};
        reply(who, token, {index: i, sofaID: config.sofaID, seat: config.seats[i]});
    };
    this.heartbeat = function (entityID, params) {
        if (!config) return;
        var who = caller(), token = String(params && params[0] || ''), a = avatar(who), lease = leases[who];
        sweep(); lease = leases[who];
        if (!lease || lease.token !== token) { if (a) reply(who, token, {error: 'Seat reservation expired. Please sit again.', evict: true}); return; }
        var target = seatWorld(lease.index);
        if (!a || !target || Vec3.distance(a.position, target) > 4) { delete leases[who]; reply(who, token, {error: 'You left the sofa.', evict: true}); return; }
        lease.beat = Date.now();
    };
    this.releaseSeat = function (entityID, params) {
        var who = caller(); if (leases[who] && leases[who].token === String(params && params[0] || '')) delete leases[who];
    };
    this.unload = function () { if (timer) Script.clearInterval(timer); };
});
