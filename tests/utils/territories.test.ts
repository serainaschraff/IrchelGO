import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isGeoJSONAreaCollection } from "../../src/utils/geolocation";
import {
  assignMapAnimalsToTerritories,
  getTerritoryLocationStatus,
  isMapTerritoryProperties,
  isTerritoryProperties,
} from "../../src/utils/territories";

function loadCombinedMap() {
  const rawMap: unknown = JSON.parse(
    readFileSync(new URL("../../public/data/map.geojson", import.meta.url), "utf8"),
  );
  if (!isGeoJSONAreaCollection(rawMap, isMapTerritoryProperties)) {
    throw new Error("Combined map does not match the territory GeoJSON schema.");
  }
  return rawMap;
}

describe("territory property guards", () => {
  it("accepts valid combined-map properties and rejects malformed values", () => {
    expect(isTerritoryProperties({ fid: 1, area: "park" })).toBe(true);
    expect(isTerritoryProperties(null)).toBe(false);
    expect(isTerritoryProperties({ fid: "1", area: "park" })).toBe(false);
    expect(isTerritoryProperties({ fid: 1, area: "" })).toBe(false);
    expect(isMapTerritoryProperties({
      fid: 1,
      area: "park",
      source: "Irchel",
    })).toBe(true);
    expect(isMapTerritoryProperties({
      fid: 1,
      area: "park",
      source: "Unknown",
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

describe("assignMapAnimalsToTerritories", () => {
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
