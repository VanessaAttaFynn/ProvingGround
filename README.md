# Proving Ground

A virtual 2024 Tesla Model 3 Performance on a night test track, built with Three.js.

## The question

**If a virtual car is given a real car's weight, power, grip and drag, will it perform like the real one?**

To find out, the virtual car does a full-power launch on a straight, dry road. Its times are then compared with times measured on the real car.

The first version gets close. All three times it had to predict are within a tenth of a second of the real car. It also has one clear mistake: it crosses the quarter mile about 5 mph too fast.

## Why this car

- **It is well documented.** The US Environmental Protection Agency (EPA) has a certification file for this exact version, with its weight, motor power and measured drag.
- **It has been tested independently**, at several speeds and not only 0–60 mph.
- **It is electric with a single gear.** There are no gear changes to simulate, so the first version can stay simple.

## The 3D model

The car is [Tesla Model 3 Performance (2024)](https://sketchfab.com/3d-models/tesla-model-3-performance-2024-c123cf3df2e14561a80c9ef5d88e3076) by geyges on Sketchfab. It was chosen because it is the right year and version, its wheels are separate so they can spin, and its size matches the real car:

| | 3D model | Real car |
| --- | --- | --- |
| Front wheel to back wheel | 2,875 mm | 2,875 mm |
| Length | 4,722 mm | 4,720 mm |
| Width with mirrors | 2,087 mm | 2,089 mm |
| Height | 1,446 mm | 1,431 mm |

The 3D model is only for looks. It has no effect on the results, which come from the numbers below.

## The data, and why it was chosen

| Data | Source | Why this source |
| --- | --- | --- |
| Weight, motor power, drag | [EPA certification file](https://dis.epa.gov/otaqpub/display_file.jsp?docid=60566&flag=1) | Official, and for this exact version |
| Real launch times | [Edmunds track test](https://www.edmunds.com/car-news/2024-tesla-model-3-performance-long-term-wrap-up.html) | Independent, with times at several speeds |
| Real dimensions | [EV Database](https://ev-database.org/car/2188/Tesla-Model-3-Performance) | Used only to check the 3D model |

**Why not Tesla's own 2.9 s claim?** It leaves out "rollout", the first foot or so of movement before the clock starts. [Edmunds times from a standstill](https://www.edmunds.com/car-news/2024-tesla-model-3-performance-full-rating.html), and so does this simulation, so the two can be compared fairly.

## What is simulated

**Inside the car**

| Condition | Value | Where it comes from |
| --- | --- | --- |
| Weight, empty | 1,839 kg (4,054 lb) | EPA file |
| Driver | 82 kg | Assumed |
| Tyre grip | 1.027 times the car's weight | Tuned |
| Power reaching the road | 363 kW | Tuned (the motors are rated at 380 kW in total) |
| Extra effort to spin the wheels and motors | 4% | Assumed |

**Outside the car**

| Condition | Value | Where it comes from |
| --- | --- | --- |
| Road | Straight, flat and dry | Chosen for the first test |
| Air resistance and rolling tyres | One combined drag formula | EPA file |
| Wind | None | Assumed |

**Not simulated yet:** power fading at high speed, battery charge and temperature, weight shifting between the wheels, tyre slip, suspension, wind and hills.

**For looks only:** the night lighting, the nose lifting at launch, and the braking after the finish line.

## The formulas

**1. Drag: what holds the car back.** `A` is mostly the tyres rolling and `C` is mostly the air. Speed `v` is in mph, and the answer is in pounds of force, which the code converts to newtons.

```math
F_{drag} = A + Bv + Cv^2 \qquad A = 39.03,\; B = 0.3014,\; C = 0.0143
```

**2. Push: what moves the car forward.** The tyres can only grip so hard, and the motors can only give so much power. The smaller of the two wins. Here `μ` is grip, `m` is the weight of car and driver in kg, `g` is gravity (9.81 m/s²), `P` is power in watts and `v` is speed in m/s.

```math
F_{push} = \min\left(\mu m g,\; \frac{P}{v}\right)
```

Grip is the limit up to about 67 km/h. After that, power is.

**3. Acceleration.** Whatever push is left after drag speeds the car up. The 1.04 is the extra effort to spin the wheels and motors.

```math
a = \frac{F_{push} - F_{drag}}{1.04\,m}
```

**4. Speed and distance.** These are updated 1,000 times a second, so `Δt` is 0.001 s.

```math
v_{new} = v + a\,\Delta t \qquad x_{new} = x + \frac{v + v_{new}}{2}\,\Delta t
```

The steps are always the same size, so a slow computer gets exactly the same times as a fast one.

**5. Difference from the real car.**

```math
\text{error} = \frac{\text{simulated} - \text{real}}{\text{real}} \times 100\%
```

## How the comparison works

1. **Start with official numbers.** Weight and drag come straight from the EPA file and are never adjusted.
2. **Tune only what is unknown.** Grip is set so that 0–30 mph matches, and power is set so that 0–60 mph matches.
3. **Predict the rest.** The other results are left to the simulation. They are never used for tuning.
4. **Compare and explain.** Every difference is shown, including the bad ones.

Matching a tuned result proves nothing, because it was set that way. **The predicted results are the real test.** Those real times were already known when the car was tuned, so this is not a blind test, but they had no part in setting the numbers.

## Results so far

| Test | Simulated | Real (Edmunds) | Error | |
| --- | --- | --- | --- | --- |
| 0–30 mph | 1.40 s | 1.4 s | 0.0% | Tuned |
| 0–60 mph | 3.00 s | 3.0 s | 0.0% | Tuned |
| 0–45 mph | 2.11 s | 2.2 s | −4.2% | **Predicted** |
| 0–75 mph | 4.17 s | 4.2 s | −0.8% | **Predicted** |
| Quarter mile, time | 11.09 s | 11.0 s | +0.8% | **Predicted** |
| Quarter mile, finishing speed | 128.4 mph | 123.7 mph | +3.8% | **Predicted** |

Edmunds rounds its times to a tenth of a second, so differences smaller than 0.05 s mean very little.

**What the mistake suggests.** The virtual car keeps full power all the way, but finishes too fast. The real car probably loses some power as its speed rises.

## Getting closer

The rule is to fix the cause, not the answer. Changing a number just to hide an error would make the table look better and the simulation worse.

1. Find the real car's power at each speed, and use that in place of one fixed number.
2. Run the same tests again. The finishing speed should drop towards 123.7 mph without being tuned to it.
3. Check higher speeds against a second tester, [Car and Driver](https://autos.yahoo.com/highland-tesla-model-3-performance-200000182.html), which published times up to 150 mph.

The aim is to land within the range that different testers measured, because even they do not get identical times.

## What comes next

| Plan | How it will be checked |
| --- | --- |
| Braking | Edmunds measured 109 ft (33.2 m) from 60 mph |
| Cornering grip | Edmunds measured 0.97 g |
| Battery use at different speeds | EPA and Edmunds consumption figures |
| Wet road, gravel and snow | No good test data found yet, so these will be marked "not validated" |
| A ghost car that follows the real times | Side by side with the virtual car |

**Is it a digital twin?** Not yet. It is a digital model of this *type* of car, checked against real tests. It would move towards a digital twin if it received data from one particular real car and kept updating to match it.

## Run it

```
npm install
npm run dev
```

The car model is not included, because its licence does not allow sharing it as a file. Download it from the link above as GLB and save it as `models/tesla_model_3_performance_2024.glb`.

Press **Launch** or the space bar, and drag to look around. To see the results without any graphics, run `npm run check`.

## Files

| File | What it does |
| --- | --- |
| `src/facts.js` | The real car's numbers, test results and sources |
| `src/physics.js` | The formulas above, with no drawing |
| `src/track.js`, `src/layout.js` | The road, lights and sky |
| `src/tesla.js` | The car model and its wheels |
| `src/panel.js` | Speed, timer and comparison table |
| `src/main.js` | Camera, and puts everything together |

## Credits

Car model by [geyges](https://sketchfab.com/geyges) on Sketchfab, under the [Sketchfab Standard licence](https://sketchfab.com/licenses). Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev).
