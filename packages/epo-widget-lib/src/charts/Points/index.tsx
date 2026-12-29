import { FunctionComponent, HTMLProps, useEffect } from "react";
import { PlotPoint, ScaleFunction } from "@/types/charts";
import ErrorBar from "./ErrorBar";
import defaults from "../defaults";
import { getTriangleVertices } from "../helpers";
import { PointShape } from "../types";

export interface PointsProps {
  data: Array<PlotPoint>;
  label?: string;
  xScale: ScaleFunction;
  yScale: ScaleFunction;
  className?: string;
  onHoverCallback?: (index: number) => void;
  onHoverOutCallback?: () => void;
  onLoadedCallback?: () => void;
  // "circle" is the default shape
  shape?: PointShape
}

const Points: FunctionComponent<PointsProps> = ({
  data,
  label,
  xScale,
  yScale,
  onHoverCallback,
  onHoverOutCallback,
  onLoadedCallback,
  className,
  shape
}) => {
  useEffect(() => {
    onLoadedCallback && onLoadedCallback();
  }, []);

  if (data.length === 0) return null;

  return (
    <g role="list" aria-label={label} className={className}>
      {data.map((point, i) => {
        const {
          stroke,
          fill,
          radius = defaults.pointRadius,
          x,
          y,
          description,
          error,
          id,
          index,
          props,
        } = {
          ...defaults.point,
          ...point,
        };

        return (
          <g
            key={id || index}
            role="listitem"
            aria-label={description}
            transform={`translate(${xScale(x)},${yScale(y)})`}
            onMouseEnter={() => onHoverCallback && onHoverCallback(i)}
            onMouseLeave={() => onHoverOutCallback && onHoverOutCallback()}
          >
            {error && <ErrorBar {...{ error, xScale, yScale }} />}
            {shape === "triangle" ? (
              <polygon cursor="pointer" points={getTriangleVertices(radius).map((vertex) => vertex.join(",")).join(" ")} {...{ stroke, fill, ...props as HTMLProps<SVGPolygonElement> }} />
            ) : (
              <circle
                cursor="pointer"
                r={radius}
                {...{ stroke, fill, ...props as HTMLProps<SVGCircleElement> }}
              />
            )}
          </g>
        );
      })}
    </g>
  );
};

Points.displayName = "Charts.Points";

export default Points;
