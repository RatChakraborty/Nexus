import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RobotFace } from "@/components/nexus/RobotFace";
import type { AvatarState } from "@/lib/store";

const STATES: AvatarState[] = ["dormant", "idle", "listening", "thinking", "speaking", "happy", "curious", "error"];

describe("RobotFace", () => {
  it.each(STATES)("renders the %s state with an accessible label", (state) => {
    const { container } = render(<RobotFace state={state} level={0.5} />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("data-state")).toBe(state);
    expect(svg.getAttribute("aria-label")).toMatch(/^NEXUS robot, /);
  });
  it("opens the mouth with speech level only while speaking", () => {
    const quiet = render(<RobotFace state="speaking" level={0} />).container.querySelector("ellipse[cx='100'][cy='132']")!;
    const loud = render(<RobotFace state="speaking" level={1} />).container.querySelector("ellipse[cx='100'][cy='132']")!;
    expect(Number(loud.getAttribute("ry"))).toBeGreaterThan(Number(quiet.getAttribute("ry")));
    expect(render(<RobotFace state="idle" level={1} />).container.querySelector("ellipse[cy='132']")).toBeNull();
  });
  it("can be decorative", () => {
    const svg = render(<RobotFace state="idle" decorative />).container.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("role")).toBeNull();
  });
});
