# 16. Product components leave the package at 1.0.0

Date: 2026-12-21

## Status

Accepted. Settles the option ADR 0013 left open ("Move the SPOT RFID and MyTask components to a
separate package: rejected for now, to reconsider when 1.0.0 is grilled").

## Context

The package exports components written for single downstream products:

- under `src/components/SPOT RFID/`, for MyTrack: `Header` (MyTrack logo by default, the
  `home/:id` route hard-coded), `CardInputTag` (RFID TID/EPC fields), `CardInputRange` (reading
  power slider), `InputGroup` (label and input with the `--*-spot-rfid-*` CSS variables), and the
  device config pickers `ConfigFileReader` and `ConfigFileReaderAllBrowser`;
- under `src/components/MyTask/`: `Loader` and `LogoLoader`.

From 1.0.0 every export is part of the public API for at least five years (ADR 0009, ADR 0010).
Some of these components are not tied to their product at all (`Loader`, `LogoLoader`, the config
pickers, which serve the device config of ADR 0006); others have a reusable core wrapped in product
details (`Header`, `CardInputRange`); others are product code only (`CardInputTag`, `InputGroup`).
MyTrack stays on the 0.0.x maintenance line while it uses autologin with the backend token
(ADR 0010), and must keep working unchanged there.

## Decision

*(Amended 2026-12-28, #539: from 0.1.0 the pre-1.0.0 line is 0.x (ADR 0009, decision 6). Read "0.0.x" as
"0.x" throughout this ADR.)*

1. **Product component** (`CONTEXT.md`): an exported component written for a single downstream
   product. Product components stay on the 0.0.x line and leave the package at 1.0.0; from 1.x
   they live in that product's own code, not in a new package. For SPOT RFID that is the existing
   `@dev/spot-rfid` package, which every `@dev/spot-rfid-*` package already depends on.
2. **Reusable parts move into the package core now**, on the 0.0.x line, without changing what
   host apps import:
   - `Loader` and `LogoLoader` move to `src/components/loading/`; the `MyTask/` folder goes away.
   - `ConfigFileReader` and `ConfigFileReaderAllBrowser` move to `src/components/config/`.
     `ConfigFileReaderAllBrowser` takes its texts as props, with today's Italian texts as defaults.
     `ConfigFileReader` is deprecated in its favour.
   - New `AppHeader` (`src/components/header/`): logo, page title and logout/back buttons, all
     driven by props. The package draws no logo by default. Whatever the props say, it never shows
     the logout button in a backend token session.
   - New `RangeCard` (`src/components/card/`): a card with a range slider and a save button.
   - `Header` and `CardInputRange` become thin adapters over `AppHeader` and `RangeCard` that keep
     their current props, look and behaviour for MyTrack.
3. **Product components leave at 1.0.0**: `Header`, `CardInputTag`, `CardInputRange`, `InputGroup`,
   the `MyTrack.svg` asset, the `showHeaderButton` config key (read only by `Header`), and the
   `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` and `--shadow-spot-rfid-error`
   CSS variables (used only by `InputGroup`). `ConfigFileReader` leaves with them.
4. **Deprecated now** (ADR 0009 §3): each of them is documented as deprecated and, when used, logs
   one `console.warn` per page load naming its replacement (`AppHeader`, `RangeCard`,
   `ConfigFileReaderAllBrowser`, or "copy it into your app") and 1.0.0 as the removing major.
   MyTrack on the 0.0.x line keeps seeing these warnings; they change nothing at runtime.

## Considered options

- **A new package for the SPOT RFID components**: rejected. Once the reusable parts are in the
  core, what remains is two small components used by one product, which already has a base package;
  a new package would need its own SBOM, release evidence, audit and support period.
- **Keep the product components in the package after 1.0.0**: rejected. They would bind the
  package's public API, and its five-year support, to one product's needs.
- **Make every SPOT RFID component generic**: rejected for `InputGroup` (the core already has `Input`
  and `InputLabel`) and `CardInputTag` (RFID only). A generic API nobody else uses still has to be
  supported after 1.0.0.
- **Announce the removal without deprecation warnings**: rejected; ADR 0009 §3 applies to every
  removal, and a host app other than MyTrack would otherwise learn of it only at 1.0.0.

## Consequences

- Host apps on 0.0.x change nothing; they can adopt `AppHeader` and `RangeCard` whenever they like.
- When the SPOT RFID packages move to 1.x (after the secure login methods of phase 2),
  `@dev/spot-rfid` gains `InputGroup`, `CardInputTag` and the three CSS variables under the same
  names, so installation overrides (Florim) keep working; `spot-rfid-configuration` switches to
  `RangeCard` and `spot-rfid-frontend-commons` to `AppHeader`. No SPOT project uses
  `ConfigFileReader`. An Odoo task in the MyTrack project records the steps.
- The README section "Upgrading to 1.0.0" lists every removal.
- A new component proposed for a single product is a product component: it goes in that product's
  code, not in the package.
