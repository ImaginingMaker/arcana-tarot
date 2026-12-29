import { Environment, Lightformer } from '@react-three/drei';

export function SceneLights() {
  return (
    <>
      <ambientLight intensity={0.24} color="#c9b698" />
      <directionalLight position={[4.5, 6.5, 7]} intensity={2.1} color="#ffe2b4" />
      <directionalLight position={[-6.5, 2.5, -4]} intensity={1.2} color="#7d9bd8" />
      <pointLight position={[0, -2.6, 4.8]} intensity={15} distance={16} decay={2} color="#c88a48" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.3} color="#ffe2b5" position={[4, 5, 6]} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#8aa8e8" position={[-5, -1, -5]} scale={[8, 8, 1]} />
        <Lightformer form="ring" intensity={2} color="#e8b96a" position={[0, -4, 3]} scale={4} />
      </Environment>
    </>
  );
}
