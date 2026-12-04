import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { animalRegistry } from "../../src/utils/animals";
import { isGeoJSONAreaCollection } from "../../src/utils/geolocation";
import {
  assignAreaAnimalsToTerritories,
  assignMapAnimalsToTerritories,
  assignIrchelAnimalsToTerritories,
  assignAnimalsToCantonTerritories,
  getTerritoryLocationStatus,
  isAreaNameTerritoryProperties,
  isCantonTerritoryProperties,
  isMapTerritoryProperties,
  isTerritoryProperties,
  type CantonTerritoryProperties,
  type TerritoryProperties,
} from "../../src/utils/territories";
import type { GeoJSONAreaCollection } from "../../src/utils/geolocation";

const irchelSource: GeoJSONAreaCollection<TerritoryProperties> = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { fid: 4, area: "park" },
      geometry: {
        type: "Polygon",
        coordinates: [[[8, 47], [8.1, 47], [8.1, 47.1], [8, 47.1], [8, 47]]],
      },
    },
    {
      type: "Feature",
      properties: { fid: 5, area: "tram-path" },
      geometry: null,
    },
  ],
};

const cantonSource: GeoJSONAreaCollection<CantonTerritoryProperties> = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        areaId: "canton-zh",
        areaName: "Canton Zürich",
        cantonISO: "CH-ZH",
        canton: "Zürich",
      },
      geometry: null,
    },
    {
      type: "Feature",
      properties: {
        areaId: "canton-be",
        areaName: "Canton Bern",
        cantonISO: "CH-BE",
        canton: "Bern",
      },
      geometry: null,
    },
  ],
};

describe("territory property guards", () => {
  it("accepts valid area-based and canton territory properties and rejects malformed values", () => {
    expect(isTerritoryProperties({ fid: 1, area: "park" })).toBe(true);
    expect(isAreaNameTerritoryProperties({ fid: 1, area: "park" })).toBe(true);
    expect(isTerritoryProperties(null)).toBe(false);
    expect(isTerritoryProperties({ fid: "1", area: "park" })).toBe(false);
    expect(isTerritoryProperties({ fid: 1, area: "" })).toBe(false);
    expect(isCantonTerritoryProperties({
      areaId: "canton-zh",
      areaName: "Canton Zürich",
      cantonISO: "CH-ZH",
    })).toBe(true);
    expect(isCantonTerritoryProperties({
      areaId: "canton-zh",
      areaName: "Canton Zürich",
    })).toBe(false);
  });
});

describe("getTerritoryLocationStatus", () => {
  it("uses grammatical names for country, canton, and local area locations", () => {
    expect(getTerritoryLocationStatus("Germany", "Germany", 4.7)).toBe(
      "Location acquired (±5 m). You are in Germany.",
    );
    expect(getTerritoryLocationStatus("Zurich", "Switzerland", 8)).toBe(
      "Location acquired (±8 m). You are in the Canton of Zurich.",
    );
    expect(getTerritoryLocationStatus("park", "Irchel", 3)).toBe(
      "Location acquired (±3 m). You are in the park area.",
    );
    expect(getTerritoryLocationStatus("goats", "Bülach", 2)).toBe(
      "Location acquired (±2 m). You are in the goats area.",
    );
  });
});

describe("assignAreaAnimalsToTerritories", () => {
  it("supports generic territory maps that use area names instead of canton identifiers", () => {
    const assigned = assignAreaAnimalsToTerritories(irchelSource);

    expect(assigned.features[0]?.properties).toMatchObject({
      areaId: "park-4",
      areaName: "park",
      animals: ["final-hedgehog", "final-badger"],
    });
  });

  it("uses procedural area assignments only when simple mode is enabled", () => {
    const assigned = assignAreaAnimalsToTerritories(irchelSource, true);

    expect(assigned.features[0]?.properties?.animals).toEqual([
      "ember-fox",
      "frost-fox",
      "bramble-hedgehog",
      "moonlit-hedgehog",
    ]);
  });
});

