// Click a cushion's small SIT label to request that particular seat.
(function () {
    'use strict';
    var config, last = 0;
    this.preload = function (id) { config = JSON.parse(Entities.getEntityProperties(id, ['userData']).userData).robotdollySit; };
    this.clickDownOnEntity = function (id, event) {
        if (!config || event && event.isLeftButton === false || Date.now() - last < 1500) return;
        last = Date.now();
        var exists = Entities.getChildrenIDs(MyAvatar.sessionUUID).some(function (child) {
            return Entities.getEntityProperties(child, ['name']).name === 'Robot Dolly local sit session';
        });
        if (exists) { print('ROBOTDOLLY_SIT already seated; use Stand up before switching.'); return; }
        Entities.addEntity({type: 'Box', name: 'Robot Dolly local sit session',
            parentID: MyAvatar.sessionUUID, parentJointIndex: 65535, localPosition: {x:0,y:0,z:0},
            dimensions: {x:.01,y:.01,z:.01}, visible: false, collisionless: true, dynamic: false,
            userData: JSON.stringify({robotdollySit: config}), script: Script.resolvePath('seat-rider.js')}, 'local');
    };
});
