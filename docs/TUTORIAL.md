# Looking around the ship

A short guide to [Keel to Bridge](https://jro-d.github.io/marine-powersystem-project1/). The same guide opens in the simulator with the **Guide** button. Nothing can break: **Reset** puts everything back to how it started.

## Start with the whole ship

![The whole ship with nine group labels and three mode buttons](../public/tutorial/guide_start.jpg)

Drag to turn the ship, scroll to move closer, and drag with the right mouse button to move sideways. Pick **Power**, **Automation** or **Bridge and safety**. The hull turns see-through and shows the machines of that mode.

## Open a group

![The generation group with four diesel generators and their switches](../public/tutorial/guide_group.jpg)

The machines are in nine groups. Click a group, in the list or on the ship, to move the camera there and show its controls. Switches open and close breakers. **Start** and **Stop** work on generators and main engines.

## Click a machine

![Diesel generator 1 selected, with its details on the right](../public/tutorial/guide_machine.jpg)

A card on the right says what it does and what it is doing now. Its X, Esc, a second click or a click beside the ship closes it. **See inside** opens a model you can pull apart. **Machines** at the top lists all the models. Its search accepts typing mistakes and other names, such as "genset", and also finds tanks, instruments and rooms on the ship.

## Play a scene

![The blackout scene with its caption, showing the emergency generator](../public/tutorial/guide_scene.jpg)

**Scenes** shows what happens when something goes wrong. Each scene plays by itself and explains every step. You can pause a scene, end it, or open the diagram while it plays.

| Scene | What happens |
| :--- | :--- |
| Blackout and recovery | Every generator stops, and the ship brings its power back in stages |
| Short circuit | A fault on one 6.6 kV cable opens only the nearest breaker |
| Arc flash | Electricity jumps through the air inside a panel |
| Making a panel safe | Switched off, rolled out, locked, proved dead and earthed |
| Overloaded cable | Too much current for too long opens the breaker |
| Generator driven backwards | A generator without fuel becomes a motor and is disconnected |
| Generator loses its magnetic field | The voltage drops until its breaker opens |
| Transformer fault | One transformer fails and the other takes over |
| Earth fault on 6.6 kV | One wire touches the hull, and a resistor keeps the current small |
| Earth fault on 440 V | The first fault only gives an alarm |
| Follow a signal | A pressure in the engine room becomes a number on a screen |
| Connecting shore power | In port, the ship plugs in and its engines stop |

## Follow the power

![The diagram with nine groups and the lines between them](../public/tutorial/guide_diagram.jpg)

The **Diagram** starts with the nine groups. Click one to see its part of the electrical drawing, or open the whole diagram. In 3D, **Cables** shows the power flowing between the machines, and **Real wires** shows the cables themselves.

## Go into port

![The ship at the quay in the X-ray look, with the port substation, the shore cables and the piles under the quay](../public/tutorial/guide_port.jpg)

**In port**, at the top, puts the ship alongside in the port of Long Beach, California. Scroll out to see the whole port. **X-ray** dims it and shows the cables, drains and piles under the quay. The shore supplies the ship and its engines are stopped. Click the port substation, then use **Follow the supply** to go step by step to the ship's main board.

## Look into the tanks

![The ship's tanks in colour, with a list of their levels](../public/tutorial/guide_tanks.jpg)

In any mode, **Tanks** shows the fuel, ballast, oil and water tanks with their real levels. To fill or empty a ballast tank, first close the breaker of the ballast pump.

## Follow a signal

![Instruments on the ship, with the oil pressure and the path of its signal](../public/tutorial/guide_instruments.jpg)

In any mode, **Instruments** shows what measures pressure, temperature, level and flow. Click one to see how it works. Then use **Follow the signal** to go step by step to the control room. **See inside** opens a model you can pull apart. The instruments are drawn larger than life.

## Visit the control room

![The engine control room with its three live screens](../public/tutorial/guide_control.jpg)

While **Instruments** is on, choose **Go to the control room**. Its screens show the values, the oil system and the alarms of the running ship. Under **Motor starters** in the list, click a starter and press **Start** or **Stop** to watch its contactors. Click a symbol in the drawing to light up the real part. The scene **Standby oil pump** shows how the ship starts a second pump by itself.

## Read a piping diagram

The details of a pump, engine or tank show the pipes it belongs to. The pipes move while their pump runs. Click a symbol, and the ship flies to it. **See inside** shows the same diagram beside the opened machine.

## High voltage and safety

![The open high-voltage panel on the switchboard deck, with the list of exhibits](../public/tutorial/guide_hv.jpg)

In **Power**, the **High voltage** button shows one thing to look at for each topic of course 1. Click a name in the list. Most stand on the switchboard deck: a cut-open breaker, a permit board, an earth switch, a panel without its side. Others light up on the ship, such as all areas with high voltage. The scenes **Arc flash** and **Making a panel safe** play here too.

## Navigation bridge

In **Bridge and safety**, the **Bridge** button lifts the roof off the bridge. Click a device to see what it does. The radar, the chart, the compasses and the autopilot are live. Seven scenes play here: **Finding another ship**, **Autopilot holds the course**, **Measuring the depth**, **From sailing to anchored**, **Calling for help**, **Speaking on board** and **General alarm**.

Three buttons on the card change what it lists. **Navigation** is the first. **Radio** shows how the ship speaks with the world and calls for help. **On board** shows the telephones, the loudspeakers and the general alarm.

The details of every machine end with the rule behind it, in plain words.

## Rooms and safety equipment

![Deck 2 with the decks above it lifted off](../public/tutorial/guide_rooms.jpg)

The **Rooms** button shows the inside of the ship. Choose a deck, and everything above it lifts off. **All decks, front wall off** shows the whole house at once. Click a room to go closer.

The **Safety** button lists the fire safety and lifesaving equipment. Click a device to see where it hangs, how it works and the rule behind it. **See its parts** takes it apart.

Two scenes play here: **Fire in the engine room** and **Leaving the ship**.

## Walk through the ship

![The lines from the engine room to one emergency lamp in the house, drawn over the see-through ship](../public/tutorial/guide_connections.jpg)

The **Walk** button puts you on board. Click a lamp, a machine or a pipe to see what it is connected to. The ship turns see-through, and the lines show where the power comes from or where the pipe runs. **Power** and **Pipes** on the card change between the two. Press **Esc** to go on walking from the same spot, and **Esc** again to end the walk.

## What the colours mean

| Colour | Meaning |
| :--- | :--- |
| Green | As it should be |
| Amber | Switched off, or running on a reserve |
| Red | Tripped or without power |
| Empty | Resting until it is needed |

To take the pictures again, start the dev server and run `node scripts/qa/guide-pictures.mjs`.
