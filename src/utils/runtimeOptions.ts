export type ARStartMode = "webxr" | "eightwall";

export type AppFlags = {
  debug: boolean;
  forceEightWall: boolean;
  outside: boolean;
  animalGallery: boolean;
  simpleAnimals: boolean;
};

export function getAppFlags(search: string): AppFlags {
  const parameters = new URLSearchParams(search);
  return {
    debug: parameters.get("debug") === "1",
    forceEightWall: parameters.get("force8thwall") === "1",
    outside: parameters.get("outside") === "1",
    animalGallery: parameters.get("animal") === "1",
    simpleAnimals: parameters.get("simple") === "1",
  };
}

export function getARStartMode(
  forceEightWall: boolean,
  webXRSupported: boolean | null,
): ARStartMode | null {
  if (forceEightWall) return "eightwall";
  if (webXRSupported === null) return null;
  return webXRSupported ? "webxr" : "eightwall";
}
