import defaults from "@/charts/defaults";
import { getTriangleVertices } from "@/charts/helpers";
import { PointShape } from "@/charts/types";
import { PlotPoint, ScaleFunction } from "@/types/charts";
import { FunctionComponent, useEffect, useState } from "react";

type Props = {
  data: Array<PlotPoint>;
  width: number;
  height: number;
  xScale: ScaleFunction;
  yScale: ScaleFunction;
  onLoadedCallback?: () => void;
  label?: string;
  shape?: PointShape;
};

const CanvasPoints: FunctionComponent<Props> = ({
  data,
  width,
  height,
  xScale,
  yScale,
  onLoadedCallback,
  shape,
}) => {
  const [pointCount, setPointCount] = useState<number>();
  const [drawnShape, setDrawnShape] = useState<PointShape>();
  const [renderedPoints, setRenderedPoints] = useState<string>();

  useEffect(() => {
    return () => {
      if (renderedPoints) {
        URL.revokeObjectURL(renderedPoints);
      }
    };
  }, []);

  if (data.length === 0) return null;

  const drawPoint = (point: PlotPoint, context: CanvasRenderingContext2D) => {
    const { stroke, fill, radius, x, y } = {
      ...defaults.canvasPoint,
      ...point,
    };

    const cx = xScale(x);
    const cy = yScale(y);

    const r = radius || 6;

    context.beginPath();
    if (shape === "triangle") {
      getTriangleVertices(r).forEach(([vx, vy], i) =>
        i === 0
          ? context.moveTo(cx + vx, cy + vy)
          : context.lineTo(cx + vx, cy + vy)
      );
    } else {
      context.arc(cx, cy, r, 0, 2 * Math.PI);
    }
    context.closePath();

    context.fillStyle = fill;
    context.strokeStyle = stroke;
    context.fill();
    context.stroke();
  };

  const setupCanvas = (canvas: HTMLCanvasElement) => {
    const dpr = window?.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const context = canvas.getContext("2d");

    if (context) {
      context.scale(dpr, dpr);

      return context;
    }
  };

  if (pointCount !== data.length || drawnShape !== shape) {
    if (renderedPoints) {
      URL.revokeObjectURL(renderedPoints);
    }

    const canvas = document?.createElement("canvas");
    const context = setupCanvas(canvas);

    if (context) {
      context.clearRect(0, 0, width, height);
      context.lineWidth = 1;

      data.forEach((point) => drawPoint(point, context));

      canvas.toBlob((blob) => {
        if (blob) {
          setRenderedPoints(URL.createObjectURL(blob));
          setPointCount(data.length);
          setDrawnShape(shape);
          onLoadedCallback && onLoadedCallback();
        }
      });
    }
  }

  return <image href={renderedPoints} x={0} y={0} {...{ width, height }} />;
};

CanvasPoints.displayName = "Charts.Canvas.Points";

export default CanvasPoints;
