// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DebugPanel from "../../src/components/DebugPanel";

afterEach(cleanup);

describe("DebugPanel", () => {
  it("shows app diagnostics, available flags, and idle sensor checks", () => {
    render(
      <DebugPanel
        experienceMode="idle"
        forceEightWallEnabled={false}
        xrSupported={true}
        xrError={null}
        events={[]}
        locationStatus="Waiting for GPS."
        onRecordDebugEvent={vi.fn()}
      />,
    );

    expect(
      screen.getByText("AR path: WebXR primary available; 8th Wall fallback available."),
    ).toBeTruthy();
    expect(screen.getByText("Waiting for GPS.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Check motion sensor access" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show flags" }));
    expect(screen.getByText("?simple=1")).toBeTruthy();
  });
});
