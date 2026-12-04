import type {
  GeoJSONAreaCollection,
  GeoJSONAreaFeature,
} from "./geolocation";
import { animalRegistry, type AnimalId } from "./animals";
import { finalAnimalDefinitions } from "../animals/finalAnimals";

export type TerritoryProperties = {
  fid: number;
  area: string;
  [key: string]: unknown;
};

export type AreaNameTerritoryProperties = TerritoryProperties;

export type TerritorySource = "Irchel" | "Bülach" | "Switzerland" | "Germany";

export type MapTerritoryProperties = TerritoryProperties & {
  source: TerritorySource;
};

export function getTerritoryLocationStatus(
  areaName: string,
  source: TerritorySource | undefined,
  accuracyMeters: number,
): string {
  const locationDescription = source === "Germany"
    ? "You are in Germany."
    : source === "Switzerland"
      ? `You are in the Canton of ${areaName}.`
      : `You are in the ${areaName} area.`;

  return `Location acquired (±${Math.round(accuracyMeters)} m). ${locationDescription}`;
}

export type CantonTerritoryProperties = {
  areaId: string;
  areaName: string;
  cantonISO: string;
  [key: string]: unknown;
};

export type AnimalAreaProperties = {
  areaId: string;
  areaName: string;
  animals: AnimalId[];
  cantonISO?: string;
  fid?: number;
  area?: string;
  source?: TerritorySource;
  [key: string]: unknown;
};

const simpleAreaAnimalAssignments: Readonly<Record<string, readonly AnimalId[]>> = {
  park: ["ember-fox", "frost-fox", "bramble-hedgehog", "moonlit-hedgehog"],
  lake: ["river-fish", "sunlit-fish", "mallard-duck", "golden-duck"],
  "tram-path": ["emerald-lizard", "copper-lizard", "midnight-cat", "ginger-cat"],
  mensa: ["suncrest-lion", "embermane-lion", "chestnut-bear", "glacier-bear"],
  geo: [
    "alpine-blue-butterfly",
    "golden-apollo-butterfly",
    "amethyst-crystal",
    "rose-quartz-crystal",
  ],
  goats: ["alpine-ibex", "glacier-ibex", "river-mink", "shadow-mink"],
  bar: ["canopy-monkey", "sunset-monkey", "edelweiss-cow", "midnight-cow"],
  hilltop: ["raven-crow", "silver-crow", "golden-eagle", "snowpeak-eagle"],
  building: ["mountain-dwarf", "crystal-dwarf", "field-mouse", "moon-mouse"],
};

const finalAreaAnimalAssignments: Readonly<Record<string, readonly AnimalId[]>> = {
  park: ["final-hedgehog", "final-badger"],
  lake: ["final-serpentine", "final-dragonfly"],
  "tram-path": ["final-semi"],
  mensa: ["final-rodent", "final-boar"],
  geo: ["final-panda", "final-otter"],
  goats: ["final-stag"],
  bar: ["final-dormouse"],
  hilltop: ["final-fox"],
  building: ["final-bird"],
};

const cantonAnimalAssignments: Readonly<Record<string, readonly [AnimalId, AnimalId]>> = {
  "CH-AG": ["rosewood-pig", "meadow-pig"],
  "CH-AR": ["alpine-blue-butterfly", "golden-apollo-butterfly"],
  "CH-AI": ["alpine-blue-butterfly", "golden-apollo-butterfly"],
  "CH-BL": ["mountain-dwarf", "crystal-dwarf"],
  "CH-BS": ["mountain-dwarf", "crystal-dwarf"],
  "CH-BE": ["chestnut-bear", "glacier-bear"],
  "CH-FR": ["bramble-hedgehog", "moonlit-hedgehog"],
  "CH-GE": ["golden-eagle", "snowpeak-eagle"],
  "CH-GL": ["edelweiss-cow", "midnight-cow"],
  "CH-GR": ["alpine-ibex", "glacier-ibex"],
  "CH-JU": ["bramble-hedgehog", "moonlit-hedgehog"],
  "CH-LU": ["suncrest-lion", "embermane-lion"],
  "CH-NE": ["bramble-hedgehog", "moonlit-hedgehog"],
  "CH-NW": ["edelweiss-cow", "midnight-cow"],
  "CH-OW": ["edelweiss-cow", "midnight-cow"],
  "CH-SH": ["ember-fox", "frost-fox"],
  "CH-SZ": ["edelweiss-cow", "midnight-cow"],
  "CH-SO": ["rosewood-pig", "meadow-pig"],
  "CH-SG": ["alpine-blue-butterfly", "golden-apollo-butterfly"],
  "CH-TG": ["alpine-blue-butterfly", "golden-apollo-butterfly"],
  "CH-TI": ["emerald-lizard", "copper-lizard"],
  "CH-UR": ["edelweiss-cow", "midnight-cow"],
  "CH-VS": ["moon-wolf", "timber-wolf"],
  "CH-VD": ["golden-eagle", "snowpeak-eagle"],
  "CH-ZG": ["suncrest-lion", "embermane-lion"],
  "CH-ZH": ["ember-fox", "frost-fox"],
};

