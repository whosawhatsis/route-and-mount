# FIRST Wiring Workbench

Interactive, browser-local FRC electronics layout prototype. No dependencies or build step. Edits stay in the open browser and can be saved as portable JSON.

## Run

From this directory, run `npm start` and open http://127.0.0.1:4173. Run `npm test` for geometry, DXF, project validation and inventory checks.

## Features

- Multiple independent boards with editable rectangle dimensions in inches or millimeters.
- SVG/ASCII DXF sketch outline import. Disconnected contours become boards, nested contours become cutouts. Original relative panel positions are preserved. Choose coordinate units explicitly and verify imported dimensions.
- Searchable catalog: 151 entries including 127 named hardware/accessory records and 24 generic allowance records. Sources are the 2026 TU22 manual and official FIRST 2027 announcements, checked December 4, 2026. The 2027 manual is pending. roboRIO is omitted by request.
- Parts can be placed, dragged, rotated, resized to measured envelopes, duplicated, reassigned to boards, and nudged with arrow keys. Drag a board label to move its parts together.
- Route power pairs (red/black), twisted CAN pairs (yellow/green), three-phase bundles, Ethernet and signal connections. Conductor colors, gauge, insulation OD, minimum bend radius and service allowance are editable. Widths use physical SVG dimensions. Circular bends replace sharp corners; constrained radii are flagged.
- Front/back component mounting, mirrored back-side geometry in a fixed front-coordinate datum, dashed back routes and selectable side views. Pass-through nodes create holes tied to board coordinates and switch route side. Break indicators identify unmeasured inter-board spans.
- Rotation via degree entry, 90° action, R shortcut or drag handle (Shift snaps to15°); terminals and wires follow.
- Board-edge, cutout and component-overlap checks. Undo/redo, local browser autosave, portable JSON save/open.

## Connections and agent controls

Connections accepts a table, CSV or JSON. A distribution branch requires `breakerAmps`; the source may be just a part ID, a specific `part.port`, or an interchangeable `part.@class`. A bare distribution source selects only verified breaker-compatible banks. Connections are saved without selecting outputs; **Autoroute** chooses the still-interchangeable outputs. Explicit ports remain fixed.

```csv
name,from,to,kind,awg,breakerAmps
Intake power,pdh,intake.power,power,12,40
Intake CAN,core.can0,intake.can,can,22,
```

The dialog lists the current project's exact IDs. Source port assignments minimize total XY Manhattan distance across a class; the subsequent router uses obstacle-aware bend-aware search and parallel corridor preferences. It preserves manual vias and schematic breaks, reporting routes requiring manual work. It does not guarantee a globally optimal harness or route every crowded layout. Orthogonal routing leaves connectors along the nearest component-edge normal. Non-right-angle component rotation needs a short normal escape before global X/Y routing.

Agent controls expose the live project through WebMCP where supported and `window.FIRSTWiring.execute(toolName,input)` elsewhere. Tools: `wiring_get_project`, `wiring_get_library`, `wiring_apply_actions`, `wiring_autoroute`. The JSON action panel uses the same API. Batches are validated atomically and edits join normal undo history. The interface operates on the open browser layout; there is no remote persistent project server.

Protected power feeds for Systemcore and VH-109 are prepopulated once both a supported distributor and device exist. Policy metadata records source, season and whether the recipe is a published rule, vendor guidance or planning default. Current planning defaults target2027. The published2026 VH-109 direct DC recipe uses dedicated protected unswitched10A power, with a documented PDP1 shared-fuse exception. Production Systemcore uses Bridge power; its10A prototype feed is provisional, not a verified2027 fuse rule. Deleting a required feed recreates its logical recipe. Existing feeds are preserved for review, not silently rewired.

Limelight4,3G,3 and USB-only3A, plus SWYFT CANnect Inject/Direct V2, are available in the named library. Their vendor status is kept separate from manual-named hardware. CANnect RJ45 carries CAN plus sensor power, not Ethernet; only CANnect ports accept its8-conductor jacketed cable. The two modules have CAD-measured anchors. Limelight4 anchors are CAD-measured;3/3G/3A anchors remain provisional. The V2 swerve bundle is a parts recipe (1Inject +4Direct), not another physical device. Sources and extraction evidence are in `references/additional-parts/`.

