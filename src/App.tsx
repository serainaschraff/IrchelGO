import { useCallback, useEffect, useRef, useState } from "react";
import { RedWalls } from "./components/RedWalls";
import AnimalEncounter from "./components/AnimalEncounter";
import AnimalGallery from "./components/AnimalGallery";
import TroubleshootingPanel, {
  type ExperienceMode,
} from "./components/TroubleshootingPanel";
import DebugPanel from "./components/DebugPanel";
import WebXRDomOverlay from "./components/WebXRDomOverlay";
import { Canvas } from "@react-three/fiber";
import { createXRStore, XR } from "@react-three/xr";
import {
  setEightWallEncounterAnimal,
  startEightWall,
  stopEightWall,
} from "./utils/eightWall";
import {
  chooseRandomAnimal,
  encounterRules,
  type AnimalId,
} from "./utils/animals";
import { requestCameraAccess } from "./utils/camera";
import {
  getARStartMode,
  getAppFlags,
} from "./utils/runtimeOptions";
import {
  buildSurveyUrl,
  type SurveyARMode,
  type SurveyArea,
  type SurveySession,
} from "./utils/survey";
import { useTerritoryTracking } from "./hooks/useTerritoryTracking";

const {
  debug: debugEnabled,
  forceEightWall: forceEightWallEnabled,
  outside: outsideModeEnabled,
  animalGallery: animalGalleryEnabled,
  simpleAnimals: simpleAnimalsEnabled,
} = getAppFlags(window.location.search);
const moveOnDistanceMeters = outsideModeEnabled
  ? 25
  : encounterRules.moveOnDistanceMeters;

type CameraPermissionResult =
  | { ok: true }
  | { ok: false; error: unknown };

const xrStore = createXRStore({
  offerSession: false,
  anchors: false,
  handTracking: false,
  layers: false,
  meshDetection: false,
  domOverlay: true,
  planeDetection: true,
  hitTest: true,
});

