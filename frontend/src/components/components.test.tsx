import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatPanel } from "./ChatPanel";
import { Header } from "./Header";
import { Heatmap } from "./Heatmap";
import { PositionsTable } from "./PositionsTable";
import { PriceCell } from "./PriceCell";
import { TradeBar } from "./TradeBar";
import { Watchlist } from "./Watchlist";

function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const body = handler(url, init);
    const isErr = body && typeof body === "object" && "__status" in body;
    return {
      ok: !isErr,
      status: isErr ? (body as { __status: number }).__status : 200,
      json: async () => (isErr ? (body as unknown as { body: unknown }).body : body),
    } as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("PriceCell flash", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it("flashes only when timestamp changes and price differs", () => {
    const { rerender } = render(<PriceCell ticker="AAPL" price={100} timestamp={1} />);
    const el = () => screen.getByTestId("price-AAPL");
    expect(el().dataset.flash).toBe("");
    rerender(<PriceCell ticker="AAPL" price={100} timestamp={1} />);
    expect(el().dataset.flash).toBe("");
    rerender(<PriceCell ticker="AAPL" price={101} timestamp={2} />);
    expect(el().dataset.flash).toBe("up");
    expect(el()).toHaveClass("flash-up");
    act(() => void vi.advanceTimersByTime(600));
    expect(el().dataset.flash).toBe("");
    rerender(<PriceCell ticker="AAPL" price={99} timestamp={3} />);
    expect(el().dataset.flash).toBe("down");
    act(() => void vi.advanceTimersByTime(600));
    rerender(<PriceCell ticker="AAPL" price={99} timestamp={4} />);
    expect(el().dataset.flash).toBe("");
  });
});

describe("Watchlist CRUD", () => {
  it("renders rows, adds and removes tickers", async () => {
    const fn = mockFetch((_url, init) => {
      if (init?.method === "POST") return { tickers: [{ ticker: "AAPL" }, { ticker: "PYPL" }] };
      if (init?.method === "DELETE") return { tickers: [] };
      return {};
    });
    const onChanged = vi.fn();
    const prices = {
      AAPL: { ticker: "AAPL", price: 190, previous_price: 189, timestamp: 1, open_price: 180 },
    };
    render(
      <Watchlist
        tickers={["AAPL"]}
        prices={prices}
        history={{}}
        selected={null}
        onSelect={() => {}}
        onChanged={onChanged}
      />,
    );
    expect(screen.getByTestId("watchlist-row-AAPL")).toBeInTheDocument();
    expect(screen.getByTestId("company-AAPL")).toHaveTextContent("Apple Inc.");
    expect(screen.getByTestId("price-AAPL")).toHaveTextContent("$190.00");
    expect(screen.getByTestId("change-AAPL")).toHaveTextContent("+5.56%");
    await userEvent.type(screen.getByTestId("watchlist-add-input"), "pypl");
    await userEvent.click(screen.getByTestId("watchlist-add-btn"));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(["AAPL", "PYPL"]));
    expect(JSON.parse(fn.mock.calls[0][1]?.body as string)).toEqual({ ticker: "PYPL" });
    await userEvent.click(screen.getByTestId("watchlist-remove-AAPL"));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith([]));
    expect(fn.mock.calls[1][0]).toBe("/api/watchlist/AAPL");
  });

  it("selects a row and shows add errors", async () => {
    mockFetch(() => ({ __status: 400, body: { error: "invalid ticker" } }));
    const onSelect = vi.fn();
    render(
      <Watchlist
        tickers={["MSFT"]}
        prices={{}}
        history={{}}
        selected={null}
        onSelect={onSelect}
        onChanged={() => {}}
      />,
    );
    await userEvent.click(screen.getByTestId("watchlist-row-MSFT"));
    expect(onSelect).toHaveBeenCalledWith("MSFT");
    await userEvent.type(screen.getByTestId("watchlist-add-input"), "x1");
    await userEvent.click(screen.getByTestId("watchlist-add-btn"));
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid ticker");
  });
});

describe("Header", () => {
  it("shows totals and connection status", () => {
    render(<Header total={10500} cash={9000} status="connecting" />);
    expect(screen.getByTestId("total-value")).toHaveTextContent("$10,500.00");
    expect(screen.getByTestId("cash-balance")).toHaveTextContent("$9,000.00");
    expect(screen.getByTestId("conn-status").dataset.status).toBe("connecting");
  });
});

