"use client";

import {
  AreaSeries,
  BaselineSeries,
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  LineStyle,
  type MouseEventParams,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Point } from "@/lib/types";

export interface HoverPoint {
  time: number;
  value: number;
}

interface Props {
  data: Point[];
  baseline?: number;
  onHover?: (p: HoverPoint | null) => void;
  color?: string;
  mini?: boolean;
  className?: string;
}

export function LineChart({
  data,
  color = "#209dd7",
  mini = false,
  baseline,
  onHover,
  className,
}: Props) {
  const hoverRef = useRef(onHover);
  hoverRef.current = onHover;
  const useBaseline = baseline !== undefined;
  const baselineRef = useRef(baseline);
  baselineRef.current = baseline;
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area" | "Baseline"> | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8b949e",
        fontSize: 11,
        fontFamily: "ui-monospace, SF Mono, Consolas, monospace",
        attributionLogo: false,
      },
      grid: mini
        ? { vertLines: { visible: false }, horzLines: { visible: false } }
        : {
            vertLines: { color: "rgba(48,54,61,0.35)", style: LineStyle.Dotted },
            horzLines: { color: "rgba(48,54,61,0.5)", style: LineStyle.Dotted },
          },
      rightPriceScale: {
        visible: !mini,
        borderColor: "#262d38",
        scaleMargins: { top: 0.12, bottom: 0.08 },
      },
      leftPriceScale: { visible: false },
      timeScale: {
        visible: !mini,
        borderColor: "#262d38",
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 2,
      },
      crosshair: mini
        ? { vertLine: { visible: false }, horzLine: { visible: false } }
        : {
            mode: CrosshairMode.Normal,
            vertLine: {
              color: "rgba(139,148,158,0.55)",
              style: LineStyle.Dashed,
              labelBackgroundColor: "#209dd7",
            },
            horzLine: {
              color: "rgba(139,148,158,0.55)",
              style: LineStyle.Dashed,
              labelBackgroundColor: "#209dd7",
            },
          },
      handleScroll: !mini,
      handleScale: !mini,
    });
    const series: ISeriesApi<"Area" | "Baseline"> = useBaseline
      ? chart.addSeries(BaselineSeries, {
          baseValue: { type: "price", price: baselineRef.current ?? 0 },
          topLineColor: "#089981",
          bottomLineColor: "#f23645",
          topFillColor1: "rgba(8,153,129,0.32)",
          topFillColor2: "rgba(8,153,129,0.02)",
          bottomFillColor1: "rgba(242,54,69,0.02)",
          bottomFillColor2: "rgba(242,54,69,0.32)",
          lineWidth: 2,
          priceLineStyle: LineStyle.Dotted,
          crosshairMarkerRadius: 4,
          crosshairMarkerBorderColor: "#0d1117",
        })
      : chart.addSeries(AreaSeries, {
          lineColor: color,
          topColor: `${color}66`,
          bottomColor: `${color}00`,
          lineWidth: mini ? 1 : 2,
          priceLineVisible: !mini,
          priceLineColor: color,
          priceLineStyle: LineStyle.Dotted,
          lastValueVisible: !mini,
          crosshairMarkerVisible: !mini,
          crosshairMarkerRadius: 4,
          crosshairMarkerBorderColor: "#0d1117",
          crosshairMarkerBackgroundColor: color,
        });
    const onMove = (param: MouseEventParams) => {
      const d = param.seriesData.get(series) as { value?: number } | undefined;
      if (param.time === undefined || !d || d.value === undefined) hoverRef.current?.(null);
      else hoverRef.current?.({ time: param.time as number, value: d.value });
    };
    if (!mini) chart.subscribeCrosshairMove(onMove);
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      if (!mini) chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [mini, color, useBaseline]);

  useEffect(() => {
    if (baseline === undefined) return;
    seriesRef.current?.applyOptions({ baseValue: { type: "price", price: baseline } });
  }, [baseline]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-apply data after chart is recreated
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    series.setData(data.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    chartRef.current?.timeScale().fitContent();
  }, [data, mini, color, useBaseline]);

  return <div ref={ref} className={className} />;
}
