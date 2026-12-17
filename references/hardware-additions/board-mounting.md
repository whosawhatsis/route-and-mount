# Board mounting data

The workbench reuses the catalog's measured mounting holes. A drill plan stores a chosen fastener and drill diameter independently of the component's bores.

- [REV Mini Power Module drawing](https://www.revrobotics.com/content/docs/REV-11-1956-DR.pdf). Four 5 mm bores on 76.2 × 38.1 mm centers.
- [Limelight mechanical drawings](https://docs.limelightvision.io/docs/resources/downloads). Limelight 4 has four 5.11 mm through-bores on 72 × 40 mm centers. See the existing vendor drawing in `references/additional-parts/limelight4-drawing.png`.
- [Vivid-Hosting mounting guide](https://frc-radio.vivid-hosting.net/overview/mounting-your-radio). The VH-109 and V1.5 retain the original enclosure and use zip ties. The existing vendor drawing lists 3.031 in between the two notch centers. The default board pattern puts a pair of holes across the case at each notch.
- [Tap and clearance drill sizes](https://littlemachineshop.com/pages/tap-clearance-drill-sizes). Default drill sizes represent common starting points. The inspector accepts a custom drill diameter for the team's fastener, tap and board material.

Catalog variants with missing measurements support measured component bores, zip-tie patterns, and custom bracket layouts. Custom layouts use component-local X and Y and an independent diameter for each drill. DXF uses millimeters and separate layers for clearance, tap drills, ties, custom holes and wire pass-throughs.

## December 14 saved layout

- **SWYFT CANnect Direct V2** base-case solid #1045, assembly transform #308. Four Ø5.00 mm bores at CAD X = ±25.4 and Y = ±12.7 mm. Use X + 35.25 and 16.25 − Y for the Workbench datum. Cylinders #29725–#29728. [Vendor STEP](https://drive.google.com/file/d/1SaK2F-gPFZ2vUENwCMtalY7RIiLazjpm/view)
- **SWYFT CANnect Inject V2** base-case solid #796, transform #16. Two Ø5.00 mm bores at CAD X = 0 and Y = ±12.7 mm. Use X + 18.25 and 16.25 − Y. Cylinders #17459 and #17460. [Vendor STEP](https://drive.google.com/file/d/1Qy_7sgdO4xzh3XXj_OioZb1KmU6hOvb3/view)
- **CTRE Pigeon 2.0** uses the guide’s 1.140 in diagonally opposed pitch along both axes and 0.1285 in minimum through diameter. Rotate the 1.770 in square drawing so the pigtails face left. The resulting centers are (0.315, 1.455) and (1.455, 0.315) in. [Vendor drawing, page 25](https://ctre.download/files/user-manual/Pigeon2%20User%27s%20Guide.pdf#page=25)
- **CTRE wired CANcoder** housing cylinders #1445 and #7379 give Ø0.104 in at STEP X/Z = (−0.25375, 0.1465) and (0.25375, −0.1465) in. The drawing uses the existing X/Z projection. CTRE specifies two #3-48 mounting screws and a separate cover screw. [Vendor CAD](https://ctre.download/cad/Cancoder_CAD.zip) · [Mounting guide, page 20](https://ctre.download/files/user-manual/CANCoder%20User%27s%20Guide.pdf#page=20)
- **CTRE CANdle** spacer-mount screw centers use the end notches in the heatsink. STEP cylindrical surfaces #12035 and #23560 are at X = ±1.25 in, Z = 0, with radius 0.100 in. Workbench X is 1.35 in + STEP X and Workbench Y is 0.50 in at both centers. [Vendor CAD](https://github.com/CrossTheRoadElec/Device-CADs/blob/master/CANDLE_CAD/CANdle.STEP) · [Mounting guide, pages 16 and 21](https://ctre.download/files/user-manual/CANdle%20User%27s%20Guide.pdf#page=16)

The Kraken X44 and X60 drawings specify shaft-face mounting. Their catalog art shows the rear wiring face. The AndyMark am-3583 is a stem-mounted beacon and the footprint shows its side elevation. These need separate mounting-plane definitions before offering their factory patterns for drill export. Connector banks and loose battery connectors use mounts designed for the assembly.
