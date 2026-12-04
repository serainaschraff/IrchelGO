import { describe, expect, it } from "vitest";
import {
  buildSurveyUrl,
  getSurveyAreaForSource,
  type SurveySession,
} from "../../src/utils/survey";

describe("getSurveyAreaForSource", () => {
  it.each([
    ["Irchel", "Irchel"],
    ["Bülach", "Bulach"],
    ["Switzerland", "CH"],
    ["Germany", "DE"],
  ] as const)("maps %s to the survey area %s", (source, area) => {
    expect(getSurveyAreaForSource(source)).toBe(area);
  });
});

describe("buildSurveyUrl", () => {
  it("includes AR mode and unique session areas in order", () => {
    const session: SurveySession = {
      arMode: "WebXR",
      areas: ["Irchel", "CH", "DE"],
      overall: 7,
      unique: 4,
    };

    const url = new URL(buildSurveyUrl(session));
    expect(url.origin).toBe("https://www.uzh.ch");
    expect(url.pathname).toBe("/zi/cl/surveys/index.php/799433");
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("AR")).toBe("WebXR");
    expect(url.searchParams.get("Area")).toBe("Irchel-CH-DE");
    expect(url.searchParams.get("No_1")).toBe("7");
    expect(url.searchParams.get("No_2")).toBe("4");
  });

  it("supports 8th Wall and sessions with no confirmed animal placements", () => {
    const url = new URL(buildSurveyUrl({
      arMode: "8thWall",
      areas: [],
      overall: 0,
      unique: 0,
    }));
    expect(url.searchParams.get("AR")).toBe("8thWall");
    expect(url.searchParams.get("Area")).toBe("");
    expect(url.searchParams.get("No_1")).toBe("0");
    expect(url.searchParams.get("No_2")).toBe("0");
  });
});
