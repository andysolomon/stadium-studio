# Visit a stadium

Open a design and choose **Explore → Visit stadium**. Port Union is a good first visit. Its front entrance, Cargo Club and north balcony show different parts of the same building.

## Start at the gate

Choose **Go to gates** and **Fly to pitch**. Use **Skip flight** or Escape to land immediately. The **Pitch** destination always takes you directly to midfield. On open grounds, **Corner flag** and **Midfield** let you see both ends of the reveal without motion. If the roof blocks the route, the visit offers direct field access. Small grounds can have an arrival view instead of a gate.

**Walk here** starts at the current position and heading. Drag or use the arrow keys to look. Walk with W, A, S and D or the movement pad. The dot on the map shows your location and the cone shows which way you face. **End walk** returns to the view you left. Selecting another destination takes you directly there. The destination bar does not imply that every pair of rooms has a connecting door.

## Explore a room

- **Club** or **Rooms** opens a furnished cutaway. Pick a room by name, rotate it and try **Accent lights**. Each room remembers its own setting for this visit. **Door** puts you at the entrance and **Inside** takes you into the room.
- **Balcony → View suite** shows both sides of the suite glazing in one cutaway. **Door** looks into the suite from just inside its rear entrance. Look for the framed plan marking the suite. **Inside** brings you up to the window. Where the counter fits table lamps, you can switch them on and off independently in each suite.
- Pick a chair directly in the cutaway or choose **Chairs** to see the row up close. **Escape** from a chair picked in the cutaway returns you to that suite. A club and a suite can be on different sides of the stadium.
- **Guided tours** opens longer routes through the current design, including food, access and team facilities where available. Selecting a route starts the guided player.

## Compare sightlines

Select **Choose a seat** in the overview to look down into the bowl with the roof temporarily hidden. Zoom in and select a seat, or choose **Seats** for a starting view. If you start the visit from the Seat tool, the visit opens at the selected seat.

On a balcony, hover over a chair or use the arrows beside **Sit**. The preview shows the highlighted chair at seated eye height. Tap the chair or the preview to sit. Use **Shift + Left** and **Shift + Right** to move by one seat.

- **Seated** and **Stand** change eye height at the same horizontal position. The defaults are 1.15 m and 1.68 m. The visit uses your Explore settings.
- **Compare heights** shows both views with the same lens and target. **Pin seat**, move to another seat, then **Compare seats** to use the same eye height for both addresses. The views stack on portrait screens.
- The ring marks field center. For a balcony, the rail message checks one line from the eye to that point against the opaque cap of the glass guard. It does not test posts, other people or the rest of the field. Even a small change of height can move that line above, through or below the cap. Use the rendered views for context.

**Save PNG** downloads both views on one 2400 × 1350 sheet. It includes the stadium name, time of day, seat addresses, viewing heights and distances to center in the units selected in Settings. Both pictures use the same lens and frame size, even when the live comparison is stacked on a phone. You can keep the sheet, edit the stadium, then compare a second export with the original.

## Change the atmosphere

Try a different time of day, fill the stands, preview venue lettering or hide the map. The roof, lettering, crowd and light controls are temporary. Bowl seats are cleared of spectators while you pick or compare, so another person cannot occupy the camera. **Stadium sound** starts muted. Enabling it loads two bundled ambient loops. The room, attendance and distance from the field affect the mix. Sound pauses in a hidden tab and stops when you leave.

Use the top-left arrow to exit. Escape closes the current panel or comparison, ends a walk, skips a flight or steps back from a room or chair before leaving. The previous Explore camera and tools return. Visiting does not add hospitality seats to the bowl count or write a change to the project.

## Outside a visit

The guided tours and the **Walk**, **Fly** and **Seat** tools show the same furnishings, paved forecourt, figures at the gate and location map. Tours furnish the room at each stop. Walking furnishes the clubs and shops of the concourses near you, with their accent lights on. Suites are fully furnished on a visit or at a tour's suite stop, not on foot. Under **From inside** in the properties panel you can hide the map or keep a studio backdrop in place of the sky.

## How destinations are chosen

The viewer uses the current layout, including fitted rooms, visibility and the seat inventory. A venue without a balcony does not get a balcony destination. A flight first checks the camera path and its near plane against the visible model. A blocked path uses a direct arrival. The checks describe the generated model and are not a survey of real-world access or visibility.

Room and seat addresses only live for the current design. Loading another project or editing the layout ends the visit. The editor and the visit share one WebGL context. The preview and comparisons use separate viewports on that canvas.

## Recheck a change

Run `bun run test src/tests/visit.test.ts` for the layout and camera checks. Run `node scripts/visit-audit.mjs` to exercise the live renderer across the preset library in Chromium. It uses a local test instance, checks room and suite camera clearance and first steps, tests the first chair of each fitted row at two aspect ratios, walks and returns, and verifies that the editor state and scene are restored.

After `bun run build`, the visit specs in the Playwright suite exercise the controls, optional sound, keyboard focus, touch and rotation. The phone checks use emulated screens.
