import { useState } from "react";
import { checkMotionSensorAccess } from "../utils/motionSensors";
import { summarizeDebugEvents } from "../utils/debugLog";
import type { ExperienceMode } from "./TroubleshootingPanel";

type DebugPanelProps = {
  experienceMode: ExperienceMode;
  forceEightWallEnabled: boolean;
  xrSupported: boolean | null;
  xrError: string | null;
  events: readonly string[];
  locationStatus: string;
  onRecordDebugEvent: (message: string) => void;
};

export default function DebugPanel({
  experienceMode,
  forceEightWallEnabled,
  xrSupported,
  xrError,
  events,
  locationStatus,
  onRecordDebugEvent,
}: DebugPanelProps) {
  const [availableFlagsOpen, setAvailableFlagsOpen] = useState(false);
  const [motionSensorStatus, setMotionSensorStatus] = useState(
    "Motion sensor access has not been checked.",
  );
  const [checkingMotionSensors, setCheckingMotionSensors] = useState(false);

  const arPathStatus = forceEightWallEnabled
    ? "AR path: forced 8th Wall mode is enabled."
    : experienceMode === "webxr"
      ? "AR path: WebXR (primary) is active."
      : experienceMode === "eightwall"
        ? "AR path: 8th Wall (fallback) is active or starting."
        : xrSupported === null
          ? "AR path: checking WebXR support..."
          : xrSupported
            ? xrError
              ? "AR path: WebXR primary failed; 8th Wall fallback is available."
              : "AR path: WebXR primary available; 8th Wall fallback available."
            : "AR path: WebXR unavailable; 8th Wall fallback available.";

  async function checkMotionSensors() {
    setCheckingMotionSensors(true);
    setMotionSensorStatus("Checking sensor APIs, permissions, and events...");
    try {
      setMotionSensorStatus(await checkMotionSensorAccess());
    } catch (error) {
      console.error("Could not check motion sensor access:", error);
      setMotionSensorStatus(`Motion sensor check failed: ${String(error)}`);
    } finally {
      setCheckingMotionSensors(false);
    }
  }

  async function copyDebugLog() {
    try {
      await navigator.clipboard.writeText(
        summarizeDebugEvents([...events]).reverse().join("\n"),
      );
      onRecordDebugEvent("Debug log copied to clipboard.");
    } catch (error) {
      onRecordDebugEvent(`Could not copy debug log: ${String(error)}`);
    }
  }

  return (
    <>
      <p role="status" aria-live="polite" className="debug-path-status">
        {arPathStatus}
      </p>
      <section className="debug-log-panel" aria-label="AR debug log">
        <div className="debug-log-header">
          <strong>AR debug log</strong>
          <button
            type="button"
            aria-expanded={availableFlagsOpen}
            onClick={() => setAvailableFlagsOpen((open) => !open)}
          >
            {availableFlagsOpen ? "Hide flags" : "Show flags"}
          </button>
          <button type="button" onClick={() => void copyDebugLog()}>
            Copy log
          </button>
        </div>
        {availableFlagsOpen ? (
          <ul className="available-flags">
            <li><code>?debug=1</code> — show diagnostics.</li>
            <li><code>?force8thwall=1</code> — start 8th Wall directly.</li>
            <li><code>?outside=1</code> — use a 25 m move-on distance.</li>
            <li><code>?animal=1</code> — browse and spin through the animals without AR or location access; choose Simple for procedural animals or Final for registered GLB files.</li>
            <li><code>?simple=1</code> — use the simple animal roster.</li>
            <li>Flags can be combined, for example <code>?debug=1&amp;simple=1</code>.</li>
          </ul>
        ) : null}
        <pre aria-live="polite">
          {events.length > 0
            ? summarizeDebugEvents([...events]).reverse().join("\n")
            : "Debug events will appear here. During immersive AR, the browser may hide page UI; diagnostics are also written to the browser console."}
        </pre>
      </section>
      {experienceMode === "idle" ? (
        <div className="debug-sensor-panel">
          <button
            type="button"
            onClick={() => void checkMotionSensors()}
            disabled={checkingMotionSensors}
          >
            {checkingMotionSensors
              ? "Checking motion sensors..."
              : "Check motion sensor access"}
          </button>
          <p role="status" aria-live="polite">
            {motionSensorStatus}
          </p>
        </div>
      ) : null}
      {xrError ? (
        <p
          role="alert"
          style={{
            position: "absolute",
            top: "92px",
            right: "20px",
            zIndex: 2,
            color: "white",
          }}
        >
          {xrError}
        </p>
      ) : null}
      <p aria-live="polite" className="location-status">
        {locationStatus}
      </p>
      {experienceMode === "eightwall" ? (
        <div
          aria-label="Hit-test marker color legend"
          className="debug-hit-legend"
        >
          <span style={{ color: "#00ff66" }}>●</span> detected surface{" "}
          <span style={{ color: "#ffcc00" }}>●</span> estimated surface{" "}
          <span style={{ color: "#00ccff" }}>●</span> feature point{" "}
          <span style={{ color: "#ff00ff" }}>●</span> other hit
        </div>
      ) : null}
    </>
  );
}
