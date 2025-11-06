"use client";
import * as THREE from 'three';
import { useMemo } from 'react';
import { getCurve } from './Rails';

export default function GroundRibbon() {
  const { tubes } = useMemo(() => {
    const curve = getCurve();
    // Center ribbon
    const center = new THREE.TubeGeometry(curve, 400, 0.05, 8, false);
    const cpos = center.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cpos.count; i++) cpos.setY(i, cpos.getY(i) - 0.55);
    cpos.needsUpdate = true;
    center.computeVertexNormals();
    const cmat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e4ff9a'),
      emissive: new THREE.Color('#bfff64'),
      emissiveIntensity: 0.7,
      roughness: 0.85,
    });
    const cmesh = new THREE.Mesh(center, cmat);

    // Side stripes (dual lines)
    const left = new THREE.TubeGeometry(curve, 400, 0.03, 8, false);
    const lpos = left.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < lpos.count; i++) {
      // Offset slightly on X for a simple lateral separation
      lpos.setX(i, lpos.getX(i) - 0.18);
      lpos.setY(i, lpos.getY(i) - 0.56);
    }
    lpos.needsUpdate = true;
    left.computeVertexNormals();
    const lmat = new THREE.MeshStandardMaterial({ color: '#82ffd1', emissive: '#4dffb1', emissiveIntensity: 0.5, roughness: 0.9 });
    const lmesh = new THREE.Mesh(left, lmat);

    const right = new THREE.TubeGeometry(curve, 400, 0.03, 8, false);
    const rpos = right.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rpos.count; i++) {
      rpos.setX(i, rpos.getX(i) + 0.18);
      rpos.setY(i, rpos.getY(i) - 0.56);
    }
    rpos.needsUpdate = true;
    right.computeVertexNormals();
    const rmat = new THREE.MeshStandardMaterial({ color: '#82ffd1', emissive: '#4dffb1', emissiveIntensity: 0.5, roughness: 0.9 });
    const rmesh = new THREE.Mesh(right, rmat);

    return { tubes: [cmesh, lmesh, rmesh] };
  }, []);

  return <group>{tubes.map((m, i) => <primitive key={i} object={m} />)}</group>;
}
