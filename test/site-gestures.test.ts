import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAST } from "../site/cast.ts";
import { approach } from "../site/ease.ts";
import { alive, blinkAt, jumpAt, type Way } from "../site/life.ts";
import { lookOf, type Point } from "../site/look.ts";
import { poseAt, viewOf, type Pose, type View } from "../site/poses.ts";

const SCENE = { peek: 0, ask: 1, wake: 2, check: 3, ship: 4, name: 5 };
const SCREENS = [[1440, 900], [768, 1024], [375, 812], [320, 568]] as const;
const everyIndex = CAST.map((_, index) => index);
const screenOf = (progress: number, [width, height]: readonly [number, number] = [1440, 900]) => viewOf({ width, height, progress });
const poseOf = (index: number, progress: number, view: View = screenOf(progress)) => poseAt({ index, progress, view, wake: 1 });
const spotOf = ({ at: [x, y] }: Pose, { span, aspect, shift }: View): Point => [2 * (shift[0] + x / (span * aspect)), 2 * (shift[1] + y / span)];
const isNear = (value: number, goal: number, room = 1e-6) => Math.abs(value - goal) < room;

describe("eyes", () => {
  const watcher: Pose = { ...poseOf(5, SCENE.ship), look: [0, 0], follow: 1 };
  const view = screenOf(SCENE.ship);
  const [spotX, spotY] = spotOf(watcher, view);

  it("follow the cursor to every side", () => {
    const look = (byX: number, byY: number) => lookOf(watcher, view, [spotX + byX, spotY + byY]);
    assert.ok(look(0.1, 0)[0] > 0.1 && look(-0.1, 0)[0] < -0.1);
    assert.ok(look(0, 0.1)[1] > 0.05 && look(0, -0.1)[1] < -0.05);
    assert.ok(look(0, 0).every((value) => isNear(value, 0)));
  });

  it("rest straight ahead when the cursor is right on them, on any screen", () => {
    SCREENS.forEach((screen) => {
      const own = screenOf(SCENE.ship, screen);
      everyIndex.forEach((index) => {
        const pose: Pose = { ...poseOf(index, SCENE.ship, own), look: [0, 0], follow: 1 };
        assert.ok(lookOf(pose, own, spotOf(pose, own)).every((value) => isNear(value, 0)), CAST[index]?.name);
      });
    });
  });

  it("never roll out of the head", () => {
    [[1, 1], [-1, -1], [1, -1], [0.3, 1]].forEach(([x = 0, y = 0]) => assert.ok(Math.hypot(...lookOf(watcher, view, [x, y])) <= 1 + 1e-9));
  });

  it("look where the story says when there is no cursor, or when they do not care", () => {
    const busy: Pose = { ...watcher, look: [0.4, -0.2], follow: 0 };
    assert.deepEqual([lookOf(busy, view, undefined), lookOf(busy, view, [1, 1])], [[0.4, -0.2], [0.4, -0.2]]);
  });

  it("turn to the Chief while the team peeks, and in the logo", () => {
    [SCENE.peek, SCENE.name].forEach((progress) => {
      const chief = poseOf(0, progress);
      everyIndex.slice(1).filter((index) => progress === SCENE.peek || CAST[index]?.name !== "QA engineer").forEach((index) => {
        const { at, look } = poseOf(index, progress);
        const [awayX, awayY] = [chief.at[0] - at[0], chief.at[1] - at[1]];
        assert.ok(isNear(Math.hypot(...look), 0.85) && isNear(look[0] * awayY, look[1] * awayX), CAST[index]?.name);
        assert.ok(look[1] > 0);
      });
    });
  });

  it("keep one sceptic in the logo", () => {
    const squinting = everyIndex.filter((index) => poseOf(index, SCENE.name).lid > 0.3).map((index) => CAST[index]?.name);
    assert.deepEqual(squinting, ["QA engineer"]);
  });

  it("meet the cursor for the Chief only, at the end", () => {
    assert.deepEqual(everyIndex.filter((index) => poseOf(index, SCENE.name).follow > 0), [0]);
  });
});

