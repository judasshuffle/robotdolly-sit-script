'use strict';
module.exports.open = function (session, onStand, E) {
    // Native interfaces are supplied by the entity script, rather than looked up
    // in a CommonJS module's isolated global object. Use the supported tablet app
    // surface for both desktop and VR; entity scripts need no window constructor.
    var tablet = E.tablet, page = 'data:text/html;charset=utf-8,' + encodeURIComponent(E.html);
    var shown = false, closed = false, button = null;
    function render(state) {
        if (closed) return;
        state.app = 'darkride-sit'; state.kind = 'state'; state.shared = true;
        var text = JSON.stringify(state);
        if (shown) tablet.emitScriptEvent(text);
        if (button) button.editProperties({isActive: state.seated});
    }
    function show() {
        shown = true; tablet.gotoWebScreen(page);
        if (E.HMD.active) E.HMD.openTablet();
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
        if(button){button.clicked.disconnect(show);tablet.removeButton(button);}
        tablet.webEventReceived.disconnect(receive);
        E.HMD.displayModeChanged.disconnect(show);E.Controller.keyPressEvent.disconnect(key);
        if(shown)tablet.gotoHomeScreen();
    }
    try {
        button=tablet.addButton({text:'SIT',sortOrder:18});
        button.clicked.connect(show);tablet.webEventReceived.connect(receive);
        E.HMD.displayModeChanged.connect(show);E.Controller.keyPressEvent.connect(key);show();
    } catch(e) { close(); throw e; }
    return {render:render,close:close};
};