const finalCantonAnimalBySimpleAnimal: Readonly<Record<string, AnimalId>> = {
  "rosewood-pig": "final-boar",
  "meadow-pig": "final-boar",
  "alpine-blue-butterfly": "final-dragonfly",
  "golden-apollo-butterfly": "final-dragonfly",
  "mountain-dwarf": "final-badger",
  "crystal-dwarf": "final-badger",
  "chestnut-bear": "final-panda",
  "glacier-bear": "final-panda",
  "golden-eagle": "final-bird",
  "snowpeak-eagle": "final-bird",
  "edelweiss-cow": "final-stag",
  "midnight-cow": "final-stag",
  "alpine-ibex": "final-stag",
  "glacier-ibex": "final-stag",
  "bramble-hedgehog": "final-hedgehog",
  "moonlit-hedgehog": "final-hedgehog",
  "suncrest-lion": "final-fox",
  "embermane-lion": "final-fox",
  "ember-fox": "final-fox",
  "frost-fox": "final-fox",
  "emerald-lizard": "final-serpentine",
  "copper-lizard": "final-serpentine",
  "moon-wolf": "final-fox",
  "timber-wolf": "final-fox",
};

const cantonISOByAreaName: Readonly<Record<string, string>> = {
  Aargau: "CH-AG",
  "Appenzell Ausserrhoden": "CH-AR",
  "Appenzell Innerrhoden": "CH-AI",
  "Basel-Landschaft": "CH-BL",
  "Basel-Stadt": "CH-BS",
  Bern: "CH-BE",
  Fribourg: "CH-FR",
  Geneva: "CH-GE",
  Glarus: "CH-GL",
  Grisons: "CH-GR",
  Jura: "CH-JU",
  Lucerne: "CH-LU",
  Neuchatel: "CH-NE",
  "Neuchâtel": "CH-NE",
  Nidwalden: "CH-NW",
  Obwalden: "CH-OW",
  Schaffhausen: "CH-SH",
  Schwyz: "CH-SZ",
  Solothurn: "CH-SO",
  "St. Gallen": "CH-SG",
  Thurgau: "CH-TG",
  Ticino: "CH-TI",
  Uri: "CH-UR",
  Valais: "CH-VS",
  Vaud: "CH-VD",
  Zug: "CH-ZG",
  Zurich: "CH-ZH",
};

const simpleRandomAnimalPool = [...new Set([
  ...Object.values(simpleAreaAnimalAssignments).flat(),
  ...Object.values(cantonAnimalAssignments).flat(),
])];
const finalRandomAnimalPool = finalAnimalDefinitions.map(({ id }) => id);

export function isTerritoryProperties(
  value: unknown,
): value is TerritoryProperties | null {
  return (
    typeof value === "object" &&
    value !== null &&
    "fid" in value &&
    typeof value.fid === "number" &&
    Number.isFinite(value.fid) &&
    "area" in value &&
    typeof value.area === "string" &&
    value.area.length > 0
  );
}

export function isMapTerritoryProperties(
  value: unknown,
): value is MapTerritoryProperties | null {
  if (!isTerritoryProperties(value) || value === null) return false;
  return (
    "source" in value &&
    (value.source === "Irchel" ||
      value.source === "Bülach" ||
      value.source === "Switzerland" ||
      value.source === "Germany")
  );
}

export function isAreaNameTerritoryProperties(
  value: unknown,
): value is AreaNameTerritoryProperties | null {
  return isTerritoryProperties(value);
}

export function isCantonTerritoryProperties(
  value: unknown,
): value is CantonTerritoryProperties | null {
  return (
    typeof value === "object" &&
    value !== null &&
    "areaId" in value &&
    typeof value.areaId === "string" &&
    "areaName" in value &&
    typeof value.areaName === "string" &&
    "cantonISO" in value &&
    typeof value.cantonISO === "string"
  );
}

