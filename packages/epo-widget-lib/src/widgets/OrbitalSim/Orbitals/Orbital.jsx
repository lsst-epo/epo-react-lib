import React, { useRef, useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import * as THREE from "three";
import { useFrame } from '@react-three/fiber';
import { Html, Line } from "@react-three/drei";
import {
  DAY_PER_VIZ_SEC,
  getMinorAxis,
  auToUnit,
  getVelocity,
  degsToRads,
  getFocus,
  getCurve,
  getAngleFromPos,
  getPosFromArcLength,
  auToMeters,
  unitToAu,
  getLabelSize,
  ORBITAL_COLORS,
} from '../orbitalUtilities.js';
import chartColors from "../chartColors.module.css";
import { useOrbitalSimContext } from '../Context';
import { useTranslation } from "react-i18next";
import * as Styled from "./styles";

const Orbital = ({
  data,
  selectionCallback,
  active,
  playing,
  dayPerVizSec,
  stepDirection,
  frameOverride,
  orbitColor,
  objectColor,
  objectRadius,
  initialized,
  initCallback,
  devMode,
  zoomMod,
  defaultZoom,
  type,
  // noLabels,
  reset,
  onSelectOrbit,
}) => {
  const { t } = useTranslation();
  const { orbits } = useOrbitalSimContext();
  const { activeVelocityCallback } = orbits;
  // This reference will give us direct access to the mesh
  const mesh = useRef();
  const {
    a,
    e,
    i,
    M,
    Node: ascendingNode,
    Peri: peri,
    Principal_desig: pd,
    Translated_desig_key: translationKey,
    name,
  } = data || {};

  const [rotation] = useState(() => [
    0,
    degsToRads(i),
    ascendingNode ? degsToRads(ascendingNode) : 0,
  ]);
  const [majAxis] = useState(() => auToUnit(a));
  const [minAxis] = useState(() => getMinorAxis(a, e));
  const [focus] = useState(() => getFocus(majAxis, minAxis));
  const [offsetCenter] = useState(new THREE.Vector3(focus, 0, 0));
  const [sunPos] = useState(new THREE.Vector3(0, 0, 0));
  const [internalInitialized, setInitialized] = useState(false);

  const [path] = useState(() =>
    getCurve(majAxis, minAxis, offsetCenter.x, offsetCenter.y)
  );

  const [pathLine] = useState(path.getPoints(360));
  const posZero = getPosFromArcLength(0, path);
  const [point, setPoint] = useState({
    position: posZero,
    rotation: [0, 0, 0],
    progress: 0,
    velocity: getVelocity(posZero.distanceTo(sunPos), majAxis),
    period: 0,
  });

  // useRef because we need React to remember the value, but not trigger renders
  const initialPoint = useRef(null);

  useEffect(() => {
    if (reset > 0 && initialPoint.current) {
      setPoint(initialPoint.current);
    }
  }, [reset]);

  function getInitialPoint(targetAngle) {
    const length180 = 0.5;
    let arcLength = 0;
    let position = getPosFromArcLength(arcLength, path);
    if (targetAngle) {
      const greaterThan180 = targetAngle > 180;
      const modTargetAngle = greaterThan180 ? targetAngle - 180 : targetAngle;
      let angle = getAngleFromPos(position, sunPos);

      while (angle < modTargetAngle) {
        arcLength += 0.01;
        position = getPosFromArcLength(arcLength, path);
        angle = getAngleFromPos(position, sunPos);
      }

      if (greaterThan180) {
        arcLength += length180;
        position = getPosFromArcLength(arcLength, path);
      }
    }

    if (initCallback) {
      initCallback();
    } else {
      setInitialized(true);
    }

    return {
      position,
      rotation: [0, 0, 0],
      progress: arcLength,
      velocity: getVelocity(position.distanceTo(sunPos), majAxis),
      period: 0,
    };
  }

  function updatePoint(paused, delta) {
    const {
      progress: oldProgress,
      position: oldPosition,
      velocity: oldVelocity,
      period: oldPeriod,
    } = point;

    const deltaDays = paused ? 0 : delta * (dayPerVizSec || DAY_PER_VIZ_SEC);
    const deltaDist = oldVelocity * deltaDays * stepDirection;
    const newProgress = oldProgress + deltaDist / path.getLength();
    const progress = newProgress > 1 ? 1 - newProgress : newProgress;
    const { x, y } = path.getPoint(progress);
    const position = new THREE.Vector3(x, y, 0);
    const velocity = getVelocity(oldPosition.distanceTo(sunPos), majAxis);
    let period = deltaDays + oldPeriod;

    if (newProgress > 1) {
      period = 0;
    }
    setPoint({
      ...point,
      position,
      progress,
      velocity,
      period,
    });
  }

  // Called once when the component first mounts
  useEffect(() => {
    initialPoint.current = getInitialPoint(
      M || Math.floor(Math.random() * Math.floor(180))
    );
    setPoint(initialPoint.current);
  }, []);

  // Called whenever frameOverride changes
  useEffect(() => {
    if (frameOverride) updatePoint(false, 1 / 60);
  }, [frameOverride]);

  // Called whenever pointState changes
  useEffect(() => {
    if (active) {
      activeVelocityCallback(auToMeters(unitToAu(point.velocity / 100000)));
    }
  }, [point]);

  // Called every frame
  useFrame((state, delta) => {
    if (initialized || internalInitialized) updatePoint(!playing, delta);
  });

  const labelStyle = {
                        fontSize: getLabelSize(zoomMod, defaultZoom)
                      };

  const labelText = translationKey ? t(translationKey) : name || pd;
  const showLable = !!labelText && (type === "planet" || type === "neo" || active);

  return (
    <group rotation={rotation}>
      {/* Orbital Path */}
      <group rotation={[0, 0, peri ? degsToRads(peri + 90) : 0]}>
        <Line
          ref={mesh}
          points={pathLine}
          linewidth={2}
            color={
              active
                ? ORBITAL_COLORS.asteroid.orbitHighlight
                : orbitColor || ORBITAL_COLORS.asteroid.orbitColor
            }
         />
        {/* Orbital Object */}
        <mesh
          position={point.position}
          onClick={() => selectionCallback(data, "neo")}
        >
            {showLable && (
            <Html>
              {
                onSelectOrbit ? (
                  <Styled.Label style={{ ...labelStyle, cursor: "pointer" }} onClick={() => onSelectOrbit(data)} role="button">
                      {labelText}
                  </Styled.Label>
                ) : (
                  <Styled.Label style={labelStyle}>
                    {labelText}
                  </Styled.Label>
                )
              }
              
            </Html>
          )}
          <sphereGeometry
            attach="geometry"
            args={[objectRadius || 4, 10, 10]}
          />
          <meshBasicMaterial
            attach="material"
            color={
              active
                ? ORBITAL_COLORS.asteroid.objectHighlight
                : objectColor || ORBITAL_COLORS.asteroid.objectColor
            }
          />
        </mesh>
        {devMode && (
          <>
            {/* Center */}
            <mesh position={offsetCenter}>
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial attach="material" color={chartColors.chart1} />
              <Html>
                <Styled.Label>center</Styled.Label>
              </Html>
            </mesh>
            {/* Foci */}
            <mesh position={sunPos}>
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial
                attach="material"
                color={objectColor || "blue"}
              />
              <Html>
                <Styled.Label>sun</Styled.Label>
              </Html>
            </mesh>
            <mesh
              position={[
                offsetCenter.x,
                -minAxis + offsetCenter.y,
                offsetCenter.z,
              ]}
            >
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial attach="material" color="green" />
              <Html>
                <Styled.Label>minor axis vertex</Styled.Label>
              </Html>
            </mesh>
            <mesh
              position={[
                offsetCenter.x,
                minAxis + offsetCenter.y,
                offsetCenter.z,
              ]}
            >
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial attach="material" color="green" />
              <Html>
                <Styled.Label>minor axis vertex</Styled.Label>
              </Html>
            </mesh>
            {/* Major Axis */}
            <mesh
              position={[
                majAxis + offsetCenter.x,
                offsetCenter.y,
                offsetCenter.z,
              ]}
            >
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial attach="material" color="green" />
              <Html>
                <Styled.Label>major axis vertex</Styled.Label>
              </Html>
            </mesh>
            <mesh
              position={[
                -majAxis + offsetCenter.x,
                offsetCenter.y,
                offsetCenter.z,
              ]}
            >
              <sphereGeometry attach="geometry" args={[2, 10, 10]} />
              <meshBasicMaterial attach="material" color="green" />
              <Html>
                <Styled.Label>major axis vertex</Styled.Label>
              </Html>
            </mesh>
          </>
        )}
      </group>
    </group>
  );
};

Orbital.defaultProps = {
  type: 'object',
};

Orbital.propTypes = {
  data: PropTypes.object,
  selectionCallback: PropTypes.func,
  active: PropTypes.bool,
  playing: PropTypes.bool,
  dayPerVizSec: PropTypes.number,
  stepDirection: PropTypes.number,
  frameOverride: PropTypes.number,
  orbitColor: PropTypes.string,
  objectColor: PropTypes.string,
  objectRadius: PropTypes.number,
  initCallback: PropTypes.func,
  initialized: PropTypes.bool,
  devMode: PropTypes.bool,
  activeVelocityCallback: PropTypes.func,
  zoomMod: PropTypes.number,
  defaultZoom: PropTypes.number,
  type: PropTypes.string,
  // noLabels: PropTypes.bool,
  reset: PropTypes.number,
};

export default Orbital;
