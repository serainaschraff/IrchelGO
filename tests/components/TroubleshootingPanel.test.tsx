// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TroubleshootingPanel from "../../src/components/TroubleshootingPanel";

afterEach(cleanup);

const commonProps = {
  open: true,
  planeUseStatus: "confirmed" as const,
  locationStatus: "Location acquired.",
  onRetryLocation: vi.fn(),
  cameraAccessStatus: "Camera access is available.",
  onRetryCamera: vi.fn(),
  currentAnimalId: "final-fox" as const,
  previousEncounters: ["final-hedgehog"] as const,
  xrError: null,
  moveOnDistanceMeters: 10,
};

describe("TroubleshootingPanel", () => {
  it("shows runtime, placement, and encounter details when open", () => {
    render(
      <TroubleshootingPanel
        {...commonProps}
        experienceMode="webxr"
      />,
    );

    expect(screen.getByText("WebXR is being used.")).toBeTruthy();
    expect(screen.getByText("A confirmed surface is being used.")).toBeTruthy();
    expect(screen.getByText("Fox")).toBeTruthy();
    expect(screen.getByText("Hedgehog")).toBeTruthy();
    expect(screen.queryByText("8th Wall license")).toBeNull();
    expect(
      screen.queryByText("AR starts after you tap Start Game."),
    ).toBeNull();
  });

  it("shows the 8th Wall license only when that runtime is active", () => {
    render(
      <TroubleshootingPanel
        {...commonProps}
        experienceMode="eightwall"
      />,
    );

    expect(screen.getByText("8th Wall is being used.")).toBeTruthy();
    expect(screen.getByText("8th Wall license")).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: "8th Wall XR Engine by Niantic Spatial — license and warranty disclaimer",
      }),
    ).toBeTruthy();
  });

  it("does not render a closed panel", () => {
    render(
      <TroubleshootingPanel
        {...commonProps}
        open={false}
        experienceMode="idle"
      />,
    );

    expect(
      screen.queryByRole("region", { name: "Troubleshooting information" }),
    ).toBeNull();
  });
});