Illustrated mode uses original simplified vectors derived from vendor references. Boxes remain selectable. Dense single/split examples contain21 components and31 logical connections; distribution outputs remain pending until Autoroute.

## CAD support

Export a flat outline sketch, without annotations/construction geometry. SVG supports closed paths, rectangles, circles, ellipses and polygons with group transforms. Compound paths must use absolute `M` moves. SVG document units/viewBox are not automatically inferred; choose the units of the exported drawing coordinates. Curves are sampled into polygons (roughly one coordinate unit per step, capped at 4,000 samples per SVG contour).

DXF supports model-space LINE, ARC, CIRCLE and LWPOLYLINE (including bulges), joined into closed contours. Choose coordinate units explicitly. Paper-space entities are ignored. Unsupported entities, including blocks, splines, 3D solids and old POLYLINE, are rejected with an export instruction. STEP is not supported.

## Accuracy and priorities

Catalog identity, source rules and 2027 changes are separate from physical geometry. CAD-backed models are identified in the library and inspector, with direct CAD sources and extraction provenance. Other models remain explicitly provisional. See `dist/vendor-footprints.js`, `dist/rev-footprints.js`, `dist/radio-footprints.js` and `references/vendor-cad/` for the current CAD set. Production Systemcore changed connectors after its alpha CAD: the old POWER anchor is retired, Bridge is the production power interface, and connector geometry is explicitly unverified pending production CAD. Full-envelope clearance outlines may be conservative rectangles; their extents and connector locations come from CAD, but exact molding silhouettes are not claimed. Set measured envelope dimensions per instance for more useful placement checks. CAD mounting holes are shown where the vendor model identifies them; no manufacturing export or electrical legality validation is implemented.

Most anchors represent cable/connector groups. Where vendor CAD resolves individual terminals (for example Talon FXS), paired conductors fan out to those terminals. Generic templates are schematic; they do not assert a port exists on a specific product. Routed lengths follow circular bends and include board thickness at pass-throughs. They remain centerline estimates; individual pair offset, twist lay, connector/pigtail tails, terminal fan-outs and 3D hole-entry bend lengths require allowance. A marked schematic span is excluded and a full cut length is withheld. Wire gauge does not imply legality. Integral motor controllers are cataloged but should not be treated as a separate physical device from their motor.

Higher priority next: remaining vendor footprints, full per-pin topology, physical Z-entry/fan-out checks, CAD import calibration and route ergonomics. Common custom circuits and vision coprocessor libraries are lower priorities per the user. Full electrical rule checking, 3D/STEP, CAM and AR remain future work.

## Catalog sources

- [2026 game manual](https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf)
- [2027 robot rule preview, part 1](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-1)
- [2027 robot rule preview, part 2](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2)
- [Systemcore sale update](https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update)
- [Systemcore shipping details](https://www.firstinspires.org/community-blog/2026-systemcore-shipping-details)

## Shortcuts

V selects; W starts a route; H pans; R rotates; F fits the assembly; Escape cancels; Delete removes selection. Arrow keys nudge selected parts/boards; Shift multiplies the step by 10. Cmd/Ctrl-Z undoes and Cmd/Ctrl-Shift-Z redoes. Scroll to zoom, Alt-drag or middle-drag to pan.

## Physical routing and project migration

Project JSON is version2. Opening a version1 project migrates numeric XY waypoints to explicit nodes while preserving board positions, component labels, endpoints and routes. Components default to front mounting; new boards default to3.2mm thickness. Via nodes store board-local coordinates and hole diameter. They follow their board when it moves, unlike free waypoints.

A route segment can be marked as a schematic length break. Its drawn span is omitted from length totals, marked with a break indicator, and shown as unknown. The inspector can identify direct inter-board segments in one click. This does not infer the length of a real inter-board harness.

Gauge controls copper equivalent diameter. Initial insulated OD is that diameter plus a1mm insulation allowance; initial minimum radius is4×OD. These are visibly labeled planning assumptions, not manufacturer specifications or FRC rules. Enter actual wire OD and bend limits. Front/back collision checks allow components on opposite faces at the same XY position while keeping through-hole keepouts shared.

Source CAD files are not deployed. Compact provenance, canonical URLs, hashes and extraction scripts are retained; large downloads are ignored by Git. Conservative clearance envelopes include the specific protrusions described in each model's provenance; flexible factory leads are not treated as a fixed board footprint.
