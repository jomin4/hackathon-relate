import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { Brain } from "./Brain";

// In brain.glb, +Y is up and -Z is the front. The camera starts at the left front.
export function App() {
  return (
    <Canvas camera={{ position: [-2.2, 0.7, -2.0], fov: 42 }} gl={{ antialias: true }}>
      <color attach="background" args={["#05060b"]} />
      <Suspense fallback={null}>
        <Brain />
      </Suspense>
      <OrbitControls enablePan={false} minDistance={1.6} maxDistance={6} autoRotate autoRotateSpeed={0.6} />
    </Canvas>
  );
}
