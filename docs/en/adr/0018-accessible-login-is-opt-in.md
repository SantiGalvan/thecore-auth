# 18. The accessible login is opt-in until 1.0.0, through config.json

Date: 2026-12-22

## Status

Accepted

## Context

A design review of `Login` found that its default look falls short of WCAG AA and of its use on
handheld terminals: white text on the primary orange (`#f56907`) has a contrast of 3.04:1 where
4.5:1 is needed, the input border 1.47:1 where 3:1 is needed, inputs and button are 35-40px high,
and there is no way to check a typed password.

These values are defaults of the package's CSS variables, which are public API (ADR 0009). A search
of the default branch of the company's front-end and installation repositories on 2026-12-22 found
none that overrides the primary color or restyles the login page: a new default would change every
downstream product at its next update, without anyone choosing it. The RFID front ends and the
inventory app do set `--padding-input` (6-8px), which the login inputs also use.

The review also found defects that are not a matter of look, such as content cut off on small
screens and no message when the server is unreachable.

## Decision

1. **Defects are fixed for every host app**; the new look is opt-in.
2. **New optional `config.json` key `accessibleLogin`**, `false` by default. When `true`, `Login`
   uses stronger contrast and larger controls, and can show a control to reveal the password (point 6).
   Like any other key, a device config can set it for a single device (ADR 0006).
3. **The brand colors stay.** The button keeps white text on `#f56907` (3.04:1), and the version and
   the autologin retry keep the primary color, so these texts stay below WCAG AA with the option on
   too. The stronger contrast covers the input border and the placeholder. Decided by the maintainer
   on 2026-12-28 after seeing the alternatives on the page.
4. **The host app's CSS variables win.** A value the host app sets for a variable of the login page
   applies with `accessibleLogin` on too.
5. **The password starts hidden** and is hidden again at every submit. The control exists only with
   the option on, because on shared terminals it makes a password easier to read over the shoulder.
6. **New optional `config.json` key `passwordReveal`**, read only with `accessibleLogin` on. Decided by
   the maintainer on 2026-12-28.
   - `"never"`, the default when the key is absent: the control does not exist. Changed by the
     maintainer the same day, before the key was ever published: the default was `"timed"`, but with
     point 10 the control would have appeared at 1.0.0 on every installation, shared terminals included.
   - `"timed"`: the password is hidden again 10 seconds after the press that showed it. The
     duration is fixed, and typing does not restart it.
   - `"toggle"`: the password stays shown until the user hides it.
   - Any other value, `""` and `null` included, counts as `"never"` and logs a warning, so a mistake
     in the config leads to the safest case.
   - With `"timed"` and `"toggle"`, a second press hides the password at once, and so does the page
     going to the background: a device in standby can suspend the timer and wake up in someone
     else's hands.
7. **`Login` is the only login page; `SmartLogin` is merged into it.** Decided by the maintainer on
   2026-12-28.
   - `Login` takes over the visual options of `SmartLogin` as props: `backgroundSrc`,
     `backgroundOpacity`, `backgroundColor`, `cardVariant` (`"solid"` or `"glass"`), `cardPosition`,
     `logoPosition`, `showDivider` (new: `SmartLogin` always draws the divider) and `animateEntrance`.
     Their defaults keep today's look. `logoPosition` applies only to wide screens, because on narrow
     ones the logo is always on top, and the entrance animation never runs with
     `prefers-reduced-motion`.
   - `PackageRoutes` gets a `loginProps` prop, which it passes to `Login`: without it, the host apps
     on the default routes could not reach these options.
   - `SmartLogin` becomes a deprecated adapter over `Login`: it logs one `console.warn` per page load
     and is removed in 1.0.0 (ADR 0009, point 3). It translates the old prop names, and keeps its
     divider and its entrance animation on by default.
   - For the rest `SmartLogin` behaves as `Login`, so for a host app that uses it these change:
     - it runs autologin;
     - its show-password control exists only with `accessibleLogin` on and follows `passwordReveal`;
       `showPasswordToggle={false}` still removes it;
     - `overrideStyle` always replaces the default classes, and its `container` key applies;
     - `cardVariant="minimal"` looks like `"solid"`;
     - the browser stops a submit with empty or invalid fields;
     - the submit button shows no spinner: the loader already covers the form;
     - the ids of the page and of its fields become those of `Login`.
8. **The loader is announced and in Italian for everyone**, as a defect (point 1): the default text of
   `Loading` and `LoadingComponent` becomes "Caricamento...", like the other default texts, and both get
   `role="status"`. The darker overlay of `Loading`, which gives the text enough contrast, is a matter
   of look: it comes only with `accessibleLogin` on, while the login page is open.
   `Loader`, the loading screen with a logo, is announced for everyone too: it gets `role="status"` and
   a "Caricamento..." text only for screen readers; the text, not the role, is left out when the host
   app replaces its content with `NewLogoLoader`. Also for everyone, with the reduced motion preference
   on, the ring of `Loader` and `LogoLoader` stands still and the logo pulses slowly.

