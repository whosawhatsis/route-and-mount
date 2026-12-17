# Board mounting data

The workbench reuses the catalog's measured mounting holes. A drill plan stores a chosen fastener and drill diameter independently of the component's bores.

- [REV Mini Power Module drawing](https://www.revrobotics.com/content/docs/REV-11-1956-DR.pdf). Four 5 mm bores on 76.2 × 38.1 mm centers.
- [Limelight mechanical drawings](https://docs.limelightvision.io/docs/resources/downloads). Limelight 4 has four 5.11 mm through-bores on 72 × 40 mm centers. See the existing vendor drawing in `references/additional-parts/limelight4-drawing.png`.
- [Vivid-Hosting mounting guide](https://frc-radio.vivid-hosting.net/overview/mounting-your-radio). The VH-109 and V1.5 retain the original enclosure and use zip ties. The existing vendor drawing lists 3.031 in between the two notch centers. The default board pattern puts a pair of holes across the case at each notch.
- [Tap and clearance drill sizes](https://littlemachineshop.com/pages/tap-clearance-drill-sizes). Default drill sizes represent common starting points. The inspector accepts a custom drill diameter for the team's fastener, tap and board material.

Catalog variants with missing measurements support measured component bores, zip-tie patterns, and custom bracket layouts. Custom layouts use component-local X and Y and an independent diameter for each drill. DXF uses millimeters and separate layers for clearance, tap drills, ties, custom holes and wire pass-throughs.
