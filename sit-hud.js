// Run once from Darkride's Running Scripts window. All effects belong to this visitor.
(function () {
    'use strict';
    var Core = Script.require(Script.resolvePath('seat-session.js'));
    var tablet = Tablet.getTablet('com.highfidelity.interface.tablet.system');
    var page = 'data:text/html;charset=utf-8,' + encodeURIComponent(Script.require(Script.resolvePath('hud-page.js')));
    var panel = null, picking = false, ended = false, tabletOpen = false;
    var button = tablet.addButton({text: 'SIT', sortOrder: 18});
    var session = Core.create({MyAvatar: MyAvatar, Script: Script, AnimationCache: AnimationCache,
        Settings: Settings, Entities: Entities, Quat: Quat, Vec3: Vec3, Uuid: Uuid, location: location}, render);
    function render(state) {
        state.app = 'darkride-sit'; state.kind = 'state'; state.picking = picking;
        var text = JSON.stringify(state);
        if (panel) panel.emitScriptEvent(text);
        if (tabletOpen) tablet.emitScriptEvent(text);
        button.editProperties({isActive: state.seated});
    }
    function show() {
        if (HMD.active) {
            if (panel) panel.setVisible(false);
            tabletOpen = true; tablet.gotoWebScreen(page); HMD.openTablet();
        } else {
            if (!panel) {
                panel = new OverlayWebWindow({title: 'Darkride / Sit', source: page, width: 380, height: 680, visible: false});
                panel.webEventReceived.connect(receive);
            }
            panel.setVisible(true);
        }
        render(session.state());
    }
    function here() {
        picking = false;
        var hips = MyAvatar.getJointPosition('Hips'), height = MyAvatar.getHeight();
        if (!Core.vector(hips)) { session.tell('Avatar hips are not ready yet.'); return; }
        // Initial chair-height guess; the HUD saves fine adjustments per avatar and seat.
        var p = {x: hips.x, y: hips.y - Math.max(.2, Math.min(.65, height * .26)), z: hips.z};
        session.start({position: p, rotation: Quat.cancelOutRollAndPitch(MyAvatar.orientation), name: 'Sit here'});
    }
    function receive(raw) {
        var m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; }
        if (!m || m.app !== 'darkride-sit') return;
        if (m.action === 'ready') render(session.state());
        else if (m.action === 'pose') session.select(m.id);
        else if (m.action === 'here') here();
        else if (m.action === 'pick') {
            if (session.state().seated) { session.tell('Stand before picking another seat.'); return; }
            picking = !picking; session.tell(picking ? 'Click a seat surface within 3 metres. Pick a seat again cancels.' : 'Seat picking cancelled.');
            if (picking && HMD.active) HMD.closeTablet();
        } else if (m.action === 'adjust') session.adjust(m.axis, m.amount);
        else if (m.action === 'reset') session.reset();
        else if (m.action === 'stand') { picking = false; session.stop(true); render(session.state()); }
    }
    function picked(id, e) {
        if (!picking || !e || (e.button && e.button !== 'Primary') || !Core.vector(e.pos3D)) return;
        if (Vec3.distance(MyAvatar.position, e.pos3D) > 3) { session.tell('Move within 3 metres of the seat.'); return; }
        var p = Entities.getEntityProperties(id, ['type', 'name', 'position', 'rotation']);
        if (!p.type || !p.position || !p.rotation) return;
        var rotation = Quat.cancelOutRollAndPitch(MyAvatar.orientation);
        var hips = Vec3.sum(e.pos3D, Vec3.multiplyQbyV(p.rotation, {x: 0, y: .12, z: 0}));
        var anchor = {entityID: id, name: p.name || 'Picked seat',
            position: Vec3.multiplyQbyV(Quat.inverse(p.rotation), Vec3.subtract(hips, p.position)),
            rotation: Quat.multiply(Quat.inverse(p.rotation), rotation)};
        picking = false; session.start(anchor); show();
    }
    function key(e) {
        // Do not claim ordinary typing or trigger exit from thumbsticks and hand motion.
        if (e.isControl && e.isShifted && String(e.text).toLowerCase() === 's') { picking = false; session.stop(true); }
        if (String(e.text) === 'ESC' || String(e.text) === 'Escape') { picking = false; render(session.state()); }
    }
    function leaving() { picking = false; session.stop(false); }
    function modeChanged() { if (panel || tabletOpen) show(); }
    function cleanup() {
        if (ended) return; ended = true; leaving();
        Script.update.disconnect(session.update); Controller.keyPressEvent.disconnect(key);
        Entities.mousePressOnEntity.disconnect(picked); button.clicked.disconnect(show);
        tablet.webEventReceived.disconnect(receive); HMD.displayModeChanged.disconnect(modeChanged);
        location.hostChanged.disconnect(leaving); MyAvatar.onLoadComplete.disconnect(leaving);
        Script.scriptEnding.disconnect(cleanup);
        tablet.removeButton(button);
        if (panel) { panel.webEventReceived.disconnect(receive); panel.close(); panel = null; }
        if (tabletOpen) tablet.gotoHomeScreen();
    }
    button.clicked.connect(show); tablet.webEventReceived.connect(receive);
    Entities.mousePressOnEntity.connect(picked); Controller.keyPressEvent.connect(key);
    HMD.displayModeChanged.connect(modeChanged); location.hostChanged.connect(leaving); MyAvatar.onLoadComplete.connect(leaving);
    Script.update.connect(session.update); Script.scriptEnding.connect(cleanup);
    show();
}());
