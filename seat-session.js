// Darkride native sitting session. Role clips run beneath the normal tracking/IK graph.
'use strict';
var POSES = [
    {id: 'sit1', label: 'Sit 1', file: 'sitting_idle.fbx', end: 800},
    {id: 'sit2', label: 'Sit 2', file: 'sitting_idle02.fbx', end: 800},
    {id: 'sit3', label: 'Sit 3', file: 'sitting_idle03.fbx', end: 800},
    {id: 'passenger', label: 'Passenger', file: 'sitting_idle04.fbx', end: 800}
];
function finite(v) { return typeof v === 'number' && isFinite(v); }
function vector(v) { return v && finite(v.x) && finite(v.y) && finite(v.z); }
function rotation(v) { return vector(v) && finite(v.w); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function create(E, changed) {
    var A = E.MyAvatar, session = null, roles = [], pose = 'sit1';
    var offset = {x: 0, y: 0, z: 0}, yaw = 0, notice = 'Choose a pose, then Sit here or Pick a seat.';
    var resources = {}, domain = '', owner = '', settingsKey = '';
    function url(p) { return E.Script.resourcesPath() + 'avatar/animations/' + p.file; }
    POSES.forEach(function (p) { resources[p.id] = E.AnimationCache.prefetch(url(p)); });
    function state() {
        return {seated: !!session, pose: pose, offset: offset, yaw: yaw, notice: notice,
            seatName: session ? session.name : '', poses: POSES.map(function (p) { return {id: p.id, label: p.label}; })};
    }
    function tell(message) { if (message) notice = message; changed(state()); }
    function key(anchor) { return 'darkride/sit-hud/v1/' + String(A.skeletonModelURL || 'avatar') + '/' + (anchor.entityID || 'here'); }
    function load(anchor) {
        settingsKey = key(anchor);
        var s = E.Settings.getValue(settingsKey, {});
        if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { s = {}; } }
        s = s || {};
        offset = {x: 0, y: 0, z: 0}; yaw = 0;
        if (vector(s.offset)) ['x', 'y', 'z'].forEach(function (a) { offset[a] = clamp(s.offset[a], -.35, .35); });
        if (finite(s.yaw)) yaw = clamp(s.yaw, -180, 180);
    }
    function save() { if (session) E.Settings.setValue(settingsKey, JSON.stringify({offset: offset, yaw: yaw})); }
    function frame(anchor) {
        var position = anchor.position, orientation = anchor.rotation;
        if (anchor.entityID) {
            var p = E.Entities.getEntityProperties(anchor.entityID, ['type', 'position', 'rotation']);
            if (!p.type || !vector(p.position) || !rotation(p.rotation)) return null;
            position = E.Vec3.sum(p.position, E.Vec3.multiplyQbyV(p.rotation, anchor.position));
            orientation = E.Quat.multiply(p.rotation, anchor.rotation);
        }
        return {position: E.Vec3.sum(position, E.Vec3.multiplyQbyV(orientation, offset)),
            rotation: E.Quat.multiply(orientation, E.Quat.fromPitchYawRollDegrees(0, yaw, 0))};
    }
    function restore() {
        roles.forEach(function (r) { A.restoreRoleAnimation(r); }); roles = [];
    }
    function available(id) {
        var p = POSES.filter(function (v) { return v.id === id; })[0];
        if (!p) return null;
        // Keep prefetch handles alive, then verify actual frames before overriding any roles.
        var frames = E.AnimationCache.getAnimation(url(p)).getFrames();
        return frames && frames.length > 1 ? {pose: p, end: Math.min(p.end, frames.length - 1)} : null;
    }
    function apply(clip) {
        // Rig::overrideRoleAnimation remembers the immediately previous clip. Restore first,
        // otherwise cycling poses would leave the preceding sit installed after standing.
        restore();
        roles = A.getAnimationRoles().filter(function (r) { return /^seated(Idle|Talk|Turn|Fidget)/.test(r); });
        if (!roles.length) throw new Error('This avatar has no native seated animation roles.');
        roles.forEach(function (r) { A.overrideRoleAnimation(r, url(clip.pose), 30, true, 0, clip.end); });
    }
    function select(id) {
        try {
            var clip = available(id);
            if (!clip) { tell('That pose is still loading or is unavailable in this viewer.'); return false; }
            if (session) apply(clip);
            pose = id; tell(); return true;
        } catch (e) { tell(String(e.message || e)); return false; }
    }
    function start(anchor) {
        if (session) { tell('Stand before choosing another seat.'); return false; }
        if (A.isSeated() || (A.parentID && String(A.parentID) !== E.Uuid.NULL && !/^\{?0{8}-0{4}-0{4}-0{4}-0{12}\}?$/.test(String(A.parentID)))) {
            tell('Leave your current seat or train ride before using this personal seat.'); return false;
        }
        if (!anchor || !vector(anchor.position) || !rotation(anchor.rotation)) return false;
        var clip;
        try { clip = available(pose); } catch (e) { tell('Pose is loading. Try again in a moment.'); return false; }
        if (!clip) { tell('Pose is loading. Try again in a moment.'); return false; }
        load(anchor);
        var f = frame(anchor);
        if (!f) { tell('That seat no longer exists.'); return false; }
        session = {anchor: anchor, name: anchor.name || 'Personal seat',
            position: A.position, orientation: A.orientation,
            lean: A.hmdLeanRecenterEnabled};
        domain = String(E.location.domainID); owner = String(A.sessionUUID);
        try {
            A.beginSit(f.position, f.rotation); apply(clip);
            tell('Seated. Head and hand tracking stay enabled.'); return true;
        } catch (e) { stop(true); tell(String(e.message || e)); return false; }
    }
    function stop(returnToStart) {
        if (!session) return;
        var old = session; session = null;
        restore();
        // Never send an avatar back across a domain change or undo somebody else's parenting.
        var home = returnToStart && String(E.location.domainID) === domain && String(A.sessionUUID) === owner;
        A.endSit(home ? old.position : A.position, home ? old.orientation : A.orientation);
        // beginSit disables environment collisions. Standing must return to solid
        // movement, including when an earlier interrupted seat left noclip on.
        A.collisionsEnabled = true; A.hmdLeanRecenterEnabled = old.lean;
        tell('Standing. Your saved seat adjustment is ready for next time.');
    }
    function update() {
        if (!session) return;
        if (String(E.location.domainID) !== domain || String(A.sessionUUID) !== owner || !A.isSeated()) { stop(false); return; }
        var f = frame(session.anchor);
        if (!f) { stop(true); tell('Seat removed. Returned to your starting position.'); return; }
        // beginSit pins the hips once. pinJoint also calls resetLookAtRotation,
        // so repeating it here snaps the visitor's orbit camera back every frame.
        // Pinned hips follow the avatar transform; these setters leave look-at alone.
        A.position = f.position;
        A.orientation = f.rotation;
    }
    function adjust(axis, amount) {
        if (!session || !finite(amount) || ['x', 'y', 'z', 'yaw'].indexOf(axis) < 0) return;
        if (axis === 'yaw') yaw = clamp(yaw + clamp(amount, -5, 5), -180, 180);
        else offset[axis] = clamp(offset[axis] + clamp(amount, -.02, .02), -.35, .35);
        update(); save(); tell();
    }
    function reset() { if (!session) return; offset = {x: 0, y: 0, z: 0}; yaw = 0; update(); save(); tell(); }
    function ready() { try { return !!available(pose); } catch (e) { return false; } }
    return {state: state, tell: tell, select: select, start: start, stop: stop, update: update, adjust: adjust, reset: reset, ready: ready};
}
module.exports = {create: create, poses: POSES, vector: vector};
