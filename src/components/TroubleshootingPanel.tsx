import { encounterRules, getAnimalDefinition, type AnimalId } from "../utils/animals";

export type ExperienceMode = "idle" | "webxr" | "eightwall";

type TroubleshootingPanelProps = {
  open: boolean;
  experienceMode: ExperienceMode;
  planeUseStatus: "confirmed" | "estimated" | null;
  locationStatus: string;
  onRetryLocation: () => void;
  cameraAccessStatus: string;
  onRetryCamera: () => void;
  currentAnimalId: AnimalId | null;
  previousEncounters: readonly AnimalId[];
  xrError: string | null;
  moveOnDistanceMeters: number;
};

export default function TroubleshootingPanel({
  open,
  experienceMode,
  planeUseStatus,
  locationStatus,
  onRetryLocation,
  cameraAccessStatus,
  onRetryCamera,
  currentAnimalId,
  previousEncounters,
  xrError,
  moveOnDistanceMeters,
}: TroubleshootingPanelProps) {
  if (!open) return null;

  const currentAnimalName =
    experienceMode !== "idle" && currentAnimalId
      ? getAnimalDefinition(currentAnimalId).name
      : null;

  return (
    <section
      id="troubleshooting-panel"
      className="troubleshooting-panel"
      aria-label="Troubleshooting information"
    >
      <h2>Need help?</h2>
      <h3>What is happening?</h3>
      <p>
        {experienceMode === "webxr"
          ? "WebXR is being used."
          : experienceMode === "eightwall"
            ? "8th Wall is being used."
            : "AR has not started yet."}
      </p>
      <p>
        {planeUseStatus === "confirmed"
          ? "A confirmed surface is being used."
          : planeUseStatus === "estimated"
            ? "An estimated surface is being used."
            : "No suitable surface has been detected at the moment."}
      </p>
      <h3>Location</h3>
      <p>{locationStatus}</p>
      {locationStatus.toLowerCase().includes("permission was denied") ? (
        <button
          className="permission-retry-button"
          type="button"
          onClick={onRetryLocation}
        >
          Request location access again
        </button>
      ) : null}
      {cameraAccessStatus.toLowerCase().includes("unavailable") ||
      cameraAccessStatus.toLowerCase().includes("denied") ? (
        <>
          <h3>Camera access</h3>
          <p>{cameraAccessStatus}</p>
          {experienceMode === "idle" ? (
            <button
              className="permission-retry-button"
              type="button"
              onClick={onRetryCamera}
            >
              Request camera access again
            </button>
          ) : null}
        </>
      ) : null}
      {currentAnimalName ? (
        <>
          <h3>Current encounter</h3>
          <p>{currentAnimalName}</p>
        </>
      ) : null}
      <h3>Previous encounters</h3>
      {previousEncounters.length > 0 ? (
        <ul>
          {[...previousEncounters].reverse().map((animalId, index) => (
            <li key={`${animalId}-${index}`}>
              {getAnimalDefinition(animalId).name}
            </li>
          ))}
        </ul>
      ) : (
        <p>No previous encounters yet.</p>
      )}
      {xrError ? (
        <>
          <h3>AR issue</h3>
          <p role="status">{xrError}</p>
        </>
      ) : null}
      <h3>How the experience works</h3>
      <ul>
        {experienceMode === "idle" ? (
          <li>AR starts after you tap Start Game.</li>
        ) : null}
        <li>
          Allow location and camera access when prompted. Keep the camera aimed
          at a well-lit, textured surface while tracking starts.
        </li>
        <li>
          Entering an animal territory starts an animal encounter. Walking at
          least {moveOnDistanceMeters} m starts another.
        </li>
        <li>
          After{" "}
          {Math.round(
            (encounterRules.cameraTurnThresholdRadians * 180) / Math.PI,
          )}
          ° camera turn and a {encounterRules.cameraTurnCooldownMs / 1000}
          -second cooldown, there is a{" "}
          {Math.round(encounterRules.cameraTurnChance * 100)}% chance of another
          encounter.
        </li>
      </ul>
      {experienceMode === "eightwall" ? (
        <>
          <h3>8th Wall license</h3>
          <p>
            <a
              href={`${import.meta.env.BASE_URL}xr-runtime/LICENSE`}
              target="_blank"
              rel="noreferrer"
            >
              8th Wall XR Engine by Niantic Spatial — license and warranty
              disclaimer
            </a>
          </p>
        </>
      ) : null}
    </section>
  );
}
