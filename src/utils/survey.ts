import type { TerritorySource } from "./territories";

export type SurveyARMode = "WebXR" | "8thWall";
export type SurveyArea = "Irchel" | "Bulach" | "CH" | "DE";

export type SurveySession = {
  arMode: SurveyARMode;
  areas: SurveyArea[];
  overall: number;
  unique: number;
};

export function getSurveyAreaForSource(source: TerritorySource): SurveyArea {
  switch (source) {
    case "Irchel":
      return "Irchel";
    case "Bülach":
      return "Bulach";
    case "Switzerland":
      return "CH";
    case "Germany":
      return "DE";
  }
}

export function buildSurveyUrl(session: SurveySession): string {
  const url = new URL("https://www.uzh.ch/zi/cl/surveys/index.php/799433");
  url.searchParams.set("lang", "en");
  url.searchParams.set("AR", session.arMode);
  url.searchParams.set("Area", session.areas.join("-"));
  url.searchParams.set("No_1", String(session.overall));
  url.searchParams.set("No_2", String(session.unique));
  return url.toString();
}
