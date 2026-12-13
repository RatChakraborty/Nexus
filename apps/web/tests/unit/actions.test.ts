import { beforeEach, describe, expect, it, vi } from "vitest";
import { _resetDispatchForTests, dispatchActions } from "@/lib/actions/dispatch";
import { validateAction } from "@/lib/actions/validate";
import { useNexus } from "@/lib/store";

const env = (id: string, action: unknown) => ({ id, action });
const ctx = { pathname: "/", demoMounted: false };

describe("validateAction", () => {
  it("accepts a known project", () => {
    expect(validateAction(env("abc123", { type: "open_project", slug: "nautilus" }), ctx).ok).toBe(true);
  });
  it("rejects unknown projects, unknown actions, external routes and extra fields", () => {
    expect(validateAction(env("abc123", { type: "open_project", slug: "made-up" }), ctx).ok).toBe(false);
    expect(validateAction(env("abc123", { type: "send_email", to: "x" }), ctx).ok).toBe(false);
    expect(validateAction(env("abc123", { type: "navigate", route: "https://evil.example" }), ctx).ok).toBe(false);
    expect(validateAction(env("abc123", { type: "navigate", route: "/work", extra: 1 }), ctx).ok).toBe(false);
    expect(validateAction(env("x", { type: "open_resume" }), ctx).ok).toBe(false); // id too short
  });
  it("accepts known résumé tracks only", () => {
    expect(validateAction(env("abc123", { type: "open_resume", track: "research" }), ctx).ok).toBe(true);
    expect(validateAction(env("abc123", { type: "open_resume", track: "marketing" }), ctx).ok).toBe(false);
  });
  it("rejects highlight outside a project page and demo actions without the demo", () => {
    expect(validateAction(env("abc123", { type: "highlight_section", section: "results" }), ctx).ok).toBe(false);
    expect(validateAction(env("abc123", { type: "run_demo", demo: "stochastic-simulation" }), ctx).ok).toBe(false);
  });
  it("rejects out-of-range demo parameters", () => {
    const r = validateAction(env("abc123", { type: "configure_demo", demo: "stochastic-simulation", params: { sigma: 9 } }), { pathname: "/work/stochastic-inference-engine", demoMounted: true });
    expect(r.ok).toBe(false);
  });
});

describe("dispatchActions", () => {
  beforeEach(() => {
    _resetDispatchForTests();
    useNexus.getState().reset();
    useNexus.setState({ navSeq: 0, demoMounted: false });
  });

  it("navigates to a validated project and allows chained demo configuration", () => {
    const push = vi.fn();
    const results = dispatchActions(
      [
        env("a00001", { type: "open_project", slug: "stochastic-inference-engine" }),
        env("a00002", { type: "configure_demo", demo: "stochastic-simulation", params: { model: "merton" } }),
        env("a00003", { type: "highlight_section", section: "demo" }),
      ],
      { router: { push }, pathname: "/", navSeqAtRequest: 0 },
    );
    expect(push).toHaveBeenCalledWith("/work/stochastic-inference-engine");
    expect(results.every((r) => r.ok)).toBe(true);
    expect(useNexus.getState().demoConfig).toEqual({ model: "merton" });
  });

  it("opens a role-specific résumé", () => {
    const push = vi.fn();
    dispatchActions([env("e00001", { type: "open_resume", track: "swe" })], { router: { push }, pathname: "/", navSeqAtRequest: 0 });
    expect(push).toHaveBeenCalledWith("/resume/swe");
  });

  it("cancels navigation when the visitor navigated after asking", () => {
    const push = vi.fn();
    useNexus.setState({ navSeq: 3 });
    const results = dispatchActions([env("b00001", { type: "navigate", route: "/about" })], { router: { push }, pathname: "/work", navSeqAtRequest: 2 });
    expect(push).not.toHaveBeenCalled();
    expect(results[0]).toMatchObject({ ok: false, detail: expect.stringContaining("manually") });
  });

  it("ignores duplicate action ids", () => {
    const push = vi.fn();
    const opts = { router: { push }, pathname: "/", navSeqAtRequest: 0 };
    dispatchActions([env("c00001", { type: "navigate", route: "/about" })], opts);
    const second = dispatchActions([env("c00001", { type: "navigate", route: "/about" })], opts);
    expect(push).toHaveBeenCalledTimes(1);
    expect(second[0].ok).toBe(false);
  });

  it("never runs the demo, only offers a button", () => {
    useNexus.setState({ demoMounted: true });
    const id = useNexus.getState().push({ role: "assistant", text: "x" });
    const before = useNexus.getState().runRequest;
    dispatchActions([env("d00001", { type: "run_demo", demo: "stochastic-simulation" })], { router: { push: vi.fn() }, pathname: "/work/stochastic-inference-engine", navSeqAtRequest: 0, entryId: id });
    expect(useNexus.getState().runRequest).toBe(before);
    expect(useNexus.getState().transcript.find((t) => t.id === id)?.runOffer).toBe(true);
  });
});
