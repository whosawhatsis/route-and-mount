# FIRST Wiring Workbench

Interactive, browser-local FRC electronics layout prototype. No dependencies or build step.

## Run

From this directory, run `npm start` and open http://127.0.0.1:4173. Run `npm test` for geometry, DXF, project validation and inventory checks.

## Features

- Multiple independent boards with editable rectangle dimensions in inches or millimeters.
- SVG/ASCII DXF sketch outline import. Disconnected contours become boards, nested contours become cutouts. Original relative panel positions are preserved. Choose coordinate units explicitly and verify imported dimensions.
- Searchable catalog: 151 entries including 127 named hardware/accessory records and 24 generic allowance records. Sources are the 2026 TU22 manual and official FIRST 2027 announcements, checked December 4, 2026. The 2027 manual is pending. roboRIO is omitted by request.
- Parts can be placed, dragged, rotated, resized to measured envelopes, duplicated, reassigned to boards, and nudged with arrow keys. Drag a board label to move its parts together.
- Route power, CAN, Ethernet and signal connections by clicking ports, adding waypoints, then choosing a matching destination. Wires span boards and endpoints follow components. Edit waypoints and service length in the inspector.
- Board-edge, cutout and component-overlap checks. Undo/redo, local browser autosave, portable JSON save/open.

## CAD support

Export a flat outline sketch, without annotations/construction geometry. SVG supports closed paths, rectangles, circles, ellipses and polygons with group transforms. Compound paths must use absolute `M` moves. SVG document units/viewBox are not automatically inferred; choose the units of the exported drawing coordinates. Curves are sampled into polygons (roughly one coordinate unit per step, capped at 4,000 samples per SVG contour).

DXF supports model-space LINE, ARC, CIRCLE and LWPOLYLINE (including bulges), joined into closed contours. Choose coordinate units explicitly. Paper-space entities are ignored. Unsupported entities, including blocks, splines, 3D solids and old POLYLINE, are rejected with an export instruction. STEP is not supported.

## Accuracy and priorities

Catalog identity, source rules and 2027 changes are separate from physical geometry. Most component envelopes are placeholders and every connector position is schematic; these are clearly identified in the inspector. PDH body dimensions and nominal SPARK MAX envelope have vendor references; Systemcore's envelope is provisional. Set measured envelope dimensions per instance for more useful placement checks. No mounting-hole/manufacturing export or electrical legality validation is implemented.

Anchors represent cable/connector groups, not individual conductor pins. Generic templates are schematic; they do not assert a port exists on a specific product. Routed lengths are 2D centerline estimates plus an optional service allowance, excluding tails and height changes. Wire gauge does not imply legality. Integral motor controllers are cataloged but should not be treated as a separate physical device from their motor.

Higher priority next: verified vendor footprints and port topology, mounting holes, CAD import calibration and route ergonomics. Common custom circuits and vision coprocessor libraries are lower priorities per the user. Automatic routing, electrical rule checking, 3D/STEP, CAM and AR are future work.

## Catalog sources

- [2026 game manual](https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf)
- [2027 robot rule preview, part 1](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-1)
- [2027 robot rule preview, part 2](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2)
- [Systemcore sale update](https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update)
- [Systemcore shipping details](https://www.firstinspires.org/community-blog/2026-systemcore-shipping-details)

## Shortcuts

V selects; W starts a route; H pans; R rotates; F fits the assembly; Escape cancels; Delete removes selection. Arrow keys nudge selected parts/boards; Shift multiplies the step by 10. Cmd/Ctrl-Z undoes and Cmd/Ctrl-Shift-Z redoes. Scroll to zoom, Alt-drag or middle-drag to pan.
