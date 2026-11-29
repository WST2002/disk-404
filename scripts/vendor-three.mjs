// Builds public/assets/vendor/three.min.js: only the parts of three.js the hallway uses, tree-shaken and minified.
// Run with `npm run vendor` after changing which three.js classes world.js uses.
import { build } from "esbuild";
import { readFileSync } from "node:fs";

const used = [
  "ACESFilmicToneMapping", "AdditiveBlending", "BoxGeometry", "BufferAttribute", "BufferGeometry", "CanvasTexture",
  "Clock", "Color", "DirectionalLight", "DoubleSide", "FogExp2", "Group", "HemisphereLight", "LatheGeometry",
  "MathUtils", "Mesh", "MeshBasicMaterial", "MeshLambertMaterial", "PerspectiveCamera", "Plane", "PlaneGeometry",
  "PointLight", "Points", "PointsMaterial", "Raycaster", "RepeatWrapping", "SRGBColorSpace", "Scene",
  "SphereGeometry", "Sprite", "SpriteMaterial", "Vector2", "Vector3", "WebGLRenderer",
];
const { version } = JSON.parse(readFileSync(new URL("../node_modules/three/package.json", import.meta.url)));

await build({
  stdin: { contents: `export { ${used.join(", ")} } from "three";`, resolveDir: process.cwd() },
  bundle: true,
  format: "esm",
  minify: true,
  treeShaking: true,
  legalComments: "none",
  banner: { js: `// three.js r${version.split(".")[1]} subset · MIT License · https://threejs.org · full licence in LICENSE-three.txt` },
  outfile: "public/assets/vendor/three.min.js",
});
console.log("public/assets/vendor/three.min.js written");
