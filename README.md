# Marine Power System Simulator · V1

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2ea44f?style=flat&logo=github)](https://jro-d.github.io/marine-powersystem-project1/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=flat&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r186-black?style=flat&logo=three.js&logoColor=white)](https://threejs.org/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Classification Standard](https://img.shields.io/badge/Standard-IEC%2060092%20%2F%20SOLAS-orange?style=flat)](https://www.imo.org/)

An interactive, browser-based 3D digital twin and marine electrical power simulator modeling medium-voltage (6.6 kV) generation, symmetrical distribution, automated Power Management System (PMS) operations, numerical protective relaying, safety interlocks, and shaft generation aboard a **generic 400 m twin-engine container ship**.

> [!TIP]
> 🌐 **Live Web Application**: Launch the interactive simulator directly in your browser at **[https://jro-d.github.io/marine-powersystem-project1/](https://jro-d.github.io/marine-powersystem-project1/)**.

---

## ⚓ Project Overview

The **Marine Power System Simulator** is a full-featured educational platform engineered for marine engineers, Electro-Technical Officers (ETOs), naval architects, and maritime simulator instructors. It bridges the gap between abstract 2D single-line diagrams and physical shipboard equipment layouts by combining:

1. **Interactive 3D Vessel Machinery Spaces**: A spatial 3D model of the container vessel's hull, compartments, foundation chocks, equipment placement, and real-time animated electric power flow tracing.
2. **Complete Suite of 22 Standalone 3D CAD Teardown Digital Twins**: Dedicated interactive CAD models for every major machine on board—featuring continuous 0% to 100% exploded assembly sliders, internal X-Ray cutaways, 3D raycasting inspection, animated kinematics, and classification-accurate Bills of Materials (BOM).
3. **Synchronized Dynamic Single-Line Diagram (SLD)**: A zoomable, pan-enabled vector schematic displaying real-time busbar energization, circuit breaker contact positions, load currents, voltage drops, and bus frequency.
4. **Quasi-Steady-State PMS & Numerical Relaying Engine**: Real-time modeling of generator paralleling, synchroscope phase-angle slip, ANSI 25/32/40/51/67N protective relay tripping curves, High-Resistance Earthing (NER 381 Ω), SOLAS 5-stage blackout recovery cascades, and IEC 60092-503 5-step Lockout/Tagout (LOTO) workflows.

> [!NOTE]
> All electrical topologies, safety interlocks, and equipment ratings comply with **IEC 60092** (*Electrical installations in ships*), **SOLAS Chapter II-1** (*Construction – Structure, subdivision and stability, machinery and electrical installations*), and classification society guidelines (DNV, Bureau Veritas, Lloyd's Register).

---

## ✨ Key Features & Capabilities

### 1. Spatial 3D Vessel View
* **Translucent Machinery Hull & Engineered Grid Datum**: A translucent hull with dual-sided depth sorting reveals internal machinery compartments, tanktop chocks, and watertight bulkheads without geometry clipping. The **Solid** button in the vessel toolbar switches to the painted, textured hull.
* **Symmetrical Switchboard Architecture**: True-to-scale 6.6 kV Medium-Voltage and 440 V Low-Voltage main switchboards positioned athwartships with matching dimensional scale and cubicle compartmentalization.
* **Twin Engine, Twin Propeller**: Two 30 MW two-stroke main engines each turn their own four-blade, 9.8 m propeller in a twin-skeg stern. A 3 MW machine on each shaft generates for its own 6.6 kV bus section at sea (PTO) or boosts its propeller (PTI) through a two-way frequency converter. The ship can sail on one engine. The engines share one set of lube oil, cooling water and fuel pumps, a simplification.
* **Real Equipment Sizes**: Every equipment slot is stored in metres (`sizeM` in `src/vessel/general-arrangement.json`) and drawn at the same scale as the 400 m hull. The main engine and propeller follow published data; most other sizes are engineering estimates.
* **Real Wires View**: The **Real wires** button swaps the power flow for the physical cables: sheathed cables near true diameter, in parallel according to the circuit rating, on steel ladders with cleats and glands.
* **Manoeuvring & Steering**: Two 2.5 MW bow thrusters on different bus sections, and two steering power units: one on the main board, one on the emergency board.
* **Reefer Substations by Hold**: Four 6.6 kV / 440 V substations stand beside the containers they feed, so the long cable runs stay at 6.6 kV.
* **Lightweight Rendering**: Ship models are merged by material and shared between identical units. The teardown pages keep the full part-by-part models.
* **Active Power Flow Visualization**: Real-time cable tracing with glowing red energized conduits, pulsing yellow directional current particles, and de-energized standby pathways.

### 2. Standalone 3D CAD Teardown Digital Twins (22 Interactive Models)
Every equipment on board can be opened directly from the vessel view, the single-line diagram, or the unified catalog. Each teardown model provides:
* **Continuous LERP Explosion Slider**: Explode any machine smoothly from 0% (Fully Assembled) to 45% (Sub-Assemblies) to 100% (Fully Exploded) along physically accurate assembly axes.
* **X-Ray / Cutaway Viewing**: Toggle casing and enclosure opacity to inspect internal rotating shafts, vacuum interrupter ceramic bottles, transformer core laminations, or piston assemblies.
* **Interactive 3D Raycasting & Emissive Highlight**: Hover or click any part in 3D to trigger an active glow (`#f97316`), highlighting the component's name, classification material, and engineering role in the Bill of Materials.
* **Dynamic Bill of Materials (BOM)**: Real-time itemized parts table with part codes (`PRT-0X`), marine metallurgy descriptions, and component isolation toggles (`Iso`).
* **Operational Kinematics**: Interactive sliders and controls to spin impellers, reciprocate compressor pistons, rack circuit breaker trucks in and out, operate hydraulic steering rams, rotate radar scanners, and modulate ventilation dampers.

### 3. Dynamic Vector Single-Line Diagram (SLD)
* **Real-Time Electrical Topology**: Displays 6.6 kV primary generation, 440 V essential distribution, 220 V hotel/domestic circuits, and isolated 440 V / 24 V DC SOLAS emergency systems.
* **Pan, Zoom & Fit Controls**: Smooth vector navigation with responsive canvas auto-fitting and zoom presets.
* **Collapsible Standardized Legend**: IEC 60617 / IEEE symbology panel with color-coded busbar voltage references and class rule citations.
* **Interactive Breaker Switching**: Click any breaker to command trip or close operations with instant power-flow recalculation.

### 4. Advanced ETO & Power Management System (PMS) Automation
* **Generator Paralleling & Synchroscope Lab (`ANSI 25 / 25A`)**:
  * Real-time synchroscope needle dial with adjustable governor speed trim (`Gov −` / `Gov ＋`).
  * Manual breaker closure at "12 o'clock" or automated check-synchronizer sequencing within permissible tolerances: $|\Delta V| \le 5\%$, $|\Delta f| \le 0.35\text{ Hz}$, $|\Delta\theta| \le 15^\circ$.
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
* **IEC 60092-503 5-Step Lockout/Tagout (LOTO) & Permit to Work (PTW)**:
  * Strict safety interlock sequence required before opening high-voltage switchboard doors:
    $$\text{Trip VCB} \longrightarrow \text{Rack Out Truck} \longrightarrow \text{Padlock \& Tag} \longrightarrow \text{Prove Dead (Test Wand)} \longrightarrow \text{Close Earth Switch}$$

---

## 📦 Equipment Teardown Suite (22 Models)

The table below lists all 22 production 3D CAD digital twins integrated into the simulator:

| # | Equipment Model | Rating / Specs | Standards | Teardown Features & Kinematics |
| :-: | :--- | :--- | :--- | :--- |
| **01** | **6.6 kV Marine Diesel Generator (Argon)** | 2,500 kVA, 6.6 kV, 60 Hz, 720 RPM | IEC 60092-503, SOLAS II-1/40 | 12-cylinder V-engine, turbocharger, alternator rotor/stator, AVR excitation, resilient mount chocks. |
| **02** | **SOLAS Emergency Diesel Generator (EDG)** | 600 kW, 440 V, 60 Hz, 1,800 RPM | SOLAS II-1/43 | Radiator cooling, dual electric/hydraulic starters, independent fuel day tank, vibration dampers. |
| **03** | **6.6 kV HVSC Shore Power Reel & Switchboard** | 6.6 kV, 1,600 kVA, Cold Ironing | IEC/ISO/IEEE 80005-1 | Motorized cable spooling reel, slip ring assembly, pilot wire interlocking safety circuit breaker. |
| **04** | **3-Cubicle 6.6 kV Switchboard & VCB** | 6.6 kV, 1,250 A, 40 kA Breaking | IEC 62271-200, Form 4b | 3-bay line-up (Incomer, Bus-Tie, Feeder), withdrawable cassette truck, ceramic vacuum interrupters, automatic shutters. |
| **05** | **440 V Main LV Switchboard & Withdrawable ACB** | 440 V, 3,200 A, 65 kA Breaking | IEC 60947-2, IEC 60092-302 | 3-pole drawout Air Circuit Breaker, arc chutes, racking mechanism, busbar compartment. |
| **06** | **SOLAS Emergency Switchboard (ESB)** | 440 V / 220 V, 1,200 A, Auto-Transfer | SOLAS II-1/43 | Automatic Bus Transfer (ABT) interlocked breakers, non-blackout emergency bus, DC control rack. |
| **07** | **6.6 kV / 440 V Cast-Resin Distribution Transformer** | 1,500 kVA, Dyn11, Class F/H | IEC 60076-11 | Step-lap silicon steel core, vacuum-cast epoxy HV coils, temperature monitoring PT100 sensors. |
| **08** | **Marine Propulsion Inverter VFD** | 6,000 kW, 6.6 kV, 12-Pulse Topology | IEC 61800-4 | Phase-shifting transformer input, diode rectifier bridge, DC-link water-cooled foil capacitor bank, IGBT inverter phase legs. |
| **09** | **6,000 kW TEWAC Marine Propulsion Motor** | 6,000 kW, 6.6 kV, 140 RPM, Dual Winding | IEC 60092-503 | Water-cooled air heat exchanger, PT100 RTD stator windings, insulated sleeve bearings, grounding brush. |
| **10** | **Propulsion Shaftline & Ni-Al Bronze Propeller** | 650 mm dia. forged shaft, 4.8 m propeller | DNV Rules for Ships Pt.4 Ch.2 | 4-blade skewed Kaplan propeller, fairing cone, stern tube white metal bearings, mechanical face seals, plummer blocks. |
| **11** | **6.6 kV Bow Tunnel Thruster Assembly** | 1,200 kW, 6.6 kV, Athwartships Duct | SOLAS II-1 / Classification | Transverse tunnel casing, bevel gear pod, skewed Kaplan impeller, jaw coupling, vertical electric drive motor. |
| **12** | **440 V Cargo Reefer Switchboard & Socket Rack** | 440 V, 800 A, 32 A CEE 17 Outlets | ISO 1496-2, IEC 60309 | Weatherproof IP67 socket modules, individual 32 A thermal-magnetic breakers, pilot indicator lamps. |
| **13** | **40-Foot High-Cube ISO Reefer Container** | 40 ft HC, 380–460 V 3-Phase, −30°C to +30°C | ISO 668, ISO 1496-2 | Scroll refrigeration compressor, finned air condenser, evaporator fans, micro-channel coils, insulated sandwich walls. |
| **14** | **30 Bar Starting Air Compressor & Receiver Skid** | 30 bar (3.0 MPa), 45 kW, 2-Stage Skid | Class Rules (Machinery) | V-twin cast iron cylinders, concentric disc valves, intercooler & aftercooler, 1,000 L cylindrical air receiver. |
| **15** | **40 t Electro-Hydraulic Pedestal Deck Crane** | 40 t SWL @ 28 m outreach, 440 V | ILO Convention No. 152 | Slew bearing ring, planetary slew drive, luffing hydraulic cylinders, telescopic lattice boom, hoist winch drum. |
| **16** | **45 kW Axial Engine Room Vent Fan & Fire Damper** | 45 kW, 440 V, Reversible Aerofoil | SOLAS II-2/Reg 5 | Welded cylindrical duct, 8-blade cast aluminium aerofoil impeller, pneumatic fire damper with fusible link. |
| **17** | **Vertical Ballast Pump & 15 ppm OWS Skid** | 450 m³/h, 440 V, IMO MEPC.107(49) | MARPOL Annex I | Vertical split-case centrifugal pump, bronze impeller, 2-stage coalescer pack, oil content monitor (OCM). |
| **18** | **75 kW Centrifugal Cooling SW/FW Pump Skid** | 75 kW, 440 V, 250 m³/h @ 3.5 bar | IEC 60034-1, ISO 5199 | Volute casing, closed double-curvature bronze impeller, mechanical shaft seal, TEFC marine motor skid. |
| **19** | **440 V Marine Galley Board & Cooking Island** | 440 V / 220 V with Remote Shunt Trip | SOLAS II-2/Reg 5 | Marine deep fryers, induction range, stainless steel extraction canopy, ANSUL fire suppression shunt-trip breaker. |
| **20** | **Integrated Navigation Bridge Console & Radar** | Dual ECDIS, 24 RPM S-Band ARPA Radar | SOLAS V/19, IEC 62288 | Console desk modules, trackballs, rudder tiller, autopilot, gyro repeater, GMDSS VHF suite, turning radar scanner. |
| **21** | **Twin-Ram Electro-Hydraulic Steering Gear** | 1,200 kN·m torque, 440 V Dual PPU | SOLAS II-1/29 | Dual hydraulic rams, central rudder tiller, variable-delivery axial piston pumps, hunting gear feedback lever. |
| **22** | **24 V DC 600 Ah VRLA Battery Bank & Charger** | 24 V DC, 600 Ah, Dual Float/Boost Units | SOLAS II-1/42, IEEE 45 | Acid-resistant battery racks, AGM sealed cells, thyristor rectifier/charger, battery isolator switchboard. |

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

* **Sail on the shaft generators.** Set the telegraph to *Sea speed* and stop DG 1: the two shaft generators carry the ship alone.
* **Lose one engine.** Stop main engine 2: its shaft generator drops out and the ship slows down on the port shaft.
* **Slow down.** Drop the telegraph to *Slow*: the shaft becomes too slow to generate, so the PMS brings diesel generators online before the shaft generator stops supplying.
* **Boost the propeller (PTI).** Switch the shaft machine to *PTI boost*: the diesel generators now drive it as a motor.
* **Start both bow thrusters.** Each needs 2.5 MW to spare. A thruster shows *waiting for power* until enough generators are online.
* **Fill the reefer plugs.** Move the slider to 800 containers and watch the four substations and the generator loading.
* **Lose lube oil.** Open both lube oil pump breakers: both main engines shut down, the shaft generators go with them and standby generators take over.
* **Blackout.** The battery holds the bridge, the emergency generator feeds steering unit 2, and the five-stage recovery brings the plant back.

---

## 📁 Repository Directory Structure

```
marine-powersystem-project1/
├── .github/
│   └── workflows/
│       └── deploy.yml            # Automated GitHub Actions Pages deployment
├── docs/
│   └── TUTORIAL.md               # In-depth maritime electrical training manual
├── public/
│   ├── assemblies/
│   │   ├── universal_viewer.html # Data-driven Three.js 3D CAD Twin Viewer
│   │   └── tutorial.html         # Interactive in-app visual operating guide
│   ├── draco/                    # Draco decoder (from three/examples/jsm/libs/draco/gltf) for compressed GLBs
│   ├── manifests/
│   │   └── equipment_catalog.json# Technical catalog metadata for 3D equipment
│   ├── models/                   # Production 3D GLB models (machinery)
│   │   ├── blender-hull-V8C.glb  # Previous hull (V8-C feeder), no longer loaded by the app
│   │   ├── marine_propulsion_motor.glb
│   │   ├── marine_propeller_assembly.glb
│   │   ├── marine_drive.glb
│   │   ├── marine_transformer.glb
│   │   ├── marine_steering_gear.glb
│   │   └── *.glb
│   ├── teardowns/                # 22 interactive 3D CAD teardown simulators
│   │   ├── dg.html               # 6.6 kV 2,500 kVA Marine Diesel Generator
│   │   ├── vcb.html              # 3-Cubicle 6.6 kV Main Switchboard & VCB
│   │   ├── lv_acb.html           # 440 V 3,200 A LV Switchboard & ACB
│   │   ├── tx.html               # 6.6 kV / 440 V Cast-Resin Transformer
│   │   ├── propulsion_vfd.html   # 6,000 kW Propulsion VFD Inverter
│   │   ├── prop_motor.html       # 6,000 kW TEWAC Propulsion Motor
│   │   ├── prop_shaft.html       # Propulsion Shaftline & Propeller
│   │   ├── bow_thruster.html     # 1,200 kW Bow Tunnel Thruster
│   │   ├── steering_gear.html    # Twin-Ram Steering Gear
│   │   ├── edg.html              # 600 kW Emergency Diesel Generator
│   │   ├── esb.html              # SOLAS Emergency Switchboard
│   │   ├── shore_power.html      # 6.6 kV HVSC Shore Power Reel
│   │   ├── air_compressor.html   # 30 Bar Air Compressor Skid
│   │   ├── deck_crane.html       # 40 t Deck Crane
│   │   ├── vent_fan.html         # 45 kW Engine Room Vent Fan
│   │   ├── ballast_ows_pump.html # Ballast Pump & 15 ppm OWS Skid
│   │   ├── centrifugal_pump.html # 75 kW Centrifugal Cooling Pump
│   │   ├── galley.html           # 440 V Galley Board with Shunt Trip
│   │   ├── nav_bridge.html       # Bridge Console & S-Band Radar
│   │   ├── battery_24v.html      # 24 V DC Battery Bank & Charger
│   │   ├── reefer_board.html     # 440 V Reefer Distribution Board
│   │   └── reefer_container.html # 40 ft High-Cube ISO Reefer Container
│   └── tutorial/                 # Tutorial screenshot assets & visual figures
├── scripts/
│   ├── blender/                  # Parametric Python geometry generators
│   │   ├── hull_lib.py           # Previous V8 hull generator (reads the frozen v8c-*.json specs)
│   │   ├── generate_hull_v8c.py  # Previous V8-C feeder hull
│   │   ├── run-blender.mjs       # Finds Blender and runs generators (npm run build:hull:v8c)
│   │   ├── generate_propeller.py
│   │   ├── generate_propulsion_motor.py
│   │   ├── generate_transformer.py
│   │   ├── generate_steering_gear.py
│   │   ├── generate_pumps.py
│   │   ├── generate_all_consumers.py
│   │   └── kit.py                # Reusable Blender geometry & material kit
│   └── qa/                       # Layout check against the hull surface, screenshot utilities
├── src/
│   ├── core/
│   │   ├── network.ts            # Network graph, PMS logic & protective relays
│   │   └── sim-engine.ts         # Electrical solver, load specs & telemetry
│   ├── vessel/
│   │   ├── scene.ts              # Three.js scene, lighting, camera controls
│   │   ├── vessel.ts             # 3D hull, machinery foundations & animations
│   │   ├── gltf-loader.ts        # GLB loader with the Draco decoder
│   │   ├── twin-island/          # 400 m twin-island ship: hull form, painted/translucent looks, tanks
│   │   ├── cable-trays.json      # Cable trays, bulkhead transits and feeder routes
│   │   ├── general-arrangement.json # Single GA spec: decks, bulkheads, house, bays, equipment slots
│   │   ├── vessel-layout.ts      # Spatial coordinates & equipment placement
│   │   └── assets.ts             # Dynamic URL resolution for Pages hosting
│   ├── assemblies/               # Procedural assembly models & LOTO managers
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

* **Production Live Site**: **[https://jro-d.github.io/marine-powersystem-project1/](https://jro-d.github.io/marine-powersystem-project1/)**

The project includes an automated deployment pipeline via [GitHub Actions](.github/workflows/deploy.yml). Every push to the `main` branch automatically runs TypeScript typechecking, builds the optimized client bundle via Vite, and publishes the static artifacts to GitHub Pages with correct base path routing.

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

## 👨‍💻 Author & Repository

* **Owner / Developer**: [jro-d](https://github.com/jro-d)
* **Repository**: [https://github.com/jro-d/marine-powersystem-project1](https://github.com/jro-d/marine-powersystem-project1)
* **License**: [GNU General Public License v3.0 (GPLv3)](LICENSE) — Free and open-source for educational, research, and maritime training use.
