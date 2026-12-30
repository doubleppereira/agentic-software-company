import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAST } from "../site/cast.ts";
import { isAwake } from "../site/awake.ts";
import { alive, blinkAt, jumpAt } from "../site/life.ts";
import { poseAt, viewOf, type Pose, type View } from "../site/poses.ts";
import { progressOf, visibilityOf } from "../site/progress.ts";

const SCREENS = [
  { name: "laptop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "small laptop", width: 1024, height: 768 },
  { name: "phone", width: 375, height: 812 },
  { name: "small phone", width: 320, height: 568 },
];
const TEAM = { ask: 1, wake: 2, check: 3, ship: 4, name: 5 };
const everyoneAwake = CAST.map(() => 1);
const everyoneAsleep = CAST.map(() => 0);
const cast = (progress: number, view: View, wake: readonly number[] = everyoneAwake) =>
  CAST.map((_, index) => poseAt({ index, progress, view, wake: wake[index] ?? 0 }));
const laptop = (progress: number) => viewOf({ width: 1440, height: 900, progress });

const edges = ({ at, scale }: Pose, view: View) => {
  const reach = scale * 0.5;
  const left = 0.5 + view.shift[0] + (at[0] - reach) / (view.span * view.aspect);
  const right = 0.5 + view.shift[0] + (at[0] + reach) / (view.span * view.aspect);
  const bottom = 0.5 + view.shift[1] + (at[1] - reach) / view.span;
  const top = 0.5 + view.shift[1] + (at[1] + reach) / view.span;
  return { left, right, bottom, top };
};
const isOnScreen = (pose: Pose, view: View) => {
  const { left, right, bottom, top } = edges(pose, view);
  return left >= 0 && right <= 1 && bottom >= 0 && top <= 1;
};
const byName = (poses: readonly Pose[], name: string) => {
  const pose = poses[CAST.findIndex((actor) => actor.name === name)];
  assert.ok(pose, name);
  return pose;
};

describe("who wakes up", () => {
  it("wakes only the people a size needs", () => {
    const called = (size: string, risky = false) =>
      CAST.filter(({ from }) => isAwake({ from, size, risky })).map(({ name }) => name);
    assert.deepEqual(called("xs"), ["Chief of Staff"]);
    assert.deepEqual(called("s"), ["Chief of Staff", "Senior frontend", "QA engineer"]);
    assert.deepEqual(called("s", true), ["Chief of Staff", "Senior frontend", "QA engineer", "Security engineer"]);
  });

  it("closes the eyes of people nobody called", () => {
    const view = laptop(TEAM.wake);
    const asleep = cast(TEAM.wake, view, everyoneAsleep).slice(1);
    const awake = cast(TEAM.wake, view).slice(1);
    asleep.forEach(({ lid }) => assert.ok(lid > 0.85));
    awake.forEach(({ lid }) => assert.equal(lid, 0));
  });

  it("brings the called ones closer", () => {
    const view = laptop(TEAM.wake);
    const depth = (wake: readonly number[]) => byName(cast(TEAM.wake, view, wake), "QA engineer").at[2];
    assert.ok(depth(everyoneAwake) > depth(everyoneAsleep));
  });
});

describe("the story on every screen", () => {
  SCREENS.forEach(({ name, width, height }) =>
    it(`keeps the whole team on a ${name} when it matters`, () => {
      [TEAM.wake, TEAM.ship, TEAM.name].forEach((progress) => {
        const view = viewOf({ width, height, progress });
        const lost = cast(progress, view).flatMap((pose, index) => (isOnScreen(pose, view) ? [] : [CAST[index]?.name]));
        assert.deepEqual(lost, [], `scene ${progress}`);
      });
    }),
  );

  it("leaves more room for words on a short phone", () => {
    const topOf = (height: number) => {
      const view = viewOf({ width: 320, height, progress: TEAM.wake });
      return Math.max(...cast(TEAM.wake, view).map((pose) => edges(pose, view).top));
    };
    assert.ok(topOf(568) < topOf(800) - 0.05, `${topOf(568)} ${topOf(800)}`);
  });

  it("spreads the team on a phone so that names fit side by side", () => {
    const apart = (width: number, height: number) => {
      const view = viewOf({ width, height, progress: TEAM.wake });
      const [left, right] = ["Code reviewer", "QA engineer"].map((name) => cast(TEAM.wake, view)[CAST.findIndex((one) => one.name === name)]?.at[0] ?? 0);
      return (((right ?? 0) - (left ?? 0)) / 2 / view.span) * height;
    };
    [[320, 568], [375, 667], [390, 844]].forEach(([width = 0, height = 0]) => {
      assert.ok(apart(width, height) > 92, `${width}: ${apart(width, height)}`);
    });
  });

  it("starts with the Chief on screen and the team peeking over the bottom edge", () => {
    SCREENS.forEach(({ width, height }) => {
      const view = viewOf({ width, height, progress: 0 });
      const [chief, ...team] = cast(0, view);
      assert.ok(chief && isOnScreen(chief, view));
      team.forEach((pose) => {
        const { bottom, top } = edges(pose, view);
        assert.ok(bottom < 0 && top > 0, `${bottom} ${top}`);
      });
    });
  });

  it("shows only the maker and the checker face to face", () => {
    const view = laptop(TEAM.check);
    const shown = cast(TEAM.check, view).flatMap((pose, index) => (isOnScreen(pose, view) ? [CAST[index]?.name] : []));
    assert.deepEqual(shown, ["Senior frontend", "QA engineer"]);
    const qa = byName(cast(TEAM.check, view), "QA engineer");
    assert.ok(qa.lid > 0.3 && qa.lid < 0.7);
    assert.ok(qa.look[0] < 0);
  });

  it("ends as the logo: three floors of three, the Chief on top", () => {
    const [chief, ...team] = cast(TEAM.name, laptop(TEAM.name));
    const floors = [...new Set(team.map(({ at }) => at[1].toFixed(3)))];
    const columns = [...new Set(team.map(({ at }) => at[0].toFixed(3)))];
    assert.deepEqual([floors.length, columns.length], [3, 3]);
    assert.ok(chief && team.every(({ at }) => at[1] < chief.at[1]));
    assert.equal(new Set(team.map(({ at }) => at.join())).size, 9);
  });

  const touching = (poses: readonly Pose[], share: number) =>
    poses.slice(1).flatMap((one, index) =>
      poses.slice(index + 2).filter((other) => {
        const apart = Math.hypot(...one.at.map((value, axis) => value - (other.at[axis] ?? 0)));
        return apart < Math.min(one.scale, other.scale) * share;
      }),
    ).length;

  it("lets nobody pass through a colleague on the way", () => {
    const steps = Array.from({ length: 100 }, (_, step) => 1 + step / 25);
    assert.deepEqual(steps.filter((progress) => touching(cast(progress, laptop(progress)), 0.75) > 0), []);
  });

  it("keeps everyone apart while the building cheers", () => {
    const view = laptop(TEAM.ship);
    const steps = Array.from({ length: 150 }, (_, step) => step / 100);
    const cheering = (since: number) =>
      cast(TEAM.ship, view).map((pose, index) => alive(pose, { index, floor: CAST[index]?.floor ?? 0, time: 0, since, way: "up" }));
    assert.deepEqual(steps.filter((since) => touching(cheering(since), 0.98) > 0), []);
    assert.ok(Math.max(...steps.map((since) => cheering(since)[0]?.at[1] ?? 0)) > (cheering(0)[0]?.at[1] ?? 0) + 0.4);
  });

  it("moves without a jump, forwards and backwards", () => {
    const steps = Array.from({ length: 500 }, (_, step) => step / 100);
    const jumps = steps.flatMap((progress) => {
      const [now, next] = [progress, progress + 0.01].map((at) => cast(at, laptop(at)));
      return (now ?? []).map((pose, index) => {
        const other = next?.[index] ?? pose;
        return Math.hypot(...pose.at.map((value, axis) => value - (other.at[axis] ?? 0)));
      });
    });
    assert.ok(Math.max(...jumps) < 0.6, String(Math.max(...jumps)));
  });
});

describe("scrolling", () => {
  const panels = (scrolled: number) => [0, 1200, 2400].map((top, index) => ({ top: top - scrolled, height: index === 2 ? 1000 : 1200 }));
  const progress = (scrolled: number) => progressOf({ panels: panels(scrolled), screen: 1000 });

  it("rests while a panel is held, and moves between panels", () => {
    assert.deepEqual([0, 100, 200, 700, 1200, 1400, 2400].map(progress), [0, 0, 0, 0.5, 1, 1, 2]);
  });

  it("stays at the ends", () => {
    assert.deepEqual([progress(-300), progress(9000)], [0, 2]);
  });

  it("shows a panel's words only near its own scene", () => {
    assert.equal(visibilityOf({ index: 1, progress: 1 }), 1);
    assert.equal(visibilityOf({ index: 1, progress: 1.5 }), 0);
    assert.equal(visibilityOf({ index: 1, progress: 0.5 }), 0);
    assert.ok(visibilityOf({ index: 1, progress: 0.9 }) > 0);
  });
});

describe("signs of life", () => {
  const seconds = Array.from({ length: 2000 }, (_, step) => step / 100);

  it("blinks now and then, never for long", () => {
    const blinks = seconds.map((time) => blinkAt({ index: 3, time }));
    const closed = blinks.filter((lid) => lid > 0).length / blinks.length;
    assert.ok(closed > 0.01 && closed < 0.08, String(closed));
    assert.ok(blinks.every((lid) => lid >= 0 && lid <= 1));
  });

  it("jumps for joy, then lands exactly where it stood", () => {
    const heights = seconds.map((since) => jumpAt(since).lift);
    assert.ok(Math.max(...heights) > 0.3 && Math.min(...heights) >= 0);
    [-1, 0, 5, Number.POSITIVE_INFINITY].forEach((since) => {
      const { lift, turned } = jumpAt(since);
      assert.ok(lift < 1e-9 && Math.abs(Math.sin(turned * Math.PI)) < 1e-9, String(since));
    });
  });

  it("holds the building still, so the logo stays a logo", () => {
    const view = laptop(TEAM.name);
    const pose = poseAt({ index: 5, progress: TEAM.name, view, wake: 1 });
    const moved = alive(pose, { index: 5, floor: 0, time: 12.3, since: Number.POSITIVE_INFINITY, way: "up" });
    assert.deepEqual([moved.at, moved.turn], [pose.at, pose.turn]);
  });
});
