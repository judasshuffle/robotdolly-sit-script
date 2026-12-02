import QtQuick 2.5

Item {
    signal sendToScript(var result)
    function fromScript(message) {
        if (!message || message.action !== "clean") return;
        var removed = 0;
        try {
            var tablet = Tablet.getTablet("com.highfidelity.interface.tablet.system");
            var model = tablet.buttons;
            for (var i = model.rowCount() - 1; i >= 0; i--) {
                var button = model.data(model.index(i, 0), 256);
                var p = button.getProperties();
                if (p.text === "SIT" && Number(p.sortOrder) === 18 && !p.isActive) {
                    tablet.removeButton(button);
                    removed++;
                }
            }
            sendToScript({removed: removed});
        } catch (error) {
            sendToScript({error: String(error)});
        }
    }
}
