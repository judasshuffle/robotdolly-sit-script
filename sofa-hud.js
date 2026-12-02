'use strict';
module.exports.open = function (session, onStand) {
    var tablet = Tablet.getTablet('com.highfidelity.interface.tablet.system');
    var page = 'data:text/html;charset=utf-8,' + encodeURIComponent(Script.require(Script.resolvePath('hud-page.js')));
    var panel = null, vrOpen = false, closed = false;
    var button = tablet.addButton({text: 'SIT', sortOrder: 18});
    function render(state) {
        if (closed) return;
        state.app = 'darkride-sit'; state.kind = 'state'; state.shared = true;
        var text = JSON.stringify(state);
        if (panel) panel.emitScriptEvent(text); if (vrOpen) tablet.emitScriptEvent(text);
        button.editProperties({isActive: state.seated});
    }
    function show() {
        if (HMD.active) {
            if (panel) panel.setVisible(false);
            vrOpen = true; tablet.gotoWebScreen(page); HMD.openTablet();
        } else {
            if (!panel) { panel = new OverlayWebWindow({title:'Robot Dolly / Sit',source:page,width:380,height:680,visible:false}); panel.webEventReceived.connect(receive); }
            panel.setVisible(true);
        }
        render(session.state());
    }
    function receive(raw) {
        var m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch(e) { return; }
        if (!m || m.app !== 'darkride-sit') return;
        if (m.action === 'ready') render(session.state());
        else if (m.action === 'pose') session.select(m.id);
        else if (m.action === 'adjust') session.adjust(m.axis,m.amount);
        else if (m.action === 'reset') session.reset();
        else if (m.action === 'stand') onStand();
    }
    function key(e) { if(e.isControl && e.isShifted && String(e.text).toLowerCase()==='s') onStand(); }
    function close() {
        if(closed)return;closed=true;
        button.clicked.disconnect(show);tablet.removeButton(button);tablet.webEventReceived.disconnect(receive);
        HMD.displayModeChanged.disconnect(show);Controller.keyPressEvent.disconnect(key);
        if(panel){panel.webEventReceived.disconnect(receive);panel.close();panel=null;}
        if(vrOpen)tablet.gotoHomeScreen();
    }
    button.clicked.connect(show);tablet.webEventReceived.connect(receive);
    HMD.displayModeChanged.connect(show);Controller.keyPressEvent.connect(key);show();
    return {render:render,close:close};
};