export function assignAreaAnimalsToTerritories(
  collection: GeoJSONAreaCollection<TerritoryProperties>,
  simpleAnimals = false,
): GeoJSONAreaCollection<AnimalAreaProperties> {
  const assignments = simpleAnimals
    ? simpleAreaAnimalAssignments
    : finalAreaAnimalAssignments;
  const features: GeoJSONAreaFeature<AnimalAreaProperties>[] = collection.features.map(
    (feature) => {
      const properties = feature.properties;
      if (properties === null) {
        throw new Error("Cannot assign animals to a territory without properties.");
      }

      const animals = assignments[properties.area];
      if (!animals) {
        throw new Error(`No animal assignment is configured for territory "${properties.area}".`);
      }

      for (const animalId of animals) {
        if (!animalRegistry.some((animal) => animal.id === animalId)) {
          throw new Error(`Territory "${properties.area}" references an unregistered animal.`);
        }
      }

      return {
        ...feature,
        properties: {
          ...properties,
          areaId: `${properties.area}-${properties.fid}`,
          areaName: properties.area,
          animals: [...animals],
        },
      };
    },
  );

  return { ...collection, features };
}

export function assignMapAnimalsToTerritories(
  collection: GeoJSONAreaCollection<MapTerritoryProperties>,
  simpleAnimals = false,
): GeoJSONAreaCollection<AnimalAreaProperties> {
  const randomAnimalPool = simpleAnimals
    ? simpleRandomAnimalPool
    : finalRandomAnimalPool;
  for (const animalId of randomAnimalPool) {
    if (!animalRegistry.some((animal) => animal.id === animalId)) {
      throw new Error(`Random territory pool references an unregistered animal "${animalId}".`);
    }
  }

  const features: GeoJSONAreaFeature<AnimalAreaProperties>[] = collection.features.map(
    (feature) => {
      const properties = feature.properties;
      if (properties === null) {
        throw new Error("Cannot assign animals to a territory without properties.");
      }

      let animals: readonly AnimalId[];
      if (properties.source === "Germany") {
        animals = randomAnimalPool;
      } else if (properties.source === "Switzerland") {
        if (simpleAnimals) {
          const cantonISO = cantonISOByAreaName[properties.area];
          if (!cantonISO) {
            throw new Error(
              `No canton identifier is configured for territory "${properties.area}".`,
            );
          }
          animals = getCantonAnimals(cantonISO, true);
        } else {
          animals = randomAnimalPool;
        }
      } else {
        animals = (simpleAnimals
          ? simpleAreaAnimalAssignments
          : finalAreaAnimalAssignments)[properties.area] ?? [];
        if (animals.length === 0) {
          throw new Error(
            `No animal assignment is configured for territory "${properties.area}".`,
          );
        }
      }

      return {
        ...feature,
        properties: {
          ...properties,
          areaId: `${properties.area}-${properties.fid}`,
          areaName: properties.area,
          animals: [...animals],
        },
      };
    },
  );

  return { ...collection, features };
}

export function assignIrchelAnimalsToTerritories(
  collection: GeoJSONAreaCollection<TerritoryProperties>,
  simpleAnimals = false,
): GeoJSONAreaCollection<AnimalAreaProperties> {
  return assignAreaAnimalsToTerritories(collection, simpleAnimals);
}

export function assignAnimalsToCantonTerritories(
  collection: GeoJSONAreaCollection<CantonTerritoryProperties>,
  simpleAnimals = false,
): GeoJSONAreaCollection<AnimalAreaProperties> {
  const features: GeoJSONAreaFeature<AnimalAreaProperties>[] = collection.features.map(
    (feature) => {
      const properties = feature.properties;
      if (properties === null) {
        throw new Error("Cannot assign animals to a territory without properties.");
      }

      const animals = getCantonAnimals(properties.cantonISO, simpleAnimals);

      return {
        ...feature,
        properties: {
          ...properties,
          animals: [...animals],
        },
      };
    },
  );

  return { ...collection, features };
}

function getCantonAnimals(
  cantonISO: string,
  simpleAnimals: boolean,
): readonly AnimalId[] {
  const simpleAnimalsForCanton = cantonAnimalAssignments[cantonISO];
  if (!simpleAnimalsForCanton) {
    throw new Error(`No animal assignment is configured for canton "${cantonISO}".`);
  }

  const animals = simpleAnimals
    ? simpleAnimalsForCanton
    : [...new Set(
        simpleAnimalsForCanton.map((animalId) => {
          const finalAnimalId = finalCantonAnimalBySimpleAnimal[animalId];
          if (!finalAnimalId) {
            throw new Error(
              `No final animal mapping is configured for canton "${cantonISO}".`,
            );
          }
          return finalAnimalId;
        }),
      )];

  for (const animalId of animals) {
    if (!animalRegistry.some((animal) => animal.id === animalId)) {
      throw new Error(`Canton "${cantonISO}" references an unregistered animal.`);
    }
  }

  return animals;
}
