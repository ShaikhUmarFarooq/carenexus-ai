import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { SystemStatus } from "./system-status";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function showStatus(readiness: () => Promise<Response>) {
  const fetcher = vi.fn(async (path: string) => {
    if (path === "/api/v1/health/live") return Response.json({ status: "live" });
    if (path === "/api/v1/health/ready") return readiness();
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", fetcher);
  render(<SystemStatus />, { wrapper: Providers });
  return {
    fetcher,
    region: screen.getByRole("region", { name: "System status" }),
    refresh: screen.getByRole("button", { name: "Refresh status" }),
  };
}

it("keeps refresh disabled and readiness pending until both checks finish", async () => {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  const { region, refresh } = showStatus(() => pending);

  expect(await screen.findByText("Connected")).toBeVisible();
  expect(region).toHaveAttribute("aria-busy", "true");
  expect(region).toHaveTextContent("Checking");
  expect(screen.queryByText("Ready")).not.toBeInTheDocument();
  expect(refresh).toBeDisabled();

  finish(Response.json({ status: "ready" }));
  expect(await screen.findByText("Ready")).toBeVisible();
  expect(region).toHaveAttribute("aria-busy", "false");
  expect(refresh).toBeEnabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("distinguishes a confirmed 503 from an unknown database state", async () => {
  showStatus(async () => Response.json({ status: "unavailable" }, { status: 503 }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
  expect(screen.getByText("Connected")).toBeVisible();
  expect(screen.getByText("Unavailable")).toBeVisible();
  expect(screen.queryByText("Unknown")).not.toBeInTheDocument();
});

it("clears stale success after a network failure and recovers on keyboard refresh", async () => {
  const user = userEvent.setup();
  const readiness = vi.fn().mockResolvedValueOnce(Response.json({ status: "ready" }))
    .mockRejectedValueOnce(new Error("private network detail"))
    .mockResolvedValueOnce(Response.json({ status: "ready" }));
  const { fetcher, region, refresh } = showStatus(readiness);
  expect(await screen.findByText("Ready")).toBeVisible();

  await user.click(refresh);
  expect(await screen.findByText("Unknown")).toBeVisible();
  expect(screen.queryByText("Ready")).not.toBeInTheDocument();
  expect(screen.getByText("Connected")).toBeVisible();
  expect(screen.getByRole("alert")).toBeVisible();
  expect(region).not.toHaveTextContent("private network detail");

  refresh.focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByText("Ready")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(fetcher).toHaveBeenCalledTimes(6);
});
