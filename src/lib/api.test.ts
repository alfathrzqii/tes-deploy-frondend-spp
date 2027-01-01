import { describe, it, expect, vi } from "vitest";
import { createRefreshCoordinator } from "./api";

describe("createRefreshCoordinator", () => {
  it("deduplicates concurrent refresh calls into a single inflight request", async () => {
    let resolveRefresh!: () => void;
    const refreshFn = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefresh = resolve;
        })
    );

    const runRefresh = createRefreshCoordinator(refreshFn);

    const p1 = runRefresh();
    const p2 = runRefresh();
    const p3 = runRefresh();

    expect(refreshFn).toHaveBeenCalledTimes(1);

    resolveRefresh();
    await Promise.all([p1, p2, p3]);

    // Subsequent call after completion triggers a fresh refresh request
    const p4 = runRefresh();
    expect(refreshFn).toHaveBeenCalledTimes(2);
    resolveRefresh();
    await p4;
  });

  it("clears inflight state when refresh fails so future attempts can retry", async () => {
    const refreshFn = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("refresh expired"))
      .mockResolvedValueOnce(undefined);

    const runRefresh = createRefreshCoordinator(refreshFn);

    await expect(runRefresh()).rejects.toThrow("refresh expired");
    await expect(runRefresh()).resolves.toBeUndefined();
    expect(refreshFn).toHaveBeenCalledTimes(2);
  });
});
