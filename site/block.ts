import { type BufferGeometry, Color, ExtrudeGeometry, Group, type Material, Mesh, MeshPhysicalMaterial, SphereGeometry, TorusGeometry, Triangle, Vector3 } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Actor, Paint } from "./cast.ts";
import { mix } from "./ease.ts";
import { outlineOf } from "./outlines.ts";
import type { Pose } from "./poses.ts";

export type Block = {
  readonly body: Group;
  readonly pose: (pose: Pose, look: readonly [number, number]) => void;
  readonly brighten: (amount: number) => void;
};

const PAINTS: Readonly<Record<Paint, { readonly onLight: string; readonly onDark: string }>> = {
  chief: { onLight: "#ff4a26", onDark: "#ff4a26" },
  deep: { onLight: "#0a4a54", onDark: "#3d9aa3" },
  pink: { onLight: "#f7b9c7", onDark: "#f7b9c7" },
};
const FRONT = 0.23;
const EYE = 0.192;
const APART = 0.2115;
const PUPIL = 0.108;
const FLAT = 0.55;

const lacquer = (color: string, roughness = 0.58) =>
  new MeshPhysicalMaterial({ color, roughness, clearcoat: 0.25, clearcoatRoughness: 0.4 });

const WHITE = lacquer("#ffffff", 0.25);
const INK = lacquer("#06262c", 0.15);
const EYEBALL = new SphereGeometry(EYE, 40, 28);
const PUPIL_CAP = new SphereGeometry(EYE * 1.015, 32, 14, 0, Math.PI * 2, 0, Math.asin(PUPIL / EYE)).rotateX(Math.PI / 2);
const GLINT = new SphereGeometry(0.026, 14, 10);
const LID = new SphereGeometry(EYE * 1.045, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2);
const LASH = new TorusGeometry(EYE * 0.7, 0.024, 12, 32, Math.PI).rotateZ(Math.PI).translate(0, EYE * 0.2, 0.03);
const DULL = 0.4;
const SHUT = 0.7;

const createEye = (skin: Material, ink: Material) => {
  const eye = new Group();
  const ball = new Group();
  const pupil = new Group();
  const glint = new Mesh(GLINT, WHITE);
  const lid = new Mesh(LID, skin);
  const lash = new Mesh(LASH, ink);
  ball.name = "ball";
  glint.name = "glint";
  lash.name = "lash";
  glint.position.set(0.04, 0.045, EYE * 0.985);
  pupil.add(new Mesh(PUPIL_CAP, INK), glint);
  ball.add(new Mesh(EYEBALL, WHITE), pupil, lid);
  eye.add(ball, lash);
  eye.scale.z = FLAT;
  return { eye, ball, pupil, lid, glint, lash };
};

const flattenFaces = (geometry: BufferGeometry): BufferGeometry => {
  const corners = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const triangle = new Triangle();
  const facing = new Vector3();
  Array.from({ length: corners.count / 3 }, (_, face) => face * 3).forEach((first) => {
    triangle.setFromAttributeAndIndices(corners, first, first + 1, first + 2).getNormal(facing);
    if (Math.abs(facing.z) < 0.999) return;
    [0, 1, 2].forEach((corner) => normals.setXYZ(first + corner, 0, 0, Math.sign(facing.z)));
  });
  return geometry;
};

const createBody = (actor: Actor, skin: Material) => {
  const solid = new ExtrudeGeometry(outlineOf(actor.outline), {
    depth: 0.36,
    bevelThickness: 0.05,
    bevelSize: 0.045,
    bevelOffset: -0.045,
    bevelSegments: 5,
    curveSegments: 40,
  }).translate(0, 0, -0.18);
  const mesh = new Mesh(flattenFaces(toCreasedNormals(solid, 0.7)), skin);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

export const createBlock = (actor: Actor): Block => {
  const { onLight, onDark } = PAINTS[actor.paint];
  const [light, dark] = [new Color(onLight), new Color(onDark)];
  const skin = lacquer(onLight);
  const body = new Group();
  const eyes = [-1, 1].map((side) => {
    const parts = createEye(skin, actor.paint === "deep" ? WHITE : INK);
    parts.eye.position.set(actor.eyes[0] + side * APART, actor.eyes[1], FRONT - 0.012);
    return parts;
  });
  body.add(createBody(actor, skin), ...eyes.map(({ eye }) => eye));

  return {
    body,
    pose: ({ at, turn, scale, lid }, [lookX, lookY]) => {
      body.position.set(...at);
      body.rotation.set(...turn);
      body.scale.setScalar(scale);
      eyes.forEach((parts) => {
        parts.pupil.rotation.set(-lookY * 0.5, lookX * 0.5, 0);
        parts.lid.rotation.x = mix(-Math.PI / 2, Math.PI / 2, lid);
        parts.glint.visible = lid < DULL;
        parts.ball.visible = lid <= SHUT;
        parts.lash.visible = lid > SHUT;
      });
    },
    brighten: (amount) => void skin.color.lerpColors(light, dark, amount),
  };
};
