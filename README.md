# Keel to Bridge

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2ea44f?style=flat&logo=github)](https://jro-d.github.io/marine-powersystem-project1/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r186-black?style=flat&logo=three.js&logoColor=white)](https://threejs.org/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Classification Standard](https://img.shields.io/badge/Standard-IEC%2060092%20%2F%20SOLAS-orange?style=flat)](https://www.imo.org/)

An interactive, browser-based 3D digital twin and marine electrical power simulator modeling medium-voltage (6.6 kV) generation, symmetrical distribution, automated Power Management System (PMS) operations, numerical protective relaying, safety interlocks, and shaft generation aboard a **generic 400 m twin-engine container ship**.

> [!TIP]
> 🌐 **Web version**: An earlier version runs directly in your browser. It no longer updates with each change; new versions are built as a Windows app. Open it at **[https://jro-d.github.io/marine-powersystem-project1/](https://jro-d.github.io/marine-powersystem-project1/)**.

---

## ⚓ Project Overview

**Keel to Bridge** is a full-featured educational platform engineered for marine engineers, Electro-Technical Officers (ETOs), naval architects, and maritime simulator instructors. It bridges the gap between abstract 2D single-line diagrams and physical shipboard equipment layouts by combining:

1. **Interactive 3D Vessel Machinery Spaces**: A spatial 3D model of the container vessel's hull, compartments, foundation chocks, equipment placement, and real-time animated electric power flow tracing.
2. **Walking Tour with Connection View**: Walk through the ship, click a lamp, a machine or a pipe, and see where its power comes from or where the pipe runs, through the see-through hull.
3. **Equipment Viewer with 143 Detailed Models**: Pull any major machine or instrument on board, or a crane of the port, apart into its named parts, or focus on one part with the rest translucent.
4. **Synchronized Dynamic Single-Line Diagram (SLD)**: A zoomable, pan-enabled vector schematic displaying real-time busbar energization, circuit breaker contact positions, load currents, voltage drops, and bus frequency.
5. **Quasi-Steady-State PMS & Numerical Relaying Engine**: Real-time modeling of load sharing, automatic synchronizing, ANSI 32/40/50/51/67N/87T protection, High-Resistance Earthing (NER 381 Ω) and a five-stage blackout recovery.

> [!NOTE]
> All electrical topologies, safety interlocks, and equipment ratings comply with **IEC 60092** (*Electrical installations in ships*), **SOLAS Chapter II-1** (*Construction – Structure, subdivision and stability, machinery and electrical installations*), and classification society guidelines (DNV, Bureau Veritas, Lloyd's Register).

---

## ✨ Key Features & Capabilities

### Modes, Groups & Scenes
* **Three modes**: the simulator opens on the whole ship. **Power**, **Automation** and **Bridge and safety** each show their own machines and a short control panel. Machines and cables load the first time a mode needs them.
* **Nine groups**: all 68 machines belong to one of nine groups, in the panel, on the ship and in the diagram. A group shows one line of status, and opens to its controls.
* **At sea or in port**: a switch at the top puts the ship alongside in the port of Long Beach, California, with its port side to a container terminal. The ground is made of real aerial photos; the buildings and the cranes that stand still are simple 3D copies. **X-ray**, or following the shore supply from the port substation to Bus A, dims the port and opens the quay. The port loads the first time it is needed.
* **A working port**: three quay cranes, nine trucks and three yard cranes unload the ship and later load it again. Every container keeps its colour from the ship to its stack. Dock workers take out the twist locks, trucks wait in line, and the cranes roll from bay to bay. All speeds are those of real machines, about 30 containers an hour for each crane; **4× faster** speeds them up. The power system does not follow the cranes.
* **Scenes**: twenty-three events, from a short circuit to a fire in the engine room or a container on its way to the yard, play by themselves with a caption for each step.

### 1. Spatial 3D Vessel View
* **Translucent Machinery Hull & Engineered Grid Datum**: A translucent hull with dual-sided depth sorting reveals internal machinery compartments, tanktop chocks, and watertight bulkheads without geometry clipping. The **Solid** button in the vessel toolbar switches to the painted, textured hull.
* **Symmetrical Switchboard Architecture**: True-to-scale 6.6 kV Medium-Voltage and 440 V Low-Voltage main switchboards positioned athwartships with matching dimensional scale and cubicle compartmentalization.
* **Twin Engine, Twin Propeller**: Two 30 MW two-stroke main engines each turn their own four-blade, 9.8 m propeller in a twin-skeg stern. A 3 MW machine on each shaft generates for its own 6.6 kV bus section at sea (PTO) or boosts its propeller (PTI) through a two-way frequency converter. The ship can sail on one engine. The engines share one set of lube oil, cooling water and fuel pumps, a simplification.
* **Real Equipment Sizes**: Every equipment slot is stored in metres (`sizeM` in `src/vessel/general-arrangement.json`) and drawn at the same scale as the 400 m hull. The main engine and propeller follow published data; most other sizes are engineering estimates.
* **Real Wires View**: The **Real wires** button swaps the power flow for the physical cables: sheathed cables near true diameter, in parallel according to the circuit rating, on steel ladders with cleats and glands.
* **Live Tanks**: The **Tanks** button shows 32 tanks shaped by the hull, with liquid at its real level and the main pipes between them. Engines, generators and the boiler use up fuel, the purifier module cleans and refills the service tanks, and the ballast and bilge pumps move water while they have power. Volumes are calculated from the drawn shapes.
* **Instruments & Signal Paths**: The **Instruments** button shows 18 instruments for pressure, temperature, level and flow. Their readings follow the simulation. Click one to see it work in a live drawing, open its model, and follow its 4 to 20 mA signal through junction box and safety barrier through the signal cabinet and the PLC to the control room. The instruments are drawn larger than life, and their ranges and most values are typical examples.
* **Control Room, Starters & PLC**: The same button shows seven motor starters (star-delta, direct, soft and variable speed), a PLC, a network cabinet, a cooling water control valve, an alarm light and a see-through engine control room. Contactors close as motors start, and the three console screens show live values, the oil system and the alarms. When the lube oil pressure stays below 3 bar for six seconds, the PLC starts the standby pump. The bridge has its own alarm panel. Click a symbol in a wiring drawing to light up the real part. Starting times and limits are typical examples.
* **Piping Diagrams**: Lubricating oil, cooling water, fuel oil, and bilge and ballast. They stand in the details of each machine, tank and instrument they show, and beside the opened machine. Pipes move while their pump runs, and every symbol leads to the real thing.
* **High Voltage & Safety**: The **High voltage** button shows 22 exhibits for the 19 topics of course 1: vacuum and SF6 breakers cut open, an open 6.6 kV panel, an earth switch, a permit board, protective clothing, a synchronizing panel with live load bars, all high-voltage areas and the path of a short circuit. The details of every machine give the rule behind it in plain words. They are shortened for training and do not replace the full text.
* **Navigation Bridge**: The **Bridge** button lifts the roof off the bridge and shows 26 devices, each with its purpose, how it works, a drawing or live screen and the rule behind it. The radar, chart, compasses and autopilot are live: they follow the same sea, the same other ship and the real rudder. Four scenes show how another ship is found, how the autopilot holds a course, how the depth is measured and how a ship goes to anchor. The blackout scene also shows which bridge screens stay on.
* **Radio, Telephones & Alarms**: Two more lists on the bridge card add 19 devices. **Radio** covers the VHF, MF/HF and satellite sets, their aerials, the emergency beacon, the radar transponder and the lifeboat radios. **On board** covers the telephones, talkback, handheld radios, loudspeakers and the general alarm. Three scenes show a distress alert going to a satellite and the coast, calls taking their way through the ship, and the alarm sounding on every deck.
* **Rooms**: The **Rooms** button lifts a deck off the accommodation, so that people look down into it, or takes off the whole front wall like a doll's house. Every deck has its rooms, corridor, stairs and lift: the captain's suite, cabins, galley, mess rooms, laundry, hospital and more. The workshop, spare parts store, paint store, gas bottle store and CO₂ room are there too. Each deck loads when it is first opened, and equal cabins and furniture are drawn together.
* **Fire Safety & Lifesaving**: The **Safety** button lists 19 kinds of equipment, from the smoke detector to the lifeboat, placed where ships have them. Each has its purpose, how it works and the rule behind it, shortened for training. Two scenes play by themselves: a fire in the engine room, and the crew leaving the ship.
* **Open Sea & Life on Board**: The ship, *GCC*, is named after Gemini, ChatGPT and Claude, the AI tools used to build the simulator, with Claude's orange on its hull and all their colours on its funnels, logo and flags. At sea it sails through open water under a clear sky, with a thin haze only at the horizon. Waves, foam and wake pass at the ship's true speed: at full sea speed (18 knots) the ship passes its own length in about 43 seconds, and it glides on slowly when the engines stop. The water climbs the ship's sides and falls back with the swell and the ship's own motion, breaks into foam where it rises fast, and sends ripples outwards; the propellers leave a heaped, torn-up wake. Islands go by 8 to 20 km away, and three to five small fishing boats keep at least 1.5 km from the ship and 1 km from each other. With reduced motion switched on, the sea stands still. The bridge has open lookout wings, the rudders turn with the steering gear, and the accommodation ladder is half lowered beside a rope pilot ladder. Seafarers at true size stand at the bow, at the stern and on the bridge wing as lookout. Refrigerated containers are stacked beside the reefer substations, plugged into the lashing bridges. Three flags above the bridge carry the marks of Gemini, ChatGPT and Claude. The marks belong to their owners, and using them does not imply endorsement.
* **Manoeuvring & Steering**: Two 2.5 MW bow thrusters on different bus sections, and two steering power units: one on the main board, one on the emergency board.
* **Reefer Substations by Hold**: Four 6.6 kV / 440 V substations stand beside the containers they feed, so the long cable runs stay at 6.6 kV.
* **Lightweight Rendering**: The ship carries light versions of the equipment models: only what can be seen from outside, merged into one mesh per machine and shared between identical units. The equipment viewer loads the full part-by-part models.
* **Active Power Flow Visualization**: The **Cables** button shows live cables coloured by voltage, with pulses moving in the direction of the power. It is on in Power mode.

### 2. Equipment Viewer (143 Models)
Select any machine and press **See inside**, or open **Machines**. The viewer (`equipment.html`) shows one machine at a time:
* **Explode**: drag the slider, or press Assemble / Expand. The parts move apart in the order in which they are really taken off.
* **See inside**: makes the outer casing see-through without moving anything.
* **One part at a time**: click a part, its name on the model, or its name in the list. It stays solid while the rest turns to a faint outline, and its explanation is shown. Previous and Next step through the parts.
* **Labels**: the names of the main parts, on thin lines beside the machine. The other names appear when you point at a part. The assembled model also shows its real length, width and height, and larger machines have a seafarer 1.78 m tall beside them for scale.
* **All machines**: the list by group, with a search.

It works with a mouse, on a phone and with the keyboard, and it does not animate when the system asks for reduced motion.

### 3. Dynamic Vector Single-Line Diagram (SLD)
* **Overview First**: The diagram opens as nine groups with the lines between them. Click a group for its part of the drawing, or open the whole diagram.
* **Real-Time Electrical Topology**: Displays 6.6 kV primary generation, 440 V essential distribution, 220 V hotel/domestic circuits, and isolated 440 V / 24 V DC SOLAS emergency systems.
* **Pan, Zoom & Fit Controls**: Smooth vector navigation with responsive canvas auto-fitting and zoom presets.
* **Legend**: The voltage of each line colour.
* **Breakers**: Click any breaker for its details, and open or close it there.

### 4. Advanced ETO & Power Management System (PMS) Automation
* **Automatic Synchronizing**: A started generator synchronizes and closes its breaker by itself, then shares the load.
* **Numerical Protective Relay Engine**:
  * **ANSI 32 (Reverse Power)**: Trips generator circuit breaker when motoring load drops below $P < -5\%$ for $> 3.0\text{ s}$.
  * **ANSI 40 (Loss of Excitation / Under-Excitation)**: Trips when reactive power $Q < -20\%$ and bus voltage drops below $85\%$ for $> 1.5\text{ s}$.
  * **ANSI 51 (IDMT Overcurrent)**: Models the standard IEC 60255 inverse-time curve:
    $$t = \frac{0.14}{(I / I_s)^{0.02} - 1}$$
  * **ANSI 67N (Directional Ground Fault)**: High-Resistance Earthing with a Neutral Earthing Resistor ($R_{\text{NER}} = 381\ \Omega$) limits single-phase fault currents to $10.0\text{ A}$, triggering selective alarm without instantaneous trip.
* **2-Stage Preferential Load Shedding**:
  * Automatic trip of non-essential loads (air conditioning, galley and reefer substations first, then ballast and small galley loads) upon sustained generator overload ($> 105\%$ for $10\text{ s}$ or $> 115\%$ for $3\text{ s}$).
* **SOLAS Chapter II-1/43 5-Stage Blackout Recovery Waterfall**:
  * Sequential load-restoration cascade preventing secondary cascading blackouts upon total loss of main power.
* **Zero-Break Navigation UPS Battery Bridging (SOLAS II-1/42 & 43)**:
  * 24 V DC 600 Ah VRLA battery bank with dual float/boost chargers ensuring continuous, zero-break supply to wheelhouse navigation, ECDIS, S-band radar, gyrocompass, and GMDSS during blackout.

---

## 📦 Equipment Models (143)

| Group | Models |
| :--- | :--- |
| Propulsion | Two-stroke main engine, shaft generator / motor, propeller and shaft line, bow thruster, steering gear |
| Generation and storage | Diesel generator set, emergency generator, 24 V battery and charger, battery container, shore power cable reel |
| Switchboards and conversion | 6.6 kV main, 440 V main and 440 V emergency switchboards, motor control centre, shaft generator converter, dry-type transformer, reefer socket board, 220 V distribution board |
| Pumps | Sea water cooling, fire, ballast, bilge, lubricating oil and fuel pumps, oily water separator |
| Engine room auxiliaries | Purifier, starting air compressor, boiler, chiller, supply fan |
| Instruments and signals | Dial gauge, pressure transducer, pressure and differential pressure transmitters, resistance thermometer, thermocouple, radar level transmitter, float switch, sight glass, fuel and magnetic flow meters, junction box, safety barrier, handheld communicator, signal cabinet |
| Control and starters | Direct-on-line, star-delta and soft starters, variable speed drive, contactor, overload relay, PLC, network cabinet, control valve with positioner, alarm light and horn, control room console, bridge alarm panel |
| High voltage and safety | Shock path through a body, barrier and signs, permit board, arc flash suit, rescue point, key safe with padlocks, vacuum and SF6 breakers cut open, open high-voltage panel, earth switch, portable earths, insulation tester, thermal camera, generator with an earth fault, synchronizing panel |
| Bridge and navigation | Steering stand, engine telegraph, chart table, bridge chair, gyro compass, magnetic compass, compass repeater, ship identification system, satellite receiver, echo sounder, speed log, voyage recorder, watch alarm, navigation light, searchlight, whistle, wind sensor |
| Radio and communication | Radio station, VHF radio, MF/HF radio, satellite terminal, NAVTEX receiver, radio aerials, emergency beacon, radar transponder, survival craft radio, UHF handheld radio, telephone exchange, ship telephone, sound-powered telephone, talkback station, loudspeakers, announcement and alarm rack, general alarm panel, alarm bell, light column |
| Bridge, deck and accommodation | Navigation console, radar scanner, refrigerated container, LED light fitting |
| Accommodation and galley | Galley range, fan oven, galley refrigerator, cold store cooling unit, dishwasher, washing machine, tumble dryer, lift, air handling unit |
| Fire safety and lifesaving | Smoke, heat and flame detectors, manual call point, fire alarm panel, CO₂ cylinder bank, CO₂ release cabinet, fire door, fire extinguisher, fire hydrant with hose, breathing apparatus, firefighter's outfit, escape breathing set, escape route light, lifeboat with launching gear, liferaft, lifejacket, immersion suit, lifebuoy |
| Port and cranes | Quay crane, yard crane, terminal truck with trailer |

The models are generic, not copies of a brand. They are drawn by Python scripts in `scripts/blender/equipment/`. To rebuild them:

```bash
npm run build:equipment                      # all models
npm run build:equipment -- cooling_pump      # one model
blender -b --factory-startup -P scripts/blender/equipment/touch.py -- gyro_compass   # exact test: which parts still cross on the way
node scripts/qa/equipment-moves.mjs http://localhost:5173/equipment.html      # when each part moves, so that none passes through another
node scripts/qa/equipment-pictures.mjs http://localhost:5173/equipment.html   # pictures for the list
```

The last two need the dev server running. `--view` or `--ship` after the `--` builds only the viewer models or only the light ones.

The soft shadows inside the ship are worked out beforehand from where everything stands. After rooms, furniture or machines have changed, and with the dev server running: `npm run build:shade -- http://localhost:5173`. With `--check` it only says how far the files are from the ship as it is.

Each model is written twice: every part to `public/models/equipment/` for the viewer, and a light version to `public/models/ship/` for the vessel view. The deck gear (anchors, windlasses, winches, fairleads, lifeboats) is in `deck.py` and only drawn on the ship. So is the furniture of the rooms, in `furniture.py`. `casing.py` names the outer parts that **See inside** makes see-through, and `src/equipment-review/moves.json` says when each part moves (`when`), and for a few parts a small extra shift out of the way (`by`). `equipment-moves.mjs` proposes these moves, some were then set by hand, and `touch.py` checks the result in 100 steps. Fully apart (100%), no two parts that have moved away from each other may still touch: `touch.py` then ends with an error.

The seafarer (`public/models/people/seafarer.glb`) is drawn by `scripts/blender/people/seafarer.py`. The body starts from the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, body shapes and skeleton, which are released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (sections C and D of its `LICENSE.md`). The program code of MakeHuman is not used. The face is an even mix of the base shapes and shows no real person. The suit, helmet, gloves, shoes and radio are made here. To rebuild it, put `base.obj`, `default.mhskel`, `default_weights.mhw` and the four `.target` files named in `body.py` in one folder, then:

```bash
blender -b -t 6 --factory-startup -P scripts/blender/people/seafarer.py -- <that folder>
blender -b -t 6 --factory-startup -P scripts/blender/people/figures.py -- <that folder>   # the lighter crew
```

`crew.glb` holds the same person with fewer faces, in the poses of the crew on deck and in the scenes (`figures.py`). `lookout.glb` is the lookout on the bridge wing with the binoculars in both hands (`lookout.py`). The same body also shapes the arc flash suit, the firefighter's outfit and the immersion suit.

---

## ⚡ Electrical Distribution Architecture

The single-line diagram below shows the high-voltage medium-voltage distribution network, dual step-down transformers, symmetrical 440 V switchboards, 220 V sub-boards, and the autonomous SOLAS emergency system:

```mermaid
flowchart TD
    subgraph SHAFT ["Main propulsion"]
        ME["Main engine 1 · two-stroke diesel · 30 MW"] <--> SG["Shaft generator / motor 1 · 3 MW"]
        SG --> Prop["Port propeller · 4 blades · 9.8 m"]
        ME2["Main engine 2 · two-stroke diesel · 30 MW"] <--> SG2["Shaft generator / motor 2 · 3 MW"]
        SG2 --> Prop2["Starboard propeller · 4 blades · 9.8 m"]
        SG <-->|PTO generates · PTI boosts| Conv["Two-way frequency converter 1"]
        SG2 <-->|PTO generates · PTI boosts| Conv2["Two-way frequency converter 2"]
    end

    subgraph HV ["6.6 kV main switchboard"]
        Conv <-->|SG 1 VCB| BusA["6.6 kV Bus A (Port)"]
        Conv2 <-->|SG 2 VCB| BusB
        DG12["DG 1 and DG 2 · 3.5 MW each"] --> BusA
        Shore["Shore connection"] -.->|Interlocked| BusA
        BusA <-->|Bus tie VCB| BusB["6.6 kV Bus B (Starboard)"]
        DG34["DG 3 and DG 4 · 3.5 MW each"] --> BusB
        BESS["Hybrid battery · 1.2 MW"] <--> BusB
    end

    subgraph HEAVY ["6.6 kV consumers and substations"]
        BusA --> Bow1["Bow thruster 1 · 2.5 MW"]
        BusB --> Bow2["Bow thruster 2 · 2.5 MW"]
        BusA --> RAC["Reefer substations A and C · 1.5 MVA each"]
        BusB --> RBD["Reefer substations B and D · 1.5 MVA each"]
        BusA --> TxA["TX A · 2.5 MVA"]
        BusB --> TxB["TX B · 2.5 MVA"]
    end

    subgraph LV ["440 V main switchboard"]
        TxA --> LVA["440 V Bus A (Port)"]
        TxB --> LVB["440 V Bus B (Starboard)"]
        LVA <-->|Bus tie ACB| LVB
        LVA --> MCC1["MCC 1 · cooling 1, lube 1, fresh water 1, purifiers, air compressor, air conditioning"]
        LVB --> MCC2["MCC 2 · cooling 2, lube 2, fresh water 2, fuel, boiler, engine room fan"]
        LVA --> PortLoads["Steering unit 1 · fire pump 1 · galley"]
        LVB --> StbdLoads["Fire pump 2 · ballast · bilge"]
    end

    subgraph HOTEL ["220 V sub-boards"]
        LVA --> ConA["TX CON A"] --> C220A["220 V Bus A · lighting, small galley"]
        LVB --> ConB["TX CON B"] --> C220B["220 V Bus B · navigation bridge"]
        C220A <--> C220B
    end

    subgraph EMERGENCY ["Emergency supply"]
        LVA -->|Normal feed| ESB["440 V emergency switchboard"]
        EDG["Emergency generator · 600 kW"] -->|After a blackout| ESB
        ESB --> Steer2["Steering unit 2"]
        ESB --> EFire["Emergency fire pump"]
        ESB --> TxEm["TX EM"] --> ELights["Emergency lighting and bridge supply"]
        ESB --> UPS["24 V battery and radios"]
    end
```

---

## 🔬 Things to Try

* **Sail on the shaft generators.** Set the speed order to *Sea speed* and stop DG 1: the two shaft generators carry the ship alone.
* **Lose one engine.** Stop main engine 2: its shaft generator drops out and the ship slows down on the port shaft.
* **Slow down.** Set the speed order to *Slow*: the shaft becomes too slow to generate, so the PMS brings diesel generators online before the shaft generator stops supplying.
* **Boost the propeller (PTI).** Switch a shaft generator to *Boost*: the diesel generators now drive it as a motor.
* **Start both bow thrusters.** Each needs 2.5 MW to spare. A thruster shows *Waiting for power* until enough generators are online.
* **Fill the reefer plugs.** Move the slider to 800 containers and watch the four substations and the generator loading.
* **Lose lube oil.** Open both lube oil pump breakers: both main engines shut down, the shaft generators go with them and standby generators take over.
* **Watch a pressure fall.** Click *Oil pressure, port* in the instrument list and open both lube oil pump breakers: gauge, current and screen fall together.
* **Start a motor.** Click *Lube oil pump 2* under *Motor starters* and press *Start*: watch the star contactor hand over to the delta contactor.
* **Let the ship help itself.** Play the scene *Standby oil pump*: a worn pump loses pressure, and the PLC starts the other one.
* **Make a panel safe.** Play the scene: the breaker rolls out, the padlock goes on and the earth switch closes on the open panel.
* **Plug in.** Go *In port*, open Generation and unplug the shore supply: diesel generators 1 and 2 take over without a break. Plug it in again to stop them.
* **Blackout.** Play the scene: the battery holds the bridge, the emergency generator feeds steering unit 2, and the five-stage recovery brings the plant back.

---

## 📁 Repository Directory Structure

```
marine-powersystem-project1/
├── .github/
│   └── workflows/
│       └── deploy.yml            # Updates the website, only when started by hand
├── equipment.html                # Equipment viewer (code in src/equipment-review)
├── docs/
│   └── TUTORIAL.md               # Short guide to looking around the ship
├── public/
│   ├── assemblies/
│   │   └── tutorial.html         # The same guide, opened in the app
│   ├── draco/                    # Draco decoder (from three/examples/jsm/libs/draco/gltf) for compressed GLBs
│   ├── models/
│   │   ├── equipment/            # Detailed equipment models, for the viewer
│   │   ├── ship/                 # Light versions, for the vessel view
│   │   └── blender-hull-V8C.glb  # Previous hull (V8-C feeder), no longer loaded by the app
│   └── tutorial/                 # Pictures for the guide (scripts/qa/guide-pictures.mjs)
├── scripts/
│   ├── blender/                  # Parametric Python geometry generators
│   │   ├── hull_lib.py           # Previous V8 hull generator (reads the frozen v8c-*.json specs)
│   │   ├── generate_hull_v8c.py  # Previous V8-C feeder hull
│   │   ├── run-blender.mjs       # Finds Blender and runs generators (npm run build:hull:v8c)
│   │   ├── equipment/            # Current equipment models (npm run build:equipment)
│   │   ├── generate_propeller.py # This and the generators below made the previous equipment models
│   │   ├── generate_propulsion_motor.py
│   │   ├── generate_transformer.py
│   │   ├── generate_steering_gear.py
│   │   ├── generate_pumps.py
│   │   ├── generate_all_consumers.py
│   │   └── kit.py                # Reusable Blender geometry & material kit
│   └── qa/                       # Layout check against the hull surface, screenshot utilities
├── src/
│   ├── core/
│   │   ├── groups.ts             # The nine groups, the three modes and what each machine is doing
│   │   ├── scenes.ts             # Self-playing scenes and their captions
│   │   ├── port.ts               # What stands on the quay, and the path of the shore supply
│   │   ├── instruments.ts        # Instruments, their readings and the path of each signal
│   │   ├── control.ts            # Motor starters, the PLC program and the control valve
│   │   ├── hv.ts                 # High-voltage exhibits, topic by topic
│   │   ├── bridge.ts             # Bridge devices, the steering of the ship and what the radar sees
│   │   ├── radio.ts              # Radio sets, telephones and alarms, and what is being sent
│   │   ├── rooms.ts              # Every room: where it is, what stands in it and which machines are there
│   │   ├── safety.ts             # Fire safety and lifesaving equipment, its places on board and its rules
│   │   ├── drill.ts              # What the three emergency scenes show
│   │   ├── port-work.ts          # Cranes, trucks and containers at work in port, in numbers only
│   │   ├── rules.ts              # The rule behind each machine
│   │   ├── network.ts            # Network graph, PMS logic & protective relays
│   │   └── sim-engine.ts         # Electrical solver, load specs & telemetry
│   ├── equipment-review/         # Equipment viewer: exploded and focus views
│   ├── vessel/
│   │   ├── scene.ts              # Three.js scene, lighting, camera controls
│   │   ├── long-beach.ts         # The port by daylight: aerial map, buildings, yard and cranes, loaded in port
│   │   ├── port.ts               # The shore supply and the X-ray look under the quay, loaded in port
│   │   ├── quay-crane.ts         # The frame of the quay crane that both of them draw
│   │   ├── port-machines.ts      # Shapes of the cranes, trucks and trailers at work
│   │   ├── instruments.ts        # Instruments and signal cables on the ship, loaded when shown
│   │   ├── hv.ts                 # High-voltage exhibits on the ship, loaded when shown
│   │   ├── bridge.ts             # Bridge devices on the ship, loaded when shown
│   │   ├── radio.ts              # The way of a distress alert, a call and the general alarm
│   │   ├── surroundings.ts       # Water moved at the ship's true speed
│   │   ├── open-sea.ts           # Sky, thin haze at the horizon, distant islands and fishing boats
│   │   ├── hull-water.ts         # The water round the ship: waves, ripples and foam, worked out cell by cell
│   │   ├── vessel.ts             # 3D hull, machinery foundations & animations
│   │   ├── gltf-loader.ts        # GLB loader with the Draco decoder
│   │   ├── twin-island/          # 400 m twin-island ship: hull form, painted/translucent looks, deckhouses, rudders, crew, tank shapes, liquid and pipes
│   │   ├── cable-trays.json      # Cable trays, bulkhead transits and feeder routes
│   │   ├── general-arrangement.json # Single GA spec: decks, bulkheads, house, bays, equipment slots
│   │   ├── vessel-layout.ts      # Spatial coordinates & equipment placement
│   │   └── assets.ts             # Dynamic URL resolution for Pages hosting
│   ├── sld-overview.ts           # The diagram as nine groups
│   ├── diagrams.ts               # Piping diagrams
│   ├── main.ts                   # Application entry point & DOM event wiring
│   └── style.css                 # Clean maritime styling & responsive layout
├── index.html                    # Application main HTML host
├── package.json                  # Dependencies & npm scripts
├── tsconfig.json                 # TypeScript compiler configuration
└── vite.config.ts                # Vite bundler configuration
```

---

## 🛠️ Installation & Local Development

### System Requirements
* **Node.js**: v20.19.0 or v22.12.0+
* **npm**: v10+
* **Modern Web Browser**: Chrome, Edge, Firefox, or Safari with WebGL 2.0 support.

### Setup Instructions
1. **Clone the repository**:
   ```bash
   git clone https://github.com/jro-d/marine-powersystem-project1.git
   cd marine-powersystem-project1
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the local development server**:
   ```bash
   npm run dev
   ```
   Open **http://localhost:5173/** in your web browser.

4. **Verify layout bounds & equipment clearances**:
   ```bash
   npm run check:layout
   ```
   It checks every equipment model against the hull surface the app draws (`src/vessel/twin-island/hull-form.ts`), that each
   machinery item stands in the compartment `src/vessel/general-arrangement.json` names for it, clear of the bulkheads, and
   that every cable route in `src/vessel/cable-trays.json` stays inside the ship and crosses bulkheads only at a transit.

5. **Compile for production**:
   ```bash
   npm run build
   npm run preview
   ```

---

## 🚀 Deployment & Continuous Integration

* **Website (earlier version)**: **[https://jro-d.github.io/marine-powersystem-project1/](https://jro-d.github.io/marine-powersystem-project1/)**

The website does not update when something is merged. It can still be updated by hand with the "Run workflow" button of [Deploy to GitHub Pages](.github/workflows/deploy.yml).

New versions are built as two Windows apps that can be open side by side, each with its own icon and saved data:

| App | Built from | Commands |
|---|---|---|
| Keel to Bridge | `main` on GitHub | `npm run app:build:stable`, then `npm run app:install:stable` |
| Keel to Bridge Preview | The files in the current folder, committed or not | `npm run app:build:preview`, then `npm run app:install:preview` |

Building needs Node.js, Rust and, on Windows, the C++ build tools or MinGW. Installers and compiled parts are kept in `.keel-to-bridge` in your user folder.

---

## 📜 Regulatory Standards & Technical References

* **IEC 60092-503**: Electrical installations in ships — Special features: AC supply systems with voltages in the range of 1 kV up to and including 15 kV.
* **IEC 60092-302**: Low-voltage switchgear and controlgear assemblies.
* **IEC 60255**: Measuring relays and protection equipment (Standard Inverse IDMT curves).
* **IEC/ISO/IEEE 80005-1**: High Voltage Shore Connection (HVSC) Systems — Cold Ironing.
* **SOLAS Chapter II-1 / Part D**: Electrical installations — Regulations 40 to 45 (Main source, Emergency source, Starting arrangements, and Electrical precautions).
* **SOLAS Chapter II-2 / Regulation 5**: Fire safety measures — Remote emergency shutdown of galley equipment and ventilation fans.
* **IMO MEPC.107(49)**: Revised guidelines and specifications for pollution prevention equipment for machinery space bilges of ships.
* **ISO 1496-2 / ISO 668**: Series 1 freight containers — Specification and testing for thermal containers.

---

## 🛰️ Port Map Sources

* **Aerial photos**: National Agriculture Imagery Program (NAIP), U.S. Department of Agriculture, also distributed by the U.S. Geological Survey. Taken on 6 May 2024 at 0.6 m per pixel. Public domain. Tiles `ca_m_3311814_se`, `ca_m_3311815_sw`, `ca_m_3311815_se`, `ca_m_3311822_ne`, `ca_m_3311823_nw` and `ca_m_3311823_ne` ([USGS image service](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer)). The photos were turned to suit the ship and scaled down. Ships, cranes and containers were painted out at our own berth and yard.
* **Buildings**: outlines and heights from USA Structures, Oak Ridge National Laboratory and FEMA Geospatial Response Office, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([data](https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/USA_Structures_View/FeatureServer)). Simplified; only the larger ones are used, and unknown heights are estimated.
* **Shore supply**: the container terminal at Middle Harbor in the same port is fed at [12 kV](https://www.ecmweb.com/project-spotlight/california-modernizes-port-lessen-emissions-and-improve-capacity), and ships there connect at [6.6 kV](https://www.helixelectric.com/?p=2741). The ship in the simulator lies at Pier T, where the same voltages are assumed.
* The port is for teaching only. Do not use it for navigation.

## 👨‍💻 Author & Repository

* **Owner / Developer**: [jro-d](https://github.com/jro-d)
* **Repository**: [https://github.com/jro-d/marine-powersystem-project1](https://github.com/jro-d/marine-powersystem-project1)
* **License**: [GNU General Public License v3.0 (GPLv3)](LICENSE) — Free and open-source for educational, research, and maritime training use.