describe("assignMapAnimalsToTerritories", () => {
  function loadCombinedMap() {
    const rawMap: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/map.geojson", import.meta.url), "utf8"),
    );
    if (!isGeoJSONAreaCollection(rawMap, isMapTerritoryProperties)) {
      throw new Error("Combined map does not match the territory GeoJSON schema.");
    }
    return rawMap;
  }

  it("uses area assignments for Irchel and Bülach and random final animals for Germany and Switzerland", () => {
    const assigned = assignMapAnimalsToTerritories(loadCombinedMap());
    const features = assigned.features;
    const irchelPark = features.find(
      (feature) => feature.properties?.source === "Irchel" &&
        feature.properties.area === "park",
    );
    const buliPark = features.find(
      (feature) => feature.properties?.source === "Bülach" &&
        feature.properties.area === "park",
    );
    expect(irchelPark?.properties?.animals).toEqual([
      "final-hedgehog",
      "final-badger",
    ]);
    expect(buliPark?.properties?.animals).toEqual([
      "final-hedgehog",
      "final-badger",
    ]);

    const germanyFeatures = features.filter(
      (feature) => feature.properties?.source === "Germany",
    );
    const switzerlandFeatures = features.filter(
      (feature) => feature.properties?.source === "Switzerland",
    );
    expect(germanyFeatures).toHaveLength(22);
    expect(switzerlandFeatures).toHaveLength(26);
    expect(germanyFeatures[0]?.properties?.animals).toEqual(
      switzerlandFeatures[0]?.properties?.animals,
    );
    expect(germanyFeatures[0]?.properties?.animals?.length).toBeGreaterThan(1);
    expect(germanyFeatures.every((feature) =>
      feature.properties?.animals?.every((animalId) => animalId.startsWith("final-")),
    )).toBe(true);
    expect(switzerlandFeatures.every((feature) =>
      feature.properties?.animals?.every((animalId) => animalId.startsWith("final-")),
    )).toBe(true);
  });

  it("uses all simple animals for random-source territories and canton assignments for Swiss areas", () => {
    const assigned = assignMapAnimalsToTerritories(loadCombinedMap(), true);
    const germanyFeatures = assigned.features.filter(
      (feature) => feature.properties?.source === "Germany",
    );
    const switzerlandFeatures = assigned.features.filter(
      (feature) => feature.properties?.source === "Switzerland",
    );
    const simpleRandomPool = germanyFeatures[0]?.properties?.animals;

    expect(simpleRandomPool?.length).toBeGreaterThan(1);
    expect(simpleRandomPool?.every((animalId) => !animalId.startsWith("final-"))).toBe(true);
    expect(switzerlandFeatures.every((feature) =>
      feature.properties?.animals?.every((animalId) => !animalId.startsWith("final-")),
    )).toBe(true);
    expect(switzerlandFeatures.find((feature) =>
      feature.properties?.area === "Zurich",
    )?.properties?.animals).toEqual(["ember-fox", "frost-fox"]);
    expect(switzerlandFeatures.find((feature) =>
      feature.properties?.area === "Geneva",
    )?.properties?.animals).toEqual(["golden-eagle", "snowpeak-eagle"]);
  });

  it("produces unique territory IDs across all source files", () => {
    const assigned = assignMapAnimalsToTerritories(loadCombinedMap());
    const territoryIds = assigned.features.map((feature) =>
      feature.properties?.areaId,
    );
    expect(new Set(territoryIds).size).toBe(territoryIds.length);
  });
});

