export type ARStartMode = "webxr" | "eightwall";

export type AppFlags = {
  debug: boolean;
  forceEightWall: boolean;
  game: boolean;
  swissMap: boolean;
  buliMap: boolean;
  outside: boolean;
  animalGallery: boolean;
  simpleAnimals: boolean;
};

export function getAppFlags(search: string): AppFlags {
  const parameters = new URLSearchParams(search);
  const buliMap = parameters.get("buli") === "1" || parameters.has("buli");
  return {
    debug: parameters.get("debug") === "1",
    forceEightWall: parameters.get("force8thwall") === "1",
    game: parameters.get("game") === "1",
    swissMap: parameters.get("ch") === "1",
    buliMap,
    outside: parameters.get("outside") === "1",
    animalGallery: parameters.get("animal") === "1",
    simpleAnimals: parameters.get("simple") === "1",
  };
}

export function getAnimalAreaMapFile(swissMap: boolean, buliMap = false): string {
  if (buliMap) return "bülach.geojson";
  return swissMap ? "animal-areas.geojson" : "irchel.geojson";
}

export function getARStartMode(
  forceEightWall: boolean,
  webXRSupported: boolean | null,
): ARStartMode | null {
  if (forceEightWall) return "eightwall";
  if (webXRSupported === null) return null;
  return webXRSupported ? "webxr" : "eightwall";
}