export default function App() {
    const eightWallCanvasRef = useRef<HTMLCanvasElement>(null);
    const activeXRSessionRef = useRef<XRSession | null>(null);
    const eightWallStartAttemptRef = useRef(0);
    const eightWallStartingRef = useRef(false);
    const [xrError, setXrError] = useState<string | null>(null);
    const [xrSupported, setXrSupported] = useState<boolean | null>(null);
    const [experienceMode, setExperienceMode] =
      useState<ExperienceMode>("idle");
    const [startupPermissionsSettled, setStartupPermissionsSettled] = useState(false);
    const [cameraAccessStatus, setCameraAccessStatus] = useState(
      "Camera access will be requested shortly.",
    );
    const cameraAccessRequestRef =
      useRef<Promise<CameraPermissionResult> | null>(null);
    const [selectedAnimalId, setSelectedAnimalId] = useState<AnimalId | null>(null);
    const [currentAnimalId, setCurrentAnimalId] = useState<AnimalId | null>(null);
    const [completedSurveySession, setCompletedSurveySession] =
      useState<SurveySession | null>(null);
    const [previousEncounters, setPreviousEncounters] = useState<AnimalId[]>([]);
    const [encounterNumber, setEncounterNumber] = useState(0);
    const [planeUseStatus, setPlaneUseStatus] = useState<"confirmed" | "estimated" | null>(null);
    const [troubleshootingOpen, setTroubleshootingOpen] = useState(false);
    const [debugEvents, setDebugEvents] = useState<string[]>([]);
    const selectedAnimalIdRef = useRef<AnimalId | null>(null);
    const currentAnimalIdRef = useRef<AnimalId | null>(null);
    const encounterNumberRef = useRef(0);
    const previousEncountersRef = useRef<AnimalId[]>([]);
    const isArActiveRef = useRef(false);
    const lastEightWallStatusRef = useRef<string | null>(null);
    const selectedSurveyAreaRef = useRef<SurveyArea | null>(null);
    const activeSurveySessionRef = useRef<{
      arMode: SurveyARMode;
      areas: Set<SurveyArea>;
      overall: number;
      animals: Set<AnimalId>;
    } | null>(null);

    const recordDebugEvent = useCallback((message: string) => {
      if (!debugEnabled) return;
      const timestamp = new Date().toLocaleTimeString();
      const entry = `[${timestamp}] ${message}`;
      console.info(`[IrchelGO debug] ${entry}`);
      setDebugEvents((events) => [...events.slice(-149), entry]);
    }, []);

    function recordPreviousEncounter(animalId: AnimalId) {
      const updatedEncounters = [...previousEncountersRef.current, animalId];
      previousEncountersRef.current = updatedEncounters;
      setPreviousEncounters(updatedEncounters);
    }

    function archiveCurrentEncounter() {
      const currentAnimal = currentAnimalIdRef.current;
      if (currentAnimal) {
        recordPreviousEncounter(currentAnimal);
      }
      currentAnimalIdRef.current = null;
      setCurrentAnimalId(null);
    }

    function clearSelectedAnimal() {
      selectedAnimalIdRef.current = null;
      setSelectedAnimalId(null);
    }

    // Count encounters only after the AR runtime confirms placement.
    function confirmAnimalPlacement(
      animalId: AnimalId,
      placedEncounterNumber: number,
    ) {
      if (
        !isArActiveRef.current ||
        selectedAnimalIdRef.current !== animalId ||
        encounterNumberRef.current !== placedEncounterNumber ||
        currentAnimalIdRef.current !== null
      ) {
        return;
      }

      currentAnimalIdRef.current = animalId;
      setCurrentAnimalId(animalId);
      const activeSurveySession = activeSurveySessionRef.current;
      if (activeSurveySession) {
        activeSurveySession.overall += 1;
        activeSurveySession.animals.add(animalId);
        if (selectedSurveyAreaRef.current) {
          activeSurveySession.areas.add(selectedSurveyAreaRef.current);
        }
      }
    }

    function beginSurveySession(arMode: SurveyARMode) {
      activeSurveySessionRef.current = {
        arMode,
        areas: new Set(),
        overall: 0,
        animals: new Set(),
      };
      selectedSurveyAreaRef.current = null;
      setCompletedSurveySession(null);
    }

    function cancelSurveySession() {
      activeSurveySessionRef.current = null;
      selectedSurveyAreaRef.current = null;
    }

    // Select from the current territory and reset the placement status.
    function startRandomEncounter() {
      if (!isArActiveRef.current) return;
      const animals = animalPoolRef.current;
      setPlaneUseStatus(null);
      if (animals.length === 0) return;

      archiveCurrentEncounter();
      const animal = chooseRandomAnimal(animals);
      selectedAnimalIdRef.current = animal.id;
      selectedSurveyAreaRef.current = currentSurveyAreaRef.current;
      setSelectedAnimalId(animal.id);
      encounterNumberRef.current += 1;
      setEncounterNumber(encounterNumberRef.current);
      markEncounterStarted();
    }

    function finishARSession() {
      recordDebugEvent("AR: session closed; encounter state cleared.");
      isArActiveRef.current = false;
      eightWallStartingRef.current = false;
      activeXRSessionRef.current = null;
      const activeSurveySession = activeSurveySessionRef.current;
      if (activeSurveySession) {
        setCompletedSurveySession({
          arMode: activeSurveySession.arMode,
          areas: [...activeSurveySession.areas],
          overall: activeSurveySession.overall,
          unique: activeSurveySession.animals.size,
        });
      }
      cancelSurveySession();
      archiveCurrentEncounter();
      clearSelectedAnimal();
      currentSurveyAreaRef.current = null;
      clearEncounterPosition();
      setPlaneUseStatus(null);
      setXrError(null);
      setExperienceMode("idle");
    }

    const territoryTracking = useTerritoryTracking({
      enabled: !animalGalleryEnabled,
      simpleAnimalsEnabled,
      moveOnDistanceMeters,
      isArActiveRef,
      selectedAnimalIdRef,
      onEncounterNeeded: startRandomEncounter,
      onTerritoryChanged: () => {
        archiveCurrentEncounter();
        startRandomEncounter();
      },
      onTerritoryExited: () => {
        archiveCurrentEncounter();
        clearSelectedAnimal();
      },
      onDebugEvent: recordDebugEvent,
    });
    const {
      animalPoolRef,
      clearEncounterPosition,
      currentSurveyAreaRef,
      locationStatus,
      markEncounterStarted,
      retryLocationAccess,
    } = territoryTracking;

    useEffect(() => {
        if (animalGalleryEnabled) return;
        let cancelled = false;
        async function checkXRSupport() {
          const xr = navigator.xr;
          if (!xr) {
            if (!cancelled) {
              setXrSupported(false);
            }
            return;
          }
          try {
            const supported = await xr.isSessionSupported("immersive-ar");
            if (!cancelled) {
              setXrSupported(supported);
            }
          } catch (error) {
            console.error("Could not check WebXR support:", error);
            if (!cancelled) {
              setXrSupported(false);
            }
          }
        }
        void checkXRSupport();
        return () => {
          cancelled = true;
        };
    }, []);

    useEffect(() => {
      if (animalGalleryEnabled) return;
      let cancelled = false;
      const permissionDelayId = window.setTimeout(() => {
        setCameraAccessStatus("Requesting camera access...");
        cameraAccessRequestRef.current ??= requestCameraAccess().then(
          () => ({ ok: true as const }),
          (error: unknown) => ({ ok: false as const, error }),
        );
        void cameraAccessRequestRef.current.then((result) => {
          if (cancelled) return;
          if (result.ok) {
            setCameraAccessStatus("Camera access is available.");
          } else {
            console.error("Could not request camera access:", result.error);
            setCameraAccessStatus(
              `Camera access is unavailable: ${String(result.error)}`,
            );
          }
          setStartupPermissionsSettled(true);
        });
      }, 2000);

      return () => {
        cancelled = true;
        window.clearTimeout(permissionDelayId);
      };
    }, []);

    function retryCameraAccess() {
      setCameraAccessStatus("Requesting camera access...");
      void requestCameraAccess().then(
        () => setCameraAccessStatus("Camera access is available."),
        (error: unknown) => {
          console.error("Could not request camera access again:", error);
          setCameraAccessStatus(`Camera access is unavailable: ${String(error)}`);
        },
      );
    }

    async function startARSession() {
      recordDebugEvent("WebXR: start requested.");
      setPlaneUseStatus(null);
      try {
        if (!navigator.xr || !await navigator.xr.isSessionSupported("immersive-ar")) {
          recordDebugEvent("WebXR: immersive-ar is not supported by this browser/device.");
          setXrError("WebXR AR is unavailable in this browser.");
          return;
        }
        recordDebugEvent("WebXR: immersive-ar is supported; requesting session.");
        const session = await xrStore.enterAR();
        if (!session) {
          recordDebugEvent("WebXR: enterAR returned no session.");
          setXrError("The browser did not start a WebXR session.");
          return;
        }
        recordDebugEvent(
          `WebXR: session started; requestedMode=immersive-ar, visibility=${session.visibilityState}, ` +
            `blend=${session.environmentBlendMode}, enabledFeatures=${session.enabledFeatures?.join(",") ?? "not reported"}.`,
        );
        activeXRSessionRef.current = session;
        beginSurveySession("WebXR");
        session.addEventListener("visibilitychange", () => {
          recordDebugEvent(`WebXR: visibility changed to ${session.visibilityState}.`);
        });
        isArActiveRef.current = true;
        setExperienceMode("webxr");
        startRandomEncounter();
        session.addEventListener(
          "end",
          () => {
            recordDebugEvent("WebXR: session end event received.");
            finishARSession();
          },
          { once: true },
        );
        setXrError(null);
      } catch (error) {
        cancelSurveySession();
        recordDebugEvent(`WebXR: startup failed: ${String(error)}`);
        isArActiveRef.current = false;
        console.error("Failed to start AR session:", error);
        if (
          typeof error === "object" &&
          error !== null &&
          "name" in error &&
          error.name === "NotAllowedError"
        ) {
          setCameraAccessStatus("Camera or AR permission was denied.");
        }
        setXrError(`Could not start WebXR AR: ${String(error)}`);
        setExperienceMode("idle");
      }
    }

    async function start8thWallSession() {
      const startAttempt = ++eightWallStartAttemptRef.current;
      eightWallStartingRef.current = true;
      recordDebugEvent("8th Wall: start requested.");
      setPlaneUseStatus(null);
      lastEightWallStatusRef.current = null;
      isArActiveRef.current = true;
      setExperienceMode("eightwall");
      setXrError(null);
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });
      if (startAttempt !== eightWallStartAttemptRef.current) return;
      const canvas = eightWallCanvasRef.current;
      if (!canvas) {
        eightWallStartingRef.current = false;
        recordDebugEvent("8th Wall: camera canvas was not available.");
        cancelSurveySession();
        finishARSession();
        setXrError("Could not create the 8th Wall camera canvas.");
        return;
      }
      beginSurveySession("8thWall");
      startRandomEncounter();
      try {
        const started = await startEightWall({
          canvas,
          animalId: selectedAnimalIdRef.current,
          showDebug: debugEnabled,
          onStatus: (status) => {
            if (startAttempt !== eightWallStartAttemptRef.current) return;
            if (
              status.includes("Experimental plane estimated from") &&
              status.includes("animal placed")
            ) {
              setPlaneUseStatus("estimated");
            } else if (status.includes("Animal placed") && status.includes("detected surface")) {
              setPlaneUseStatus("confirmed");
            } else if (status.includes("Animal placed") && status.includes("estimated surface")) {
              setPlaneUseStatus("estimated");
            }
            if (debugEnabled && status !== lastEightWallStatusRef.current) {
              lastEightWallStatusRef.current = status;
              recordDebugEvent(`8th Wall: ${status}`);
            }
          },
          onRuntimeError: (message) => {
            if (startAttempt !== eightWallStartAttemptRef.current) return;
            recordDebugEvent(`8th Wall: runtime error: ${message}`);
            if (message.toLowerCase().includes("could not access the camera")) {
              setCameraAccessStatus("Camera permission was denied or blocked.");
            }
            setXrError(message);
            stopEightWall();
            finishARSession();
          },
          onEncounter: startRandomEncounter,
          onPlaced: confirmAnimalPlacement,
          encounterNumber: encounterNumberRef.current,
        });
        if (startAttempt !== eightWallStartAttemptRef.current) return;
        eightWallStartingRef.current = false;
        if (!started) {
          cancelSurveySession();
          finishARSession();
        }
      } catch (error) {
        if (startAttempt !== eightWallStartAttemptRef.current) return;
        eightWallStartingRef.current = false;
        cancelSurveySession();
        recordDebugEvent(`8th Wall: startup failed: ${String(error)}`);
        console.error("Failed to start 8th Wall AR:", error);
        stopEightWall();
        finishARSession();
        setXrError(`Could not start 8th Wall AR: ${String(error)}`);
      }
    }

    useEffect(() => {
      if (animalGalleryEnabled) return;
      setEightWallEncounterAnimal(selectedAnimalId, encounterNumber);
    }, [selectedAnimalId, encounterNumber]);

    useEffect(() => {
      if (animalGalleryEnabled) return;
      return () => stopEightWall();
    }, []);

    async function stopARSession() {
      if (experienceMode === "webxr") {
        recordDebugEvent("WebXR: Stop AR requested.");
        const session = activeXRSessionRef.current;
        if (!session) {
          finishARSession();
          return;
        }
        try {
          await session.end();
          if (isArActiveRef.current) finishARSession();
        } catch (error) {
          console.error("Could not end WebXR session:", error);
          setXrError(`Could not stop WebXR AR: ${String(error)}`);
        }
        return;
      }

      if (experienceMode === "eightwall") {
        recordDebugEvent("8th Wall: Stop AR requested.");
        eightWallStartAttemptRef.current += 1;
        if (eightWallStartingRef.current) cancelSurveySession();
        eightWallStartingRef.current = false;
        stopEightWall();
        finishARSession();
      }
    }

    function startGame() {
      const startMode = getARStartMode(forceEightWallEnabled, xrSupported);
      if (startMode === "eightwall") {
        void start8thWallSession();
        return;
      }
      if (startMode === "webxr") void startARSession();
    }

    const troubleshootingPanel = (
      <TroubleshootingPanel
        open={troubleshootingOpen}
        experienceMode={experienceMode}
        planeUseStatus={planeUseStatus}
        locationStatus={locationStatus}
        onRetryLocation={retryLocationAccess}
        cameraAccessStatus={cameraAccessStatus}
        onRetryCamera={retryCameraAccess}
        currentAnimalId={currentAnimalId}
        previousEncounters={previousEncounters}
        xrError={xrError}
        moveOnDistanceMeters={moveOnDistanceMeters}
      />
    );

  if (animalGalleryEnabled) {
    return (
      <div className="app-shell">
        <AnimalGallery />
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={() => setTroubleshootingOpen((open) => !open)}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      </div>
    );
  }

  return (
     <div className="app-shell">
      {experienceMode === "idle" ? (
        <img
          className="welcome-art"
          src={`${import.meta.env.BASE_URL}irchelgo-welcome.svg`}
          alt="The Mystical Fox overlooking a moonlit campus garden"
        />
      ) : null}
      {experienceMode !== "eightwall" ? (
        <Canvas
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 1,
            touchAction: "none",
          }}
        >
          <XR store={xrStore}>
            <ambientLight intensity={2} />
            <directionalLight position={[3, 5, 4]} intensity={2.5} />
            <RedWalls debug={debugEnabled} />
            <WebXRDomOverlay
              troubleshootingOpen={troubleshootingOpen}
              onToggleTroubleshooting={() =>
                setTroubleshootingOpen((open) => !open)
              }
              troubleshootingPanel={troubleshootingPanel}
              onStopAR={() => void stopARSession()}
            />
            {selectedAnimalId && (
              <AnimalEncounter
                key={encounterNumber}
                animalId={selectedAnimalId}
                debugEnabled={debugEnabled}
                onDebug={recordDebugEvent}
                onPlaneUsed={setPlaneUseStatus}
                onNewEncounter={startRandomEncounter}
                encounterNumber={encounterNumber}
                onPlaced={confirmAnimalPlacement}
              />
            )}
          </XR>
        </Canvas>
      ) : null}
      {experienceMode === "eightwall" ? (
        <canvas
          ref={eightWallCanvasRef}
          className="camera-layer"
          style={{
            zIndex: 1,
            touchAction: "none",
          }}
        />
      ) : null}
      {experienceMode === "idle" ? (
        <section className="welcome-panel" aria-labelledby="welcome-heading">
          <h2 id="welcome-heading">Welcome to Irchel Go!</h2>
          <p>
            When asked, allow camera, location, and motion/orientation access so
            the AR experience and nearby animal matching can work.
          </p>
          <button
            className="start-game-button"
            type="button"
            onClick={startGame}
            disabled={
              !startupPermissionsSettled ||
              (!forceEightWallEnabled && xrSupported === null)
            }
          >
            {forceEightWallEnabled ? "Start 8th Wall AR" : "Start Game!"}
          </button>
          {completedSurveySession ? (
            <a
              className="take-survey-button"
              href={buildSurveyUrl(completedSurveySession)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Take Survey
            </a>
          ) : null}
          {!startupPermissionsSettled ? (
            <p className="welcome-hint">Preparing camera and location access…</p>
          ) : xrSupported === null && !forceEightWallEnabled ? (
            <p className="welcome-hint">Checking AR support…</p>
          ) : null}
        </section>
      ) : null}
      <div className="session-controls">
        {experienceMode === "idle" && xrSupported && xrError ? (
          <button
            type="button"
            onClick={() => void start8thWallSession()}
          >
            Try 8th Wall
          </button>
        ) : null}
      </div>
      {experienceMode === "eightwall" ? (
        <header className="ar-header">
          <h1 className="ar-title">Irchel Go</h1>
          <button
            className="stop-ar-button"
            type="button"
            onClick={() => void stopARSession()}
          >
            Stop AR
          </button>
        </header>
      ) : null}
      {experienceMode !== "webxr" ? (
        <div className="troubleshooting">
          <button
            className="troubleshooting-toggle"
            type="button"
            aria-expanded={troubleshootingOpen}
            aria-controls="troubleshooting-panel"
            onClick={() => setTroubleshootingOpen((open) => !open)}
          >
            {troubleshootingOpen ? "Close Help" : "Help"}
          </button>
          {troubleshootingPanel}
        </div>
      ) : null}
      {debugEnabled ? (
        <DebugPanel
          experienceMode={experienceMode}
          forceEightWallEnabled={forceEightWallEnabled}
          xrSupported={xrSupported}
          xrError={xrError}
          events={debugEvents}
          locationStatus={locationStatus}
          onRecordDebugEvent={recordDebugEvent}
        />
      ) : null}
    </div>
  );
}