import { useRef, useState } from "react";
import { Coordinates } from "@/charts/types";
import { EditablePoint, ValueAccessors } from "../types";
import {
  findTargetPoint,
  isPlotted,
  nudgePoint,
  roundTo,
  setPointPosition,
} from "../helpers";
import defaults from "../defaults";

interface UsePointEditingProps<T> extends ValueAccessors {
  points: Array<T>;
  /** The point a click on empty space plots */
  activePoint?: T;
  /** How far one nudge moves a point on each axis */
  steps: Coordinates;
  onChange?: (points: Array<T>) => void;
  /** Decimal places a point's values are rounded to */
  precision?: number;
  /** Only gates the ghost; the caller decides whether to wire up the rest */
  isEditable?: boolean;
}

interface DragState {
  id: string;
  /** Where the pointer is, in the chart's coordinates */
  position?: Coordinates;
}

/**
 * Placing, dragging, and nudging points. Every change produces a new array of new points — the
 * `points` argument is never written to.
 *
 * Positions arrive in domain units; the components that own the pointer events hold the scales and
 * convert before calling in.
 */
const usePointEditing = <T extends EditablePoint>({
  points,
  activePoint,
  xValueAccessor,
  yValueAccessor,
  steps,
  onChange,
  precision,
  isEditable = true,
}: UsePointEditingProps<T>) => {
  const [drag, setDrag] = useState<DragState>();
  /** Where the pointer is, while a point is still waiting to be placed */
  const [ghostPosition, setGhostPosition] = useState<Coordinates>();
  /**
   * A point that was just placed or dropped. It had no tab stop while hidden, so it takes focus once
   * it's drawn again, ready for the arrow keys.
   */
  const [focusId, setFocusId] = useState<string>();
  /** Grows while a nudge is held down, so a long press covers more ground */
  const acceleration = useRef(1);

  const movePoint = (id: string, [x, y]: Coordinates) =>
    onChange?.(
      setPointPosition(
        points,
        id,
        x,
        y,
        xValueAccessor,
        yValueAccessor,
        precision
      )
    );

  /** Placing only plots a point; a plotted one moves by dragging or nudging */
  const target = findTargetPoint(points, activePoint, xValueAccessor);
  const placeable =
    target && !isPlotted(target, xValueAccessor, yValueAccessor)
      ? target
      : undefined;
  const tracksGhost = isEditable && !!placeable;

  return {
    draggingId: drag?.id,
    dragPosition: drag?.position,
    tracksGhost,
    /** Hand to `InteractionSurface`'s `onGhostMove` */
    moveGhost: setGhostPosition,
    /** Where `CursorPoint` goes: the point being dragged, else the ghost of the one to be placed */
    cursorPosition:
      drag?.position ?? (tracksGhost ? ghostPosition : undefined),
    focusId,
    requestFocus: ({ id }: T) => setFocusId(id),
    clearFocus: () => setFocusId(undefined),
    place: (position: Coordinates) => {
      if (!placeable) return;

      movePoint(placeable.id, position);
      setFocusId(placeable.id);
    },
    startDrag: ({ id }: T) => setDrag({ id }),
    moveDrag: (position: Coordinates) =>
      setDrag((previous) => previous && { ...previous, position }),
    endDrag: (position: Coordinates) => {
      if (drag) {
        movePoint(drag.id, position);
        setFocusId(drag.id);
      }

      setDrag(undefined);
    },
    cancelDrag: () => {
      setFocusId(drag?.id);
      setDrag(undefined);
    },
    nudge: ({ id }: T, key: string) => {
      const factor = acceleration.current;
      /** Rounded too, so a nudge moves the same distance either way and never rounds to nothing */
      const toStep = (step: number) =>
        precision === undefined
          ? step * factor
          : Math.max(roundTo(step * factor, precision), 10 ** -precision);
      const [xStep, yStep] = steps;

      onChange?.(
        nudgePoint(
          points,
          id,
          key,
          [toStep(xStep), toStep(yStep)],
          xValueAccessor,
          yValueAccessor,
          precision
        )
      );

      acceleration.current = factor * defaults.nudgeAcceleration;
    },
    endNudge: () => {
      acceleration.current = 1;
    },
  };
};

export default usePointEditing;
