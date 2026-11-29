// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LocationNotFound from "../../src/components/LocationNotFound";

describe("LocationNotFound", () => {
  it("shows the location warning and an accessible crossed-out location icon", () => {
    render(<LocationNotFound />);

    expect(
      screen.getByRole("region", { name: "Location access is unavailable" }),
    ).toBeTruthy();
    expect(screen.getByText("Location not found!")).toBeTruthy();
    expect(
      screen.getByText("Allow location access for the full experience."),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: "Location access unavailable" })).toBeTruthy();
  });

  it("offers a retry action when location access is denied", () => {
    const onRetryLocation = vi.fn();
    render(<LocationNotFound onRetryLocation={onRetryLocation} />);

    fireEvent.click(screen.getByRole("button", { name: "Request location access again" }));
    expect(onRetryLocation).toHaveBeenCalledOnce();
  });

  it("shows a camera-specific retry action when camera access is denied", () => {
    const onRetryCamera = vi.fn();
    render(
      <LocationNotFound
        locationDenied={false}
        cameraDenied
        onRetryCamera={onRetryCamera}
      />,
    );

    expect(screen.getByText("Camera access not found!")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Request camera access again" }));
    expect(onRetryCamera).toHaveBeenCalledOnce();
  });
});