describe("where people stand", () => {
  SCREENS.forEach((screen) =>
    it(`lines the team up evenly along the bottom at ${screen[0]} wide`, () => {
      const view = screenOf(SCENE.peek, screen);
      const row = everyIndex.slice(1).map((index) => poseOf(index, SCENE.peek, view));
      const places = row.map((pose) => spotOf(pose, view)[0]);
      const gaps = places.slice(1).map((place, index) => place - (places[index] ?? 0));
      gaps.forEach((gap) => assert.ok(isNear(gap, 2 / 9)));
      assert.ok(isNear((places[0] ?? 0) + (places.at(-1) ?? 0), 0));
      const room = (view.span * view.aspect) / 9;
      row.forEach(({ scale }) => assert.ok(scale < room && scale > Math.min(0.8, room * 0.8), `${scale} in ${room}`));
      assert.equal(new Set(row.map(({ at }) => at[1].toFixed(4))).size, 2);
    }),
  );

  it("keeps the team below the screen while the Chief listens", () => {
    SCREENS.forEach((screen) => {
      const view = screenOf(SCENE.ask, screen);
      everyIndex.slice(1).forEach((index) => assert.ok(spotOf(poseOf(index, SCENE.ask, view), view)[1] < -1));
    });
  });

  it("turns the Chief to the words: left on a laptop, up on a phone", () => {
    const [laptop, phone] = ([[1440, 900], [375, 812]] as const).map((screen) => poseOf(0, SCENE.ask, screenOf(SCENE.ask, screen)));
    assert.ok(laptop && laptop.turn[1] < 0 && laptop.look[0] < -0.5);
    assert.ok(phone && phone.turn[1] === 0 && phone.look[1] > 0.5);
  });

  it("turns the whole building as one piece while it waits", () => {
    everyIndex.forEach((one) =>
      everyIndex.forEach((other) => {
        const apart = (progress: number) => {
          const [from, to] = [poseOf(one, progress).at, poseOf(other, progress).at];
          return Math.hypot(...from.map((value, axis) => value - (to[axis] ?? 0)));
        };
        assert.ok(isNear(apart(SCENE.ship), apart(SCENE.name)));
      }),
    );
    const { at, turn } = poseOf(6, SCENE.ship);
    assert.ok(isNear(Math.atan2(-at[2], at[0]), turn[1]));
  });

  it("nods sleepers left and right in turn", () => {
    const nods = everyIndex.slice(1).map((index) => poseAt({ index, progress: SCENE.wake, view: screenOf(SCENE.wake), wake: 0 }).turn[2]);
    nods.forEach((nod, index) => assert.ok(Math.abs(nod) < 0.3 && Math.sign(nod) === (index % 2 === 0 ? -1 : 1)));
  });
});

describe("gestures", () => {
  const beat = (index: number, since: number, way: Way, time = 0) => {
    const pose = poseOf(index, SCENE.ship);
    return { pose, moved: alive(pose, { index, floor: CAST[index]?.floor ?? 0, time, since, way }) };
  };
  const moments = Array.from({ length: 60 }, (_, step) => step / 40);
  const highest = (index: number) => Math.max(...moments.map((since) => beat(index, since, "up").moved.at[1] - beat(index, since, "up").pose.at[1]));

  it("lets the Chief spin for joy, and nobody else", () => {
    const spinners = everyIndex.filter((index) => moments.some((since) => beat(index, since, "up").moved.turn[1] - beat(index, since, "up").pose.turn[1] > 1));
    assert.deepEqual(spinners, [0]);
    assert.ok(moments.every((since) => beat(0, since, "up").moved.turn[1] - beat(0, since, "up").pose.turn[1] <= Math.PI * 2 + 1e-9));
  });

  it("jumps higher on higher floors", () => {
    const [bottom, middle, top, chief] = [7, 5, 2, 0].map(highest);
    assert.ok((bottom ?? 0) > 0 && (bottom ?? 0) < (middle ?? 0) && (middle ?? 0) < (top ?? 0) && (top ?? 0) < (chief ?? 0));
  });

  it("jumps out of the wall when touched, never up", () => {
    const { pose, moved } = beat(5, 0.2, "out");
    assert.ok(moved.at[2] > pose.at[2] + 0.2);
    assert.equal(moved.at[1], pose.at[1]);
  });

  it("jumps three times, each lower than the last", () => {
    const [first, second, third] = [0.25, 0.75, 1.25].map((since) => jumpAt(since).lift);
    assert.ok((first ?? 0) > (second ?? 0) && (second ?? 0) > (third ?? 0) && (third ?? 0) > 0);
    [0.5, 1].forEach((since) => assert.ok(isNear(jumpAt(since).lift, 0)));
  });

  it("blinks in a different rhythm for everyone, and closes the eye fully", () => {
    const times = Array.from({ length: 4000 }, (_, step) => step / 200);
    const starts = everyIndex.map((index) => times.filter((time) => blinkAt({ index, time }) > 0 && blinkAt({ index, time: time - 0.005 }) === 0));
    assert.equal(new Set(starts.map((list) => list.map((time) => time.toFixed(1)).join())).size, CAST.length);
    starts.forEach((list) => assert.ok(list.length >= 2 && list.length <= 7, String(list.length)));
    everyIndex.forEach((index) => assert.ok(Math.max(...times.map((time) => blinkAt({ index, time }))) > 0.95));
  });

  it("keeps closed eyes closed", () => {
    const sleeper = { ...poseOf(5, SCENE.ship), lid: 0.93 };
    assert.equal(alive(sleeper, { index: 5, floor: 0, time: 1, since: 9, way: "up" }).lid, 0.93);
  });

  it("closes in on a goal without passing it, at any frame rate", () => {
    const after = (frames: number) => Array.from({ length: frames }).reduce<number>((value) => approach(value, 1, 1 / frames, 8), 0);
    assert.ok(after(60) > 0.99 && after(60) < 1);
    assert.ok(isNear(after(60), after(144)));
    assert.ok(approach(0, 1, 0.02, 8) > 0 && approach(0, 1, 0.02, 8) < 1);
  });
});