9. **The loading screen shows the logo of the login page for everyone** on the package routes: login,
   autologin and every loading of the host app. Decided by the maintainer on 2026-12-28. It is an
   explicit exception to point 1, which keeps changes of look opt-in: the logo is already the host
   app's own (`logoImg`), so the screen matches the page around it with nothing to pass, and an opt-in
   would have left most products with the old spinner.
   - It replaces the spinner completely: the loading props, made for the spinner,
     are ignored, texts included. A fixed text can be passed in `loaderProps`.
   - It looks like the loader of MyTask Planner: the logo fills the ring. Its colors come from the package's
     icon, soft shades of orange on white, so that the icon stands out, and a light orange ring.
     `Loader` used directly keeps its blue ones, which MyTask Planner relies on.
   - `loaderProps` of `PackageRoutes` changes gradients, ring color and text. A host app that wants another loading screen,
     the old spinner included, passes its own loading component, which always wins.
   - Host-app routes keep the spinner, because there the package does not know the logo.

10. **From 1.0.0 the accessible login is the only look of the login page, always on.** Decided by the
    maintainer on 2026-12-28.
    - `accessibleLogin` leaves `config.json`. A key left there is ignored silently, like any unknown
      key: `false` does not bring the old look back. The host app's CSS variables still win (point 4),
      so an app that wants the old border color and sizes sets them; the darker placeholder has no
      variable of its own.
    - `passwordReveal` stays, with the same values and the same default: without the key there is no
      show-password control, before and after 1.0.0.
    - On the 0.0.x line nothing changes, and the change is announced in the documentation only. This is
      an exception to ADR 0009, point 3: a warning for `false` would miss the installations without the
      key, which see the same change, and a warning for `true` would disturb the ones that are already
      ready and cannot remove the key yet.

## Considered options

- **Change the defaults for everyone**: rejected. It fixes every installation at once, but changes
  the look of every downstream product at an ordinary update.
- **A prop on `LoginFormProvider`**: rejected. Each host app would need a code change and a release,
  and a single device could not turn it on.
- **Documentation only**, with each host app setting the CSS variables: rejected. No host app
  sets the colors today, and variables cannot add the show-password control.
- **Near-black text on the brand orange (`#111827` on `#f56907`, 5.83:1)**: built and rejected by the
  maintainer because it looks wrong with the brand.
- **White text on a darker orange (`#c2410c`, 5.18:1)**: built and rejected by the maintainer for the
  same reason.
- **White text on `#c85000`**: rejected. At 4.56:1 it barely passes.
- **White text at 20px bold on the brand orange**: rejected. At 3.04:1 it barely passes the threshold
  for large text.
- **`passwordReveal` with `"toggle"` as the default**: rejected. A password left shown stays readable
  until someone hides it.
- **`passwordReveal` with `"timed"` as the default**: decided first, and replaced the same day by
  `"never"` (point 6).
- **`"never"` as the default only from 1.0.0**: rejected. It would publish a default already known to
  change, and add one more breaking change to announce.
- **Keep the old look at 1.0.0 behind the key**: rejected by the maintainer, who wants one login page.
- **A configurable duration**: rejected. It is one more key to validate and support, and a long value
  is `"toggle"` under another name.
- **Restarting the 10 seconds at every keystroke**: rejected. The password would stay readable for as
  long as the user types.
- **Make `SmartLogin` the default page**: rejected. It has layout defects of its own and does not
  support autologin.
- **Keep both pages on a shared form**: rejected. Two pages to test and document, for options that fit
  in one.
- **Remove `SmartLogin` at once**: rejected. A search of every branch of the 120 company repositories
  with web code, among the 203 visible to the maintainer on 2026-12-28, found no use of it, which
  corrects the premise of ADR 0009 that the company's products use it. Its rule still holds: nothing
  is removed before 1.0.0, and the package is public on npm, so a host app outside the company may
  import it.
- **Keep the old behavior inside the `SmartLogin` adapter**: rejected. It would keep the duplicated
  form, and a password shown with no time limit.
- **The visual options in `config.json`**: rejected. They belong to the host app's code, and the
  background URL could be changed on an installation without a release.
- **Keep `cardVariant="minimal"`**: rejected. Without the card, the labels can become unreadable on a
  dark or photographic background.
- **The logo loader only for host apps that pass `loaderProps`**: decided first, on 2026-12-28, and
  replaced the same day by point 9.
- **Keep the spinner for a loading that passes loading props**: rejected by the maintainer.
  The same app would show two different loading screens; who wants the spinner passes it.
- **A darker loader overlay for everyone**: rejected for the same reason as new defaults on the page.

## Consequences

- Installations that do not set the key keep today's contrast and control sizes until 1.0.0, when the
  look of their login page changes without a warning in the console: the README section "Upgrading to
  1.0.0" and the release notes are the only announcement.
- `passwordReveal` becomes public API: from 1.0.0 only a major can remove it.
- A host app that sets `--padding-input` keeps its own input padding with the option on, so its
  inputs reach the larger size only if it drops that override.
- With the option on, `Login` does not fully reach WCAG AA. A host app that needs it sets a darker
  `--color-primary` and `--color-primary-hover`.
- With `"timed"`, a slow typist can see the password hidden while still typing, and presses the control
  again.
- Until 1.0.0 `Login` has two looks to test and document, plus its visual options.
- SPOT-AUTH does not use `SmartLogin`, but one of its tests checks that the bundled CSS contains
  `#smart-login-page`: it must look for `#login-page` when SPOT-AUTH updates to the version that ships
  the merge.
- A host app that shows the default loader text sees it change from "Loading..." to "Caricamento...".
- A host app on the package routes without a loading component of its own sees the logo loader instead of
  the spinner at its next update, and loses the texts and styles it gave to the spinner through the loading props.
- The darker overlay of point 8 shows only where the spinner does: on host-app routes, or where a host app passes it.
- A host app whose logo has other colors gets the warm gradients until it passes its own.