describe("assignIrchelAnimalsToTerritories", () => {
  it("keeps the source map free of assignments and applies the specified pair to each area", () => {
    const rawMap: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/irchel.geojson", import.meta.url), "utf8"),
    );
    if (!isGeoJSONAreaCollection(rawMap, isTerritoryProperties)) {
      throw new Error("Irchel map does not match the territory GeoJSON schema.");
    }

    const assigned = assignIrchelAnimalsToTerritories(rawMap);
    const expected: Record<string, string[]> = {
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

    expect(assigned.features).toHaveLength(13);
    expect(assigned.features.flatMap((feature) => feature.properties?.animals ?? []).every(
      (animalId) => animalId.startsWith("final-"),
    )).toBe(true);
    expect(rawMap.features.every((feature) => !("animals" in (feature.properties ?? {})))).toBe(
      true,
    );
    for (const feature of assigned.features) {
      const area = feature.properties?.area;
      expect(feature.properties?.animals).toEqual(expected[area ?? ""]);
    }
  });

  it("uses the documented procedural roster only when simple mode is enabled", () => {
    const rawMap: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/irchel.geojson", import.meta.url), "utf8"),
    );
    if (!isGeoJSONAreaCollection(rawMap, isTerritoryProperties)) {
      throw new Error("Irchel map does not match the territory GeoJSON schema.");
    }

    const assigned = assignIrchelAnimalsToTerritories(rawMap, true);
    expect(assigned.features.find((feature) => feature.properties?.area === "park")
      ?.properties?.animals).toEqual([
      "ember-fox",
      "frost-fox",
      "bramble-hedgehog",
      "moonlit-hedgehog",
    ]);
  });

  it("preserves source feature properties and creates territory labels", () => {
    const assigned = assignIrchelAnimalsToTerritories(irchelSource);

    expect(assigned.features[0]?.properties).toMatchObject({
      fid: 4,
      area: "park",
      areaId: "park-4",
      areaName: "park",
      animals: ["final-hedgehog", "final-badger"],
    });
    expect(irchelSource.features[0]?.properties).toEqual({ fid: 4, area: "park" });
  });

  it("rejects areas without a configured animal pair", () => {
    const unknownArea: GeoJSONAreaCollection<TerritoryProperties> = {
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        properties: { fid: 9, area: "unknown" },
        geometry: null,
      }],
    };

    expect(() => assignIrchelAnimalsToTerritories(unknownArea)).toThrow(
      'No animal assignment is configured for territory "unknown".',
    );
  });
});

describe("assignAnimalsToCantonTerritories", () => {
  it("keeps canton assignments outside GeoJSON and preserves each canton species assignment", () => {
    const rawMap: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/animal-areas.geojson", import.meta.url), "utf8"),
    );
    if (!isGeoJSONAreaCollection(rawMap, isCantonTerritoryProperties)) {
      throw new Error("Canton map does not match the territory GeoJSON schema.");
    }

    const assigned = assignAnimalsToCantonTerritories(rawMap, true);
    const expected: Record<string, string[]> = {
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

    expect(assigned.features).toHaveLength(26);
    expect(rawMap.features.every((feature) => !("animals" in (feature.properties ?? {})))).toBe(
      true,
    );
    for (const feature of assigned.features) {
      const cantonISO = feature.properties?.cantonISO;
      const animals = feature.properties?.animals;
      expect(animals).toEqual(expected[cantonISO ?? ""]);
      expect(animals?.every((id) => animalRegistry.some((animal) => animal.id === id))).toBe(true);
    }
  });

  it("uses final models for canton gameplay unless simple mode is enabled", () => {
    const rawMap: unknown = JSON.parse(
      readFileSync(new URL("../../public/data/animal-areas.geojson", import.meta.url), "utf8"),
    );
    if (!isGeoJSONAreaCollection(rawMap, isCantonTerritoryProperties)) {
      throw new Error("Canton map does not match the territory GeoJSON schema.");
    }
    const assigned = assignAnimalsToCantonTerritories(rawMap);

    expect(assigned.features).toHaveLength(26);
    for (const feature of assigned.features) {
      expect(feature.properties?.animals?.length).toBeGreaterThan(0);
      expect(feature.properties?.animals?.every((id) => id.startsWith("final-"))).toBe(true);
    }
  });

  it("preserves canton properties and adds its defined animal variants", () => {
    const assigned = assignAnimalsToCantonTerritories(cantonSource);

    expect(assigned.features).toHaveLength(cantonSource.features.length);
    expect(assigned.features[0]?.properties).toMatchObject({
      areaId: "canton-zh",
      areaName: "Canton Zürich",
      cantonISO: "CH-ZH",
      animals: ["final-fox"],
    });
    expect(cantonSource.features[0]?.properties).not.toHaveProperty("animals");
  });

  it("rejects unknown cantons and missing properties", () => {
    const missingProperties: GeoJSONAreaCollection<CantonTerritoryProperties> = {
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: null, geometry: null }],
    };
    expect(() => assignAnimalsToCantonTerritories(missingProperties)).toThrow(
      "Cannot assign animals to a territory without properties.",
    );

    const unknownCanton: GeoJSONAreaCollection<CantonTerritoryProperties> = {
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        properties: {
          areaId: "canton-xx",
          areaName: "Unknown",
          cantonISO: "CH-XX",
        },
        geometry: null,
      }],
    };
    expect(() => assignAnimalsToCantonTerritories(unknownCanton)).toThrow(
      'No animal assignment is configured for canton "CH-XX".',
    );
  });
});
