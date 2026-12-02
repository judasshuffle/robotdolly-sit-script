// Furniture configuration stays on its controller cube; no absolute target IDs
// are stored in version 2. A copied controller and its children are reusable.
'use strict';
module.exports.create=function(E,L){
    var P=['id','type','name','parentID','userData','dimensions','registrationPoint','position','locked','serverScripts'];
    function read(id){return E.Entities.getEntityProperties(id,P);}
    function controller(p){var c=L.data(p);return c&&(c.kind==='controller'&&c.version===2||p.name==='Robot Dolly sofa seat controller');}
    function resolve(id){
        var p=read(id),c=L.data(p);
        if(c&&c.kind==='point')p=read(p.parentID);
        if(controller(p))p=read(p.parentID);
        if(!p.type||['Model','Box','Sphere','Shape'].indexOf(p.type)<0)throw Error('Choose the furniture model itself.');
        if(E.Vec3.distance(E.MyAvatar.position,p.position)>12)throw Error('Move within 12 metres of the furniture.');
        return p;
    }
    function describe(id){
        var p=resolve(id),found=E.Entities.getChildrenIDs(p.id).map(read).filter(controller);
        if(found.length>1)throw Error('This furniture has more than one seat controller. Choose a different item.');
        var cube=found[0]||null,c=cube?L.data(cube):null;
        return {furniture:p,controller:cube,layout:L.defaults(p,c),revision:c&&c.revision||''};
    }
    function allowed(s){
        if(!E.Entities.canRez())throw Error('Furniture setup needs building permission in this domain.');
        if(s.controller&&s.controller.locked)throw Error('Unlock the seat controller in Build before editing its settings.');
    }
    function valid(id){return id&&!/^\{?0{8}-0{4}-0{4}-0{4}-0{12}\}?$/.test(String(id));}
    function edit(id,p){if(!valid(E.Entities.editEntity(id,p)))throw Error('The seat changes were not accepted.');}
    function apply(id,values){
        var s=describe(id);allowed(s);
        var layout=L.validate(values),revision=String(E.Uuid.generate()),name=s.furniture.name||'Furniture';
        var c={version:2,kind:'controller',revision:revision,layout:layout,seats:L.seats(layout,name,E.Quat)};
        var root=s.controller&&s.controller.id,newRoot=false,created=[];
        var user=s.controller?JSON.parse(s.controller.userData||'{}'):{};user.robotdollySit=c;
        try{
            if(!root){
                root=E.Entities.addEntity({type:'Box',name:'Robot Dolly seat controller',parentID:s.furniture.id,
                    localPosition:{x:0,y:0,z:0},localRotation:{x:0,y:0,z:0,w:1},dimensions:{x:.2,y:.2,z:.2},
                    visible:true,color:{red:65,green:183,blue:183},alpha:.45,collisionless:true,dynamic:false,ignorePickIntersection:false,grab:{grabbable:false},
                    userData:JSON.stringify(user),serverScripts:E.serverURL});
                if(!valid(root))throw Error('The domain did not allow a seat controller to be created.');newRoot=true;
            }
            // Include legacy labels still parented directly to the furniture.
            var children=E.Entities.getChildrenIDs(root).concat(E.Entities.getChildrenIDs(s.furniture.id));
            var markers=children.map(read).filter(function(p){
                var x=L.data(p);return x&&(x.version===2&&x.kind==='point'&&L.same(p.parentID,root)||L.same(x.controllerID,root)||
                    x.version===1&&/^Robot Dolly sofa SIT [12]$/.test(p.name)&&L.same(p.parentID,s.furniture.id)&&L.same(x.sofaID,s.furniture.id));
            });
            var used=[];
            c.seats.forEach(function(seat,i){
                var marker=markers.filter(function(p){return L.data(p).index===i;})[0];
                var p={type:'Text',name:'Robot Dolly SIT '+(i+1),parentID:root,
                    localPosition:{x:seat.position.x,y:seat.position.y+.015,z:seat.position.z},
                    localRotation:E.Quat.multiply(E.Quat.fromPitchYawRollDegrees(0,layout.yaw-180,0),E.Quat.fromPitchYawRollDegrees(-90,0,0)),
                    dimensions:{x:Math.min(.26,layout.spacing*.65),y:.10,z:.005},text:layout.count===1?'SIT':'SIT '+(i+1),lineHeight:.055,
                    textColor:{red:235,green:211,blue:166},backgroundColor:{red:24,green:32,blue:42},backgroundAlpha:.18,
                    billboardMode:'none',unlit:true,visible:true,ignorePickIntersection:false,collisionless:true,dynamic:false,
                    grab:{grabbable:false},script:'',userData:JSON.stringify({robotdollySit:{version:2,kind:'point',index:i}})};
                var pointID;
                if(marker){pointID=marker.id;edit(pointID,p);}else{
                    pointID=E.Entities.addEntity(p);if(!valid(pointID))throw Error('The domain did not allow a SIT label to be created.');created.push(pointID);
                }
                used.push(String(pointID).toLowerCase());
            });
            edit(root,{name:'Robot Dolly seat controller',userData:JSON.stringify(user)});
            markers.forEach(function(p){if(used.indexOf(String(p.id).toLowerCase())<0)E.Entities.deleteEntity(p.id);});
            E.print('ROBOTDOLLY_SEAT_CONFIG_SAVED '+JSON.stringify({controllerID:String(root),furnitureID:String(s.furniture.id),count:layout.count,revision:revision}));
            return {controllerID:String(root),revision:revision,count:layout.count};
        }catch(e){created.forEach(function(x){E.Entities.deleteEntity(x);});if(newRoot&&root)E.Entities.deleteEntity(root);throw e;}
    }
    return {read:read,resolve:resolve,describe:describe,allowed:allowed,apply:apply};
};
