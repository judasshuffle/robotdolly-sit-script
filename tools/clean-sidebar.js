// Retire inactive SIT buttons left by an interrupted earlier diagnostic.
// The active sitting HUD and the SEATS furniture setup button stay available.
(function(){
    'use strict';
    // QModelIndex values cannot round-trip through the viewer's Wasm bridge.
    // Keep model traversal in QML, on the native UI thread.
    var panel=new OverlayWindow({title:'Seat sidebar cleanup',source:Script.resolvePath('sidebar-cleanup.qml'),width:1,height:1,visible:false});
    var done=false;
    panel.fromQml.connect(function(result){
        if(done)return;done=true;
        print((result.error?'ROBOTDOLLY_SIDEBAR_CLEANUP_ERROR ':'ROBOTDOLLY_SIDEBAR_CLEANED ')+(result.error||result.removed));
        Script.setTimeout(function(){panel.close();Script.stop();},500);
    });
    Script.setTimeout(function(){panel.sendToQml({action:'clean'});},1500);
    Script.setTimeout(function(){if(!done){print('ROBOTDOLLY_SIDEBAR_CLEANUP_ERROR UI did not respond');panel.close();Script.stop();}},6000);
}());
