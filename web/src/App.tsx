import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

// Placeholder scene. The brain model (public/brain.glb) and the concept nodes replace it.
export function App() {
  return (
    <Canvas camera={{ position: [0, 0, 4], fov: 50 }}>
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 4, 4]} intensity={40} />
      <mesh scale={[1.25, 1, 1.45]}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshStandardMaterial color="#8fa6ff" transparent opacity={0.18} wireframe />
      </mesh>
      <OrbitControls enablePan={false} />
    </Canvas>
  );
}
