import { describe, it, expect, vi } from "vitest";
import { appendRequestIdToServerError, createRefreshCoordinator } from "./api";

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

describe("appendRequestIdToServerError", () => {
  it("appends short requestId reference once and leaves messages unchanged when absent", () => {
    expect(
      appendRequestIdToServerError("Server error", "8f3a1c2d-9999-4444-aaaa-1234567890ab")
    ).toBe("Server error (Ref: 8f3a1c2d-999)");

    // Idempotent if already appended
    expect(
      appendRequestIdToServerError(
        "Server error (Ref: 8f3a1c2d-999)",
        "8f3a1c2d-9999-4444-aaaa-1234567890ab"
      )
    ).toBe("Server error (Ref: 8f3a1c2d-999)");

    expect(appendRequestIdToServerError("Server error", undefined)).toBe("Server error");
  });
});
