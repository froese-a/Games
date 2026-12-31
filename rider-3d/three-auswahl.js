// Welche Teile von three.js 0.188.0 das Spiel braucht. three.min.js entsteht daraus so (in einem eigenen Ordner):
//   npm i three@0.188.0 esbuild
//   npx esbuild three-auswahl.js --bundle --minify --format=iife --global-name=THREE --target=safari15 --legal-comments=inline --outfile=three.min.js
export { ColorManagement, WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, Matrix4, Quaternion, Mesh, InstancedMesh, Group, ShaderMaterial,
  BufferGeometry, BufferAttribute, CylinderGeometry, SphereGeometry, TorusGeometry, PlaneGeometry, OctahedronGeometry, CapsuleGeometry, BoxGeometry, CircleGeometry,
  ExtrudeGeometry, Shape, DoubleSide, BackSide, DynamicDrawUsage, AdditiveBlending, WebGLRenderTarget, OrthographicCamera, LinearFilter } from 'three';
