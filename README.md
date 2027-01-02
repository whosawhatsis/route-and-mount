# Route & Mount

Interactive, browser-local FRC electronics layout prototype. No dependencies or build step. Edits stay in the open browser and can be saved as portable JSON.

## Getting started for teams

Open the [Route & Mount editor](https://whosawhatsis.github.io/route-and-mount/). The first visit opens **Basic swerve**, a complete four-module layout with separate power and control boards. You can create and edit local designs without an account. Click the project name in the header to rename it. Use **Designs** to switch between local designs and **Save project** to download an editable SVG named after the project.

### Save layouts in a team GitHub repository

1. In the editor, open **GitHub** and click **Install GitHub App**. Choose your team organization or personal account on GitHub.
2. Select **Only select repositories**, choose the repository or repositories where your team wants to store layouts, and click **Install**. If organization approval is required, ask an organization owner to approve the installation.
3. Return to the editor and open **GitHub**. Click **Sign in with GitHub** and follow the authorization prompts in the connection window. Leave that window open while using GitHub sync.
4. Choose an installed repository, branch, and repository-relative JSON path (for example, `electrical/wiring-layout.json`). The repository needs an existing branch. Click **Open layout or link new file**. An existing layout opens as a separate local design; an unused path links the current design for its first commit.
5. Edit the layout, then reopen **GitHub**, enter a commit message, and click **Commit current design**. Commits are attributed to your GitHub account. Choose a writable working branch if your team uses pull requests.

If you add repositories later, use **Install GitHub App** again to manage the installation, then reopen the GitHub panel to refresh the repository list. GitHub enforces your selected repository access and individual permissions. Editor and library updates arrive when you reload the hosted editor.

## Run

For local use, run `npm start` from this directory, keep the server running, and open http://127.0.0.1:4173. The local app runs without an account or sign-in. Run `npm test` for geometry, DXF, project validation and inventory checks.

## Features

- Multiple independent boards with editable rectangle dimensions in inches or millimeters.
- SVG/ASCII DXF sketch outline import. Disconnected contours become boards, nested contours become cutouts. Original relative panel positions are preserved. Choose coordinate units explicitly and verify imported dimensions.
- Searchable catalog: 151 entries including 127 named hardware/accessory records and 24 generic allowance records. Sources are the 2026 TU22 manual and official FIRST 2027 announcements, checked December 4, 2026. The 2027 manual is pending. roboRIO is omitted by request.
- Parts can be placed, dragged, rotated, resized to measured envelopes, duplicated, reassigned to boards, and nudged with arrow keys. Drag a board label to move its parts together.
- Route power pairs (red/black), twisted CAN pairs (yellow/green), three-phase bundles, Ethernet and signal connections. Conductor colors, gauge, insulation OD, minimum bend radius and service allowance are editable. Widths use physical SVG dimensions. Circular bends replace sharp corners; constrained radii are flagged.
- Front/back component mounting, mirrored back-side geometry in a fixed front-coordinate datum, dashed back routes and selectable side views. Pass-through nodes create holes tied to board coordinates and switch route side. Break indicators identify unmeasured inter-board spans.
- Rotation via degree entry, 90° action, R shortcut or drag handle (Shift snaps to15°); terminals and wires follow.
- Board-edge, cutout and component-overlap checks. Undo/redo, local browser autosave, portable SVG save/open with embedded project JSON. Open also accepts legacy JSON files.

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

Export a flat outline sketch, without annotations/construction geometry. SVG supports closed paths, rectangles, circles, ellipses and polygons with group transforms. Compound paths must use absolute `M` moves. SVG document units/viewBox are not automatically inferred; choose the units of the exported drawing coordinates. Straight polygonal paths retain their vertices. Curves are sampled into polygons (up to 4,000 samples per SVG contour).

DXF supports model-space LINE, ARC, CIRCLE and LWPOLYLINE (including bulges), joined into closed contours. Choose coordinate units explicitly. Paper-space entities are ignored. Unsupported entities, including blocks, splines, 3D solids and old POLYLINE, are rejected with an export instruction. STEP is not supported.

### Updating a board and exporting for CAM

1. In **Boards**, choose **Import CAD outline** and select the file and coordinate units. Select an imported board and choose **Replace CAD drawing** to update it in place. Keep the drawing origin and panel order consistent between revisions. Replacements preserve board IDs, placement, rotation, wiring and mounting settings. Changed panel counts or new conflicts with mounted components or drilled holes stop the update.
2. For a GitHub-linked design, enter a repository-relative SVG or DXF path in the import dialog. The file must be on the same branch and at most 1 MB. The app checks the file on layout open and once per minute while connected and visible. **Refresh from GitHub** checks immediately. The saved layout includes the last geometry for offline use. Local replacements use a new file selection. A concurrent branch change still requires reopening the layout before committing.
3. Select the board, then **Fabrication · DXF / SVG**. Preview the source, component outlines and mounting, cuts, etching or wire channel guides. Preview filtering only affects the display. The toolbar independently sets Wires and Components to Visible, Transparent or Hidden.
4. Use named DXF layers or SVG groups to assign operations. Board cutouts are imported geometry. Clearance, tap, zip-tie, custom and pass-through holes are separate drill layers. Component outlines are references. Optional etching uses component names as text. Front and back share a top-view datum. Confirm the back-side setup and convert text to paths where required by CAM.
5. Optional lightening holes form a staggered pattern with configurable diameter, web and clearance from boundaries, cutouts, drills, component footprints and wire envelopes. Finish incomplete routes before generating holes. This is a geometric keep-out calculation. Check the remaining material against your loads and fabrication process. Optional channel layers contain clipped, open centerline guides. Choose a cutter, channel width and depth for your measured cable and board in CAM. Check bends, intersections and remaining thickness before machining.
6. For a laser cutter without offset controls, enable **Laser cutting** and enter the full measured kerf in millimeters. The export expands the perimeter by half the kerf on each side and contracts cutouts and drill circles by the same amount. For example, a 0.20 mm kerf produces a 5.80 mm path for a 6 mm hole. Zero gives nominal dimensions. Disable any further cutter compensation. The laser file excludes component references and channel guides. In SVG, red hairlines mark cuts and optional blue text marks etching. DXF keeps named layers. Select the corresponding operations in your cutter software and cut internal features before the perimeter.
7. Enable **Channel laminate** to export a separate sheet for either face. Widths are per conductor in millimeters. For a pair, the opening is twice the chosen width plus the modeled conductor gap. Ethernet/CANnect and trunks use the full jacket width. Defaults use the modeled outside diameter plus 0.5 mm per conductor or jacket. The board remembers edited values. Closed contours merge overlapping channels with cutouts, mounting holes and pass-throughs. Channels stop at component footprints and form edge notches where routes exit. The preview reports disconnected pieces, and the back sheet uses the same top-view datum as the board. Enable **Laser cutting** for kerf compensation. The laminate file contains the sheet and its openings, without the base board’s component reference layers, labels or lightening pattern.

8. Choose **Placement diagram** and the board face to print a 1:1 assembly guide or export a standalone SVG. Component illustrations, connector labels, CAN IDs and colored wire routes share the board datum. Crosshairs mark configured mounting and pass-through holes. Dashed circles show available catalog mounting locations when a pattern has not been configured. Unrouted wires are omitted and listed in the preview. Use actual size or 100% in the print dialog. For an oversized board, tile the SVG in your print software. Both faces use the top-view datum, so account for the flip when applying a back-side print.

### Assembly and inspection

- Select a board and choose **Assembly sheet**. Pick the face, then **Print assembly sheet** at actual size. The placement drawing uses the board datum. The checklist covers both faces and includes the remote device, protection, CAN IDs and trunk slot when available. Local lengths are routed centerlines per conductor. Allow for termination and service loops. A trunk needs its own measured length, and a direct run between boards has an unknown length.
- Select a board or a component on it and press **I** or choose **Isolate board**. Follow its circuits to their other endpoints, including both banks of a trunk. Press **I** again or choose **Show all** to restore the full view. Isolation is temporary.
- Choose **2026 published rules** or **2027 planning** under **Layout checks**. The planning profile uses 2026 ratings and provisional SystemCore feed targets pending the 2027 manual. Enter a **Declared load (A)** on each power branch for load estimates. Select a finding to locate it and use the link below it to review the source. Check actual CAN termination jumpers, shared splices and any exceptions during inspection.


The offline polygon operations use [clipper-lib 6.4.2](https://www.npmjs.com/package/clipper-lib) under the Boost Software License. The local copy in dist/clipper-lib.js uses an ES module wrapper and retains upstream notices.




## Accuracy and priorities

Catalog identity, source rules and 2027 changes are separate from physical geometry. CAD-backed models are identified in the library and inspector, with direct CAD sources and extraction provenance. Other models remain explicitly provisional. See `dist/vendor-footprints.js`, `dist/rev-footprints.js`, `dist/radio-footprints.js` and `references/vendor-cad/` for the current CAD set. Production Systemcore changed connectors after its alpha CAD: the old POWER anchor is retired, Bridge is the production power interface, and connector geometry is explicitly unverified pending production CAD. Full-envelope clearance outlines may be conservative rectangles; their extents and connector locations come from CAD, but exact molding silhouettes are not claimed. Set measured envelope dimensions per instance for more useful placement checks. The inspector lists catalog mounting holes where measurements are available. Board mounting supports screw clearance, tap drills, zip ties, and custom patterns. Select the board and use **Fabrication · DXF / SVG** for its outline, cutouts, mounting holes, and wire pass-throughs in millimeters.

Most anchors represent cable/connector groups. Where vendor CAD resolves individual terminals (for example Talon FXS), paired conductors fan out to those terminals. Generic templates are schematic; they do not assert a port exists on a specific product. Routed lengths follow circular bends and include board thickness at pass-throughs. They remain centerline estimates; individual pair offset, twist lay, connector/pigtail tails, terminal fan-outs and 3D hole-entry bend lengths require allowance. A marked schematic span is excluded and a full cut length is withheld. Wire gauge does not imply legality. Integral motor controllers are cataloged but should not be treated as a separate physical device from their motor.

Higher priority next: remaining vendor footprints, full per-pin topology, physical Z-entry/fan-out checks, CAD import calibration and route ergonomics. Common custom circuits and vision coprocessor libraries are lower priorities per the user. Full electrical rule checking, 3D/STEP, CAM toolpaths and AR remain future work.

## Catalog sources

- [2026 game manual](https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf)
- [2027 robot rule preview, part 1](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-1)
- [2027 robot rule preview, part 2](https://www.firstinspires.org/community-blog/2026-event-robot-rule-preview-for-2027-season-part-2)
- [Systemcore sale update](https://www.firstinspires.org/community-blog/2026-systemcore-on-sale-date-update)
- [Systemcore shipping details](https://www.firstinspires.org/community-blog/2026-systemcore-shipping-details)

## Shortcuts

V selects; W starts a route; H pans; R rotates; F fits the assembly; Escape cancels; Delete removes selection. Arrow keys nudge selected parts/boards; Shift multiplies the step by 10. Cmd/Ctrl-Z undoes and Cmd/Ctrl-Shift-Z redoes. Scroll to zoom, Alt-drag or middle-drag to pan.

## Physical routing and project migration

Project JSON is version2. Opening a version1 project migrates numeric XY waypoints to explicit nodes while preserving board positions, component labels, endpoints and routes. Components default to front mounting; new boards default to3.2mm thickness. Via nodes store board-local coordinates and hole diameter. They follow their board when it moves. Ordinary waypoints also follow their physical board: internal routes and board-side breakouts stay attached, cross-board points are assigned by the board outline (excluding cutouts), and gap points stay global. Inferred ownership is saved as waypoint.board while ordinary XY remains global; via XY remains board-local.

A route segment can be marked as a schematic length break. Its drawn span is omitted from length totals, marked with a break indicator, and shown as unknown. The inspector can identify direct inter-board segments in one click. This does not infer the length of a real inter-board harness.

Gauge controls copper equivalent diameter. Initial insulated OD is that diameter plus a1mm insulation allowance; initial minimum radius is4×OD. These are visibly labeled planning assumptions, not manufacturer specifications or FRC rules. Enter actual wire OD and bend limits. Front/back collision checks allow components on opposite faces at the same XY position while keeping through-hole keepouts shared.

Source CAD files are not deployed. Compact provenance, canonical URLs, hashes and extraction scripts are retained; large downloads are ignored by Git. Conservative clearance envelopes include the specific protrusions described in each model's provenance; flexible factory leads are not treated as a fixed board footprint.

## Connector banks, trunks and module copies

Routes can share centerlines. Drag a wire run onto another to derive thickness-based adjacent lanes along the coincident spans; their common path stays on the selected grid line. Each wire set retains its gauge, colors, bend allowance and logical identity. Matching complete rounded paths also keep their lanes through curves. Short transitions and tighter inside lanes report bend warnings. Shared bundles are selectable on the canvas or in Routes. “Insert shared connectors / make trunk” opens an ordered connector-bank review, supporting banks on one board or separate boards. Same-board banks are initially placed at the selected shared span. These schematic bank assemblies use provisional pitch/depth defaults that must be checked against actual hardware.

A removable trunk has two ordered connector banks, independent board-side breakout routes, an optional physical cable length, and a downloadable CSV pin map. Changing order updates both banks together. The drawing gap never supplies a physical trunk measurement; unknown length withholds a full cut length. Power and raw CAN use paired slots. CANnect's combined RJ45 cable is not silently split into raw CAN/power slots. Load the harness example for four motor loads, radio, Systemcore and a six-pair removable trunk.

CAN devices have editable planned IDs and bus names in the inspector and visible labels on the canvas. Board duplication copies internal routes, bank assemblies and same-board trunks; outgoing connections become typed pending stubs with compatible endpoint suggestions. Preserved bank breakouts are reused when forming a replacement trunk. Every copied CAN device receives a proposed unused ID, including devices whose original ID was unspecified. Review/edit those assignments before applying copies; conflicts reject the whole copy. These are planning settings and do not program hardware.

Double-click a selected route's bend handle or via to remove it, or use its inspector removal button. Undo restores the point. Simplify route removes duplicate and forward-collinear ordinary points, preserving vias, reversals, length-break boundaries and board-ownership boundaries. Removing a via explicitly can change the routed face and produce a side-mismatch warning.

Connector shapes identify documented connector families. Unknown interfaces remain generic rather than inferring a housing from wire type. Symbols are illustrative, not scaled fabrication geometry. Clicking an unused connector starts a route directly.

## Current vendor verification limits

Current vendor STEP files verify the Limelight 3G openings and Limelight 3A USB-C on its right short edge. Limelight 3's STEP supplies three identifiable openings, while the current quickstart names additional interfaces absent from that CAD revision; its complete port map stays provisional. The public Systemcore STEP still models the alpha POWER/CAN connectors, conflicting with the announced production Bridge/Molex SL design. Its envelope can be used for planning, but production connector positions remain explicitly unverified. Compact measurements, file hashes and source links are in references/current-footprints/ and dist/current-footprints.js.

Wired CANcoder is included with vendor housing dimensions, six measured solder pads and separate power/CAN-in/CAN-out pairs, editable CAN ID, and 304.8 mm factory-lead metadata. That lead length is not automatically added to calculated wire lengths. The footprint describes the vendor wired/soldered layout; it does not claim Molex-SL socket geometry. See references/cancoder/ for the source CAD/manual evidence.

Dropping a component with its center over another board attaches it to that board without jumping its world position. The inspector and agent move_part action use the same attachment operation. Logical circuit endpoints are retained. If a move makes existing connector-bank ownership invalid, affected circuits leave that trunk and need a new bank/trunk arrangement; unaffected member circuits remain grouped. Moving an entire bank can release its trunk. Undo restores the previous placement and routing.

Rotation shows a ring around the selected component. Drag its handle inside/on the ring to snap to absolute multiples of 45 degrees; move outside the ring for whole-degree free rotation. Every drag uses the same board/world angle axes, so a previous free angle does not offset subsequent snaps. The Rotate 45° button and R key advance to the next absolute 45° stop. The numeric angle field remains available for exact whole-degree entries.

REV Mini Power Module (REV-11-1956, 2024+ latching WAGO version) is included under Power distribution. It has one paired input, six ATM-fused paired outputs, 15 A per-output and 40 A combined vendor ratings, and an interchangeable output class for deferred port assignment. Its nominal 3.375 × 1.875 × 1.18 in envelope is documented by REV; connector locations remain explicitly schematic pending Onshape measurement. It is a distribution device, not a voltage regulator.

The board inspector accepts a configurable number of module copies. Review module copies builds the complete batch without adding boards, proposes unique CAN IDs across all copies, and displays all assignments in one review. Apply adds the batch atomically; Cancel leaves the layout unchanged. Counts must be positive whole numbers within the existing board/device/CAN-capacity limits.

## Corner routing and synchronized harness controls

Click two compatible ports to route a wire or two banks to route a trunk. The editor solves automatic bends from the ports, grid, obstacles and pins each time the layout changes or reopens. Only pins and physical routing features are saved. If a pin blocks every safe path, the dotted connection stays editable until you move the pin or clear the obstruction. Dashed handles show implicit bends. Drag a bend to pin that point, or click or drag a midpoint to add a pin, even on a straight lead. Filled handles show explicit points. Double-click a pin to remove it. Space toggles the preferred elbow direction. Disable Snap for free placement. The router joins the points with orthogonal spans and looks ahead to avoid reversing or crossing its own path. It regenerates connector escapes with the required minimum lead and rounds the resulting bends for display. Earlier automatic routes lose their cached bends on load. Older manual routes keep their saved controls. Vias and schematic breaks delimit independent runs. Dragging parallel leads or shared bends still uses the bundle controls.

Bundles retain one identity through staggered entries/exits and matching shared bends. Stable reserved lane slots prevent through-wires from changing lanes at taps. Shared corners use a common radius governed by the largest wire's allowance plus reserved lane width; inside lanes still receive bend checks. A selected bundle shows local memberships and lets connectors/trunks apply to a chosen shared span rather than assuming every member passes through both ends. Twisted pairs alternate the top conductor at successive crossings; the helix is illustrative and does not alter cut-length estimates.

Trunk end banks expose many individual board-side pairs and one aggregate trunk connector. Edit trunk membership to add/remove/reorder circuits; both banks synchronize. Retained breakout corners stay intact. Select a trunk and drag midpoint handles to add explicit corners, drag corner handles to route, or double-click a corner to remove it. The default cable bend allowance is at least six estimated sheath diameters and 30 mm; enter the actual cable minimum when known. Drawn routing never supplies the physical trunk measurement. Unknown physical length still withholds a cut length.

CAN-copy review is a matrix: original devices are rows, with original ID and one editable column per copy. Every proposed ID is reviewed before the batch is applied. Equivalent-port selectors exchange compatible occupied ports while preserving both saved route polygons and harness geometry. Configure Ethernet switches with envelope, port count/edge, supply label and connector type; no PoE or electrical ratings are assumed.

Pigeon 2.0 and CANdle are included from vendor dimensions/wiring references; cable-exit anchors remain provisional. CB185-120 uses exact-model vendor-linked CAD for its envelope, with terminal identity explicitly unverified until matched to hardware markings; its inspector supports assigning BAT/LINE versus AUX/LOAD. Optifuse 153120/253120 remain separate exact-model footprints. New starter examples use the 153120 with verified BAT/AUX identity.

Source releases are committed to the private Git repository managed by Sites. This checkout has no GitHub remote, and the connected GitHub search did not find a wiring repository in the user's account; it has not been mirrored to GitHub.

## Dense corner-routing verification

Shared bend allowances are local to each physical bundle corner; they do not increase every bend radius along connected circuits. Wires can traverse multiple separate curved bundles. Measured contact spacing fans into conductor lanes after a straight normal exit, and the autorouter reserves clearance beyond the component edge before rounding. Generated hand-route grid adapters reserve bend space as well.

Failed connections with no saved route are dashed guides and excluded from length estimates and bundles. The dense preset routes all 31 connections at the default grid and clearance. Shared spans are admitted only when the resulting rectilinear lanes meet each wire’s minimum bend radius.

Run `npm test` for the dense-example normal-exit/radius regression, local shared-corner radius checks, multiple curved-bundle traversal and measured-contact conductor geometry.

## Rectilinear routing and fuse workflow

The first hand-route click sets a corner any distance along the connector's outward normal, subject to bend clearance. Its normal line meets a selected grid line; no tiny sideways grid adapter is added for an axis-aligned component. Further route clicks and corner dragging stay on the grid even when component snapping is disabled. Moving a corner carries the adjacent corners along their shared axes. Missing elbows are inserted instead of drawing diagonal spans. Rotated connectors keep their exact normal until the grid transition. Shared straight segments use constant lane offsets for their full shared length, with rectilinear miter corners rounded once using bend allowances.

Compatible end ports highlight while drawing or carrying an endpoint. Click an occupied connector to pick up its wire end; click another occupied connector to connect and carry the displaced end. Circuit-owned fuse ratings, gauges and corners remain with their wires. New-wire pickup chains wait to autosave until the loose end reaches a free port; Esc restores the layout before that new connection. Existing-wire exchanges commit as valid swaps.

Selecting branch protection automatically selects the generic conductor size from published 2026 R622 Table 8-4. Physically smaller conductors (larger AWG numbers) are disabled; larger conductors remain available. Fuse and breaker sizing differ. 2027 rules are pending; device-specific feeds and manufacturer wire exceptions still require review. Distribution ports show circuit ratings with REV breaker colors or MINI fuse colors; unknown breaker colors remain neutral. Sources are stored in references/fuse-rules/evidence.json.


### Component artwork

The [illustration gallery](dist/gallery.html) uses the same renderer and catalog as the Workbench and includes legacy import entries. When adding a named component, add a model-specific vector illustration backed by the vendor's drawing, CAD, or product photo and record the source in [component art evidence](references/component-art/evidence.json). Derive connector placement from the footprint definition so the illustration stays aligned with the wiring targets. Use the family illustration for generic allowances or when model-specific evidence is unavailable.

## GitHub pilot

The GitHub pilot adds an optional **GitHub** dialog. Browser-local designs and file import/export work on the static editor and on the pilot server without sign-in.

1. Register a GitHub App with **Contents: Read and write** repository permissions and expiring user tokens. Disable webhooks for this pilot. Set its callback to `http://localhost:4173/api/github/callback` for local testing. Install it on the selected team repository. The repository already needs a branch with an initial commit.
2. Provide the App's client ID and client secret to the server as `GITHUB_APP_CLIENT_ID` and `GITHUB_APP_CLIENT_SECRET`. Keep the secret in the hosting environment. Set `WORKBENCH_ORIGIN` to the exact editor URL origin and update the App callback for a hosted pilot.
3. Run `npm run start:github` and open `http://localhost:4173`. The Node server serves the static editor and the GitHub endpoints from one origin. For a hosted pilot, put it behind HTTPS and set `WORKBENCH_BIND` as needed for the host.

Choose a repository, an existing branch, and a repository-relative JSON path. Opening an existing file creates a new local draft. Opening an empty path links the current local draft, and the first explicit commit creates the repository file. The API uses the signed-in user's GitHub App token and GitHub's branch-head check. If the branch changes, the commit stops and the local draft stays available. Use an existing writable working branch when the repository requires pull requests.

The pilot supports layout JSON files up to 1 MB. GitHub sessions use short-lived encrypted HTTP-only cookies. Browser-local designs persist between visits.

### Production on Cloudflare Workers and GitHub Pages

Deploy the auth Worker with `npx wrangler deploy` on a Cloudflare account with a `workers.dev` subdomain. The checked-in Wrangler configuration builds only the auth bridge and API. The editor is published separately by the Pages workflow.

1. Store the GitHub App client secret as the Worker secret `GITHUB_APP_CLIENT_SECRET` using `npx wrangler secret put GITHUB_APP_CLIENT_SECRET` or Cloudflare **Settings → Variables and Secrets**. The client ID is public and is set in `wrangler.toml`.
2. Add the deployed Worker origin followed by `/api/github/callback` to the GitHub App callback URLs.
3. Set the public source repository's Actions variable `AUTH_WORKER_ORIGIN` to the Worker HTTPS origin with no trailing slash, then rerun the Pages workflow. The editor remains usable with local designs when this variable is empty.
