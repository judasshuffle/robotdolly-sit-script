'use strict';
var MAX_SEATS=12;
function same(a,b){return String(a).toLowerCase()===String(b).toLowerCase();}
function data(p){try{return JSON.parse(p.userData||'{}').robotdollySit||null;}catch(e){return null;}}
function number(v,min,max,label){v=Number(v);if(!isFinite(v)||v<min||v>max)throw Error(label+' is outside its allowed range.');return v;}
function validate(v){
    var count=number(v.count,1,MAX_SEATS,'Sitters');if(count%1)throw Error('Sitters must be a whole number.');
    return {count:count,spacing:number(v.spacing,.1,2.5,'Spacing'),x:number(v.x,-10,10,'Side offset'),
        height:number(v.height,-5,5,'Height'),depth:number(v.depth,-10,10,'Depth'),yaw:number(v.yaw,-360,360,'Facing')};
}
function defaults(p,c){
    if(c&&c.layout)return validate(c.layout);
    var d=p.dimensions,r=p.registrationPoint||{x:.5,y:.5,z:.5};
    var v={count:1,spacing:.6,x:(.5-r.x)*d.x,height:(.5-r.y)*d.y-d.y*.08,depth:(.5-r.z)*d.z+d.z*.14,yaw:180};
    if(c&&c.seats&&c.seats.length){
        v.count=c.seats.length;v.x=c.seats.reduce(function(a,s){return a+s.position.x;},0)/v.count;
        v.height=c.seats[0].position.y;v.depth=c.seats[0].position.z;
        if(v.count>1)v.spacing=Math.abs(c.seats[1].position.x-c.seats[0].position.x);
    }
    return validate(v);
}
function seats(layout,name,Q){
    var v=validate(layout),result=[];
    for(var i=0;i<v.count;i++)result.push({name:(name||'Chair')+' / seat '+(i+1),
        position:{x:v.x+(i-(v.count-1)/2)*v.spacing,y:v.height,z:v.depth},rotation:Q.fromPitchYawRollDegrees(0,v.yaw,0)});
    return result;
}
function point(id,p,controller){
    var c=data(p),s=data(controller);
    if(!c||!s)return null;
    if(c.version===2&&c.kind==='point'&&s.version===2&&s.kind==='controller'&&same(p.parentID,controller.id)&&
        c.index%1===0&&c.index>=0&&s.seats&&c.index<s.seats.length&&s.seats.length<=MAX_SEATS)
        return {controllerID:String(controller.id),sofaID:String(controller.id),index:c.index};
    if(/^Robot Dolly sofa SIT [12]$/.test(p.name)&&controller.name==='Robot Dolly sofa seat controller'&&
        same(c.controllerID,controller.id)&&same(c.sofaID,p.parentID)&&same(controller.parentID,c.sofaID)&&same(s.sofaID,c.sofaID)&&[0,1].indexOf(c.index)>=0)
        return {controllerID:String(controller.id),sofaID:String(c.sofaID),index:c.index};
    return null;
}
module.exports={MAX_SEATS:MAX_SEATS,same:same,data:data,validate:validate,defaults:defaults,seats:seats,point:point};
