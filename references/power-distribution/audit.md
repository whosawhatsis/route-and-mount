# Power distribution terminal audit

## REV Power Distribution Hub
- [Vendor wiring guide](https://docs.revrobotics.com/ion-control/pdh/gs/wiring) confirms 20 high-current lever pairs, 4 low-current push-button pairs (23 switched), two CAN pairs and battery lever inputs. Existing STEP-based locations and saved channel identifiers remain unchanged.
- USB-C is shown in the vendor wiring diagram between CAN and battery. The projected service-port position is estimated at (220.4, 65.5) mm, not independently measured from the CAD model. It is a service interface.
- [REV product specification](https://www.revrobotics.com/rev-11-1850/) documents ATO and ATM protection.

## Original CTRE PDP
- [CTRE PDP user guide, rev 1.6](https://ctre.download/files/user-manual/PDP%20User%27s%20Guide.pdf), sections 2.2–2.3.1, confirms 40 A channels 0–3/12–15, 20 or 30 A channels 4–11, separate 10 A auxiliary controller fuse and shared 20 A PCM/VRM fuse, two CAN pairs, WAGO branch terminals, Weidmüller auxiliary/CAN terminals and ring-terminal battery inputs.
- Existing CAD-measured positions retained. Auxiliary ratings represent physical fuses; the shared group records the combined protection relationship.

## CTRE PDP 2.0
- [Vendor product page](https://store.ctr-electronics.com/products/pdp-2) and [2025 user guide](https://ctre.download/files/user-manual/PDP%202.0%20User%27s%20Guide.pdf) confirm 24 high-current ATO breaker channels and lack of CAN/USB telemetry. Existing measured positions retained. The last four channels have the same protection family as the others.

## AndyMark AMPD
- [Vendor product page and photograph](https://andymark.com/products/ampd-andymark-power-distribution) and [official assembly STEP](https://documents.andymark.com/3479f70469b1e169d82426cfe262afeaa9b01b95dea996136e923ff9b2955f72/am-5754%20AMPD%20Assembly.step).
- CAD evidence JSON records the source hash and relevant solid vertex bounds in metres. The outline spans source X -13.51005..88.585425 mm and source Y -210.359067..29.038671 mm including the two WAGO 2616 battery terminal housings. Unrelated local insert geometry is excluded.
- App axes are X = 29.038671 - source Y(mm), Y = 88.585425 - source X(mm). The 24 fuse contact groups establish the longitudinal pitch, with numbering direction verified against the photo. Wire-entry depth remains approximate; the 22.5-degree lever angle is out of the drawing plane. The two battery housings occupy the short battery end. No CAN or USB. An obsolete CAN endpoint is retained only for opening legacy projects.

## Thrifty PowerHub
- [Vendor product page](https://www.thethriftybot.com/products/thrifty-powerhub) specifies 24 WAGO 2606 outputs, ATO breakers, M6 screw inputs, CAN and USB-C logging, 9.138 × 4.611 × 1.213 inches.
- Vendor explicitly states product photos are forthcoming. No final CAD, exact channel rating, CAN terminal count, polarity orientation or port coordinates were published on that page. The 24-channel footprint and service port coordinates are provisional; the assumed rating is marked unverified.

## REV MPM
- [Vendor specifications](https://docs.revrobotics.com/ion-control/mpm/specs) and [product](https://www.revrobotics.com/rev-11-1956/) confirm one WAGO 2606 input, six WAGO 2601 outputs, individual ATM protection (15 A maximum) and 40 A combined current. The current [top-view photo](https://cdn11.bigcommerce.com/s-t3eo8vwp22/images/stencil/608x608/products/650/3255/REV-11-1956-MiniPowerModule-Top-FINAL__12664.1704391159.png?c=2) confirms 0–5 along the long edge, first output near the input end, approximately 33.9 mm from that end, and approximately 7.1 mm pitch. The old 2022 drawing has the same dimensions but the earlier push-button connectors. Updated fuse illustrations alternate depths as shown in the current photo.