describe("Positions and heatmap", () => {
  const pos = [
    {
      ticker: "AAPL",
      quantity: 2,
      avg_cost: 100,
      current_price: 110,
      market_value: 220,
      unrealized_pnl: 20,
      unrealized_pnl_percent: 10,
    },
    {
      ticker: "TSLA",
      quantity: 1,
      avg_cost: 200,
      current_price: 180,
      market_value: 180,
      unrealized_pnl: -20,
      unrealized_pnl_percent: -10,
    },
  ];
  it("renders rows", () => {
    render(<PositionsTable positions={pos} />);
    expect(screen.getByTestId("positions-row-AAPL")).toHaveTextContent("+10.00%");
    expect(screen.getByTestId("positions-row-TSLA")).toHaveTextContent("-10.00%");
  });
  it("shows empty states", () => {
    render(
      <>
        <PositionsTable positions={[]} />
        <Heatmap positions={[]} />
      </>,
    );
    expect(screen.getAllByText("No positions yet")).toHaveLength(2);
  });
  it("heatmap cells colored by P&L", () => {
    render(<Heatmap positions={pos} />);
    expect(screen.getByTestId("heatmap-cell-AAPL").dataset.pnl).toBe("profit");
    expect(screen.getByTestId("heatmap-cell-TSLA").dataset.pnl).toBe("loss");
  });
  it("tapping a tile selects it and shows the detail strip", async () => {
    const onSelect = vi.fn();
    render(<Heatmap positions={pos} onSelect={onSelect} />);
    expect(screen.getByTestId("heatmap-detail")).toHaveTextContent("Tap a tile");
    await userEvent.click(screen.getByTestId("heatmap-cell-TSLA"));
    expect(onSelect).toHaveBeenCalledWith("TSLA");
    const detail = screen.getByTestId("heatmap-detail");
    expect(detail).toHaveTextContent("TSLA");
    expect(detail).toHaveTextContent("45.0%");
    expect(detail).toHaveTextContent("-10.00%");
  });
});

describe("TradeBar", () => {
  it("submits a buy and reports errors", async () => {
    let fail = false;
    const fn = mockFetch(() =>
      fail
        ? { __status: 400, body: { error: "insufficient cash" } }
        : { trade: {}, cash_balance: 1, position: null },
    );
    const onTraded = vi.fn();
    render(<TradeBar onTraded={onTraded} />);
    await userEvent.type(screen.getByTestId("trade-ticker"), "aapl");
    await userEvent.type(screen.getByTestId("trade-quantity"), "5");
    await userEvent.click(screen.getByTestId("trade-buy"));
    await waitFor(() => expect(onTraded).toHaveBeenCalled());
    expect(JSON.parse(fn.mock.calls[0][1]?.body as string)).toEqual({
      ticker: "AAPL",
      quantity: 5,
      side: "buy",
    });
    fail = true;
    await userEvent.type(screen.getByTestId("trade-quantity"), "5");
    await userEvent.click(screen.getByTestId("trade-sell"));
    expect(await screen.findByRole("alert")).toHaveTextContent("insufficient cash");
  });
});

describe("ChatPanel", () => {
  it("loads history, shows loading, renders ok and failed actions", async () => {
    let resolveChat: (v: unknown) => void = () => {};
    const chatPromise = new Promise((r) => {
      resolveChat = r;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/chat/history")
          return {
            ok: true,
            status: 200,
            json: async () => ({
              messages: [{ role: "assistant", content: "Welcome back", actions: null }],
            }),
          };
        return { ok: true, status: 200, json: async () => chatPromise };
      }),
    );
    const onActions = vi.fn();
    render(<ChatPanel onActions={onActions} />);
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("chat-input"), "buy aapl");
    await userEvent.click(screen.getByTestId("chat-send"));
    expect(screen.getByTestId("chat-loading")).toBeInTheDocument();
    await act(async () => {
      resolveChat({
        message: "Trying",
        actions: [
          { type: "trade", ticker: "AAPL", side: "buy", quantity: 1, price: 190, status: "ok" },
          {
            type: "trade",
            ticker: "TSLA",
            side: "buy",
            quantity: 999,
            status: "error",
            error: "insufficient cash",
          },
        ],
      });
    });
    await waitFor(() => expect(screen.queryByTestId("chat-loading")).toBeNull());
    const actions = screen.getAllByTestId("chat-action");
    expect(actions[0]).toHaveTextContent("Bought 1 AAPL @ $190.00");
    expect(actions[0].dataset.status).toBe("ok");
    expect(actions[1]).toHaveTextContent("insufficient cash");
    expect(actions[1]).toHaveClass("text-down");
    expect(screen.getAllByTestId("chat-message")).toHaveLength(3);
    expect(onActions).toHaveBeenCalled();
  });
});
