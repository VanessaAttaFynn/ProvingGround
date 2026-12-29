// The simulated car: pushes, drag, speed and distance. No drawing in here.
import { CAR, DRIVER, SPINNING_PARTS, TESTS, TUNED } from './facts.js';

export const MPH = 0.44704; // metres per second in 1 mph
const GRAVITY = 9.81;
const STEP = 0.001; // the car is worked out 1000 times a second
const STOPPING = 7; // m/s², a firm but ordinary stop after the run

// Tyres rolling plus air pushing back, in newtons.
export function dragForce(speed) {
  const { A, B, C } = CAR.drag;
  const v = speed / MPH;
  return (A + B * v + C * v * v) * 4.4482216;
}

export function createSimulation(tuned = TUNED) {
  const mass = CAR.mass + DRIVER;
  const car = { state: 'ready', time: 0, speed: 0, distance: 0, acceleration: 0, results: {} };
  let spare = 0;

  function step() {
    const before = { speed: car.speed, distance: car.distance };
    if (car.state === 'running') {
      const mostGrip = tuned.grip * mass * GRAVITY;
      const mostPower = tuned.power / Math.max(car.speed, 0.1); // the same power pushes less at higher speed
      const push = Math.min(mostGrip, mostPower);
      car.acceleration = (push - dragForce(car.speed)) / (mass * SPINNING_PARTS);
    } else {
      car.acceleration = -STOPPING;
    }
    car.speed = Math.max(0, car.speed + car.acceleration * STEP);
    car.distance += ((before.speed + car.speed) / 2) * STEP;

    if (car.state === 'running') {
      for (const test of TESTS) {
        if (car.results[test.id]) continue;
        const [was, is, goal] = test.metres
          ? [before.distance, car.distance, test.metres]
          : [before.speed, car.speed, test.mph * MPH];
        if (is >= goal) car.results[test.id] = { time: car.time + STEP * ((goal - was) / (is - was)), speed: car.speed };
      }
      car.time += STEP;
      if (TESTS.every((test) => car.results[test.id])) car.state = 'stopping';
    } else if (car.speed === 0) {
      car.state = 'finished';
      car.acceleration = 0;
    }
  }

  return {
    car,
    launch() {
      Object.assign(car, { state: 'running', time: 0, speed: 0, distance: 0, acceleration: 0, results: {} });
      spare = 0;
    },
    // Moves the car forward by real seconds, always in the same small steps,
    // so a slow computer gets exactly the same times as a fast one.
    advance(seconds) {
      if (car.state !== 'running' && car.state !== 'stopping') return;
      spare += seconds;
      while (spare >= STEP && car.state !== 'finished') { step(); spare -= STEP; }
    },
  };
}
