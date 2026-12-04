import type { ReactNode } from "react";
import { XRDomOverlay } from "@react-three/xr";

type WebXRDomOverlayProps = {
  troubleshootingOpen: boolean;
  onToggleTroubleshooting: () => void;
  troubleshootingPanel: ReactNode;
  onStopAR: () => void;
};

export default function WebXRDomOverlay({
  troubleshootingOpen,
  onToggleTroubleshooting,
  troubleshootingPanel,
  onStopAR,
}: WebXRDomOverlayProps) {
  return (
    <XRDomOverlay>
      <div className="xr-dom-overlay">
        <header className="ar-header">
          <h1 className="ar-title">Irchel Go</h1>
          <button
            className="stop-ar-button"
            type="button"
            onClick={onStopAR}
          >
            Stop AR
          </button>
        </header>
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={onToggleTroubleshooting}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      </div>
    </XRDomOverlay>
  );
}
