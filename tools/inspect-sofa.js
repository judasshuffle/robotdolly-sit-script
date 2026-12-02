// Read-only discovery for the sofa supplied by Judas. No scene edits.
(function(){
    var model='https://raw.githubusercontent.com/judasshuffle/robotdolly-world-assets/main/assets/texture-repair/texture-repair-20261020/abdc07dfa0090a2f5462/model.fbx';
    var matches=Entities.findEntities(MyAvatar.position,12).map(function(id){return Entities.getEntityProperties(id,['id','type','name','modelURL','position','rotation','dimensions','registrationPoint','parentID','script','serverScripts','userData','locked']);}).filter(function(p){return p.modelURL===model;});
    print('ROBOTDOLLY_SOFA_DISCOVERY '+JSON.stringify({sofas:matches,avatar:{position:MyAvatar.position,orientation:MyAvatar.orientation},roles:MyAvatar.getAnimationRoles().filter(function(r){return /^seated/.test(r);}),canRez:Entities.canRez(),canEdit:Entities.canAdjustLocks()}));
    Script.stop();
}());
