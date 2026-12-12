# REV footprint provenance

Extracted December4,2026 from official vendor CAD; all exported dimensions are millimeters. Connector positions denote mating/lead group centers, not individual conductor pins. Clearance outlines are conservative rectangular full-model envelopes, not claimed exact exterior silhouettes.

## pdh

- CAD: https://www.revrobotics.com/content/cad/REV-11-1850.STEP
- SHA256: `bb14d12b33e8b21bb49f85166f9fb55e358d3044f85580321a291e3a7b9a1fa9`
- Official REV-11-1850 STEP, inches. Plan=(source Z, source X), normalized from (-4.4375,-2.218995899)in. Full envelope includes terminal protrusions. Power port locations are pair centers at outer WAGO entry faces; high-current axis centers extracted from radius0.0708661417in cylindrical wire-entry surfaces; CAN positions are 2-pin group centers at the 4-pole block face. Plastic case225.425×111.125mm. Mount holes4×5mm on215.9×101.6mm grid. Rectangle is conservative full-envelope clearance footprint, not exact case silhouette.

## sparkmax

- CAD: https://www.revrobotics.com/content/cad/REV-11-2158.STEP
- SHA256: `b8b374fc3dbb3bfa07ed10c9bdbc2ee407591a35bbe42035ddda87a0dcfa7e4d`
- Official REV-11-2158 STEP, mm. Plan=(source X, source Z), origin=(-40.625,-17.25). Housing69.25×34.5mm; full model81.25×34.5mm includes short wire stubs. CAN solid36921 opening minX−28.514878,zcenter−6.294628; USB11859 minX−29.375062,zcenter5.37922; encoder20 maxX28.514878,zcenter0; data37148 sourceXcenter14.859,zcenter0. No board mounting holes asserted: housing screw bores are not board mounting holes. Model wire ends are anchors; stock wire lengths are not represented. Rectangle is conservative clearance envelope.

## catalog-spark-lite

- CAD: https://www.revrobotics.com/content/cad/REV-11-3350.STEP
- SHA256: `77270dd526b93b67c7ea299c5697babe2879ff8fbaa1eebe22bc78deca20a9d3`
- Official REV-11-3350 STEP uses metres. Plan=(source X, source Z)×1000, origin=(−34.0625,−19.05)mm. Named JST_S4B-PH solid47953 openingX28.35000128mm,zcenter−4.50000306mm; JST-S6B-PH solid47954 openingX−28.35,zcenter3.5mm. Power wires solids47960/47961 positive X; motor wires47962–47964 negative X. No board mounting holes asserted: enclosure screw bores are not board mounting holes. Rectangle is conservative full-envelope clearance footprint.

## SPARK Flex — assembly resolved

Instance matrices and transformed solid bounds: [rev-flex-placement-summary.json](rev-flex-placement-summary.json). Source coordinates in that summary remain inches; exported module is millimeters.

- CAD: https://revrobotics.com/content/cad/NEO-Vortex-Moter-and-SPARK-Flex-Motor-Controller-with-8mm-Shaft.STEP
- Official control wiring: https://docs.revrobotics.com/brushless/spark-flex/spark-flex-feature-description/control-connections
- Official power input: https://docs.revrobotics.com/brushless/spark-flex/spark-flex-feature-description/power-and-motor-connections
- Instance extraction: `SHAPE_REPRESENTATION #257745` is the SPARK Flex assembly. Recursively follow complex `REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION`; child-to-parent matrix is parent placement basis × inverse(child placement basis). Non-transformed shape relationships lead to the actual `MANIFOLD_SOLID_BREP` instances.
- Do not union all raw STEP vertices: unplaced local coordinate systems and long flexible leads corrupt a naive component bbox. The isolated rigid controller footprint excludes the Vortex motor and 45cm power/CAN stock leads. Includes the rigid molded CAN grommet. The external optional data plug is inside this conservative envelope.
- `VERTEX_POINT` alone underestimates curved surfaces: the housing radius30mm CIRCLE arcs produce a left extent−30mm even though the leftmost explicit vertex is only−27.955mm. Drawing and CAD truncated flange plan height50.8mm. With the CAN grommet exitX35.91mm this produces65.91×50.8mm conservative rigid clearance envelope.
- Connector positions are projected physical lead exit/receptacle-group locations. CAN pair identities are two daisy-chain groups at a common grommet; no yellow/green individual pin assignment is claimed. Power group uses the pair of cylindrical wire-axis origins. Integrated motor phase/sensor contacts are board-normal docking interfaces, not free wire connectors.
- Six radius2.0193mm source cylinders on the50.8mm bolt circle are #10-32 threaded mounting holes. Their exported core diameter must not be used directly as a clearance drilling template.

- Isolated REV-11-2159 SHAPE_REPRESENTATION#257745 from official NEO Vortex+SPARK Flex STEP. Applied all ITEM_DEFINED_TRANSFORMATION parent/child AXIS2_PLACEMENT matrices recursively. Source inches; plan=(X,Z)×25.4 with origin(-30,-25.4)mm. Circular housing edge radius30mm corrects vertex-only bounding underestimation; full rigid grommet reachesX35.91mm. Rigid conservative clearance envelope65.91×50.8 excludes motor and long flexible wires. Power wire-axis CYLINDRICAL_SURFACE originsX28.3417,Y8.85,Z±4.5mm; CAN grommet solid139142 exitX35.91 with two pair centersZ±1.625mm. USB solid128835 matingface projected through instance matrix; data TFM-105 matingface transformed with outward projection(.819152,.573576). Six source case cylinders radius2.0193mm on50.8mm bolt circle are #10-32 threaded mounting holes, not plate clearance drill sizes. Docking ports normal to board plane are not external wire tails. Official wire lengths45cm are routing stock, not footprint geometry.
- SHA256: `f8a9c317ab5ecb0e807af9b0e4f5066063baf8b05ff7381e07260f9429aa180b`

## PDH installed top-face orientation

The application reflects the original PDH CAD plotting datum across the long centerline, with the battery end still on the right. The port IDs stay fixed, and connector centers, entry normals, pin coordinates, and mounting holes follow that orientation. The artwork service panel follows the same top-face orientation.

The numbering follows [REV’s top-view channel map](https://docs.revrobotics.com/ion-control/pdh/troubleshooting). With the battery end on the right, the upper high-current row reads 9 through 0 from left to right and the lower row reads 10 through 19. BAT+ is below BAT− in this orientation. Saved layouts migrate high-current endpoint IDs by physical position and keep their waypoints.
