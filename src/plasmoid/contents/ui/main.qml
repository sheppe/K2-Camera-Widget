import QtQuick
import org.kde.plasma.components as PlasmaComponents3
import org.kde.plasma.plasmoid

PlasmoidItem {
    preferredRepresentation: fullRepresentation

    fullRepresentation: Item {
        PlasmaComponents3.Label {
            anchors.centerIn: parent
            text: "K2 Camera Widget"
        }
    }
}
