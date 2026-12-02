// Retire inactive SIT buttons left by an interrupted earlier diagnostic.
// The active sitting HUD and the SEATS furniture setup button stay available.
(function(){
    'use strict';
    var tablet=Tablet.getTablet('com.highfidelity.interface.tablet.system'),model=tablet.buttons,removed=0;
    try{
        for(var i=model.rowCount()-1;i>=0;i--){
            var button=model.data(model.index(i,0),256),p=button.getProperties();
            if(p.text==='SIT'&&Number(p.sortOrder)===18&&!p.isActive){tablet.removeButton(button);removed++;}
        }
        print('ROBOTDOLLY_SIDEBAR_CLEANED '+removed);
    }catch(e){print('ROBOTDOLLY_SIDEBAR_CLEANUP_ERROR '+String(e));}
    // Native button removal is queued onto the UI thread. Let it finish first.
    Script.setTimeout(function(){Script.stop();},500);
}());
