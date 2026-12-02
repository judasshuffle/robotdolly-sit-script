// Read-only diagnostics for nearby Robot Dolly seating entities.
(function(){
    'use strict';
    var fields=['id','type','name','parentID','localPosition','localRotation','dimensions','visible','billboardMode','script','serverScripts','userData'];
    var items=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,fields);})
        .filter(function(p){return /^Robot Dolly .*([Ss][Ii][Tt]|seat)/.test(p.name||'');});
    items.forEach(function(p){print('ROBOTDOLLY_SEAT_INSPECT '+JSON.stringify(p));});
    print('ROBOTDOLLY_SEAT_INSPECT_DONE '+items.length);Script.stop();
}());
