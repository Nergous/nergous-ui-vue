# Changelog

All notable changes to the nergous-ui-vue design system are documented here.
The project loosely follows [Semantic Versioning](https://semver.org/).

## Unreleased

## v1.3.1 - 2026-12-22

### Changed

- `NDataTable`: the label of the sorted column is heavier and darker, in
  addition to the arrow; column widths stay the same.

### Fixed

- The toggle of an open `NPopover` (and so of `NColumnPicker`) gets the accent
  ring like an open `NSelect`; before, only the chevron turned.
- An open or focused `NMultiSelect` has the same ring (danger colored with an
  error) instead of a barely changed border.

## v1.3.0 - 2026-12-22

### Added

- `NDataTable`: `loading` and `loadingText` props, `v-model:page`
  (`update:page` is also emitted without it); `table.loading` message.
- `size="sm" | "md" | "lg"` on `NSelect`, `NSelectWithSearch`, `NMultiSelect`,
  `NDatePicker` and `NSegmented`.
- `disabled` options in `NSegmented`, `NRadioGroup` and `NTabs` now work.
- `NDatePicker` emits `update:invalid` for text it cannot read, marks the field
  invalid for form validation and no longer submits on Enter in that state;
  `datePicker.invalid` message.
- `NModal` `dismissible` prop (default `true`).
- `--header-h` token shared by `NSidebar` and `NTopbar` (68px).
- `useLabels` and `ICON_NAMES` exports.

### Changed

- The `NMultiSelect` dropdown panel is animated.
- `NSidebar` collapses smoothly: nothing is removed from the DOM, texts fade
  while the width changes, icons stay in place and group headings turn into
  dividers. Footer content receives the same `collapsed` flag and should fade
  its texts instead of removing them. Buttons in the footer draw 18px icons.
  The brand block is as high as the topbar (was 64px).
- The mobile drawer keeps its texts while sliding, takes and returns focus and
  emits `update:collapsed` on Escape.
- Control heights are aligned: `lg` is `--control-h` + 6px for every control
  (was 44px for `NInput`), `NSegmented` follows the density (was 38px).
- `NSelect` and `NMultiSelect` size themselves by the longest label (up to
  32ch), so choosing a value no longer changes their width.
- `NButton` wraps its content in `.n-btn__content`; `NDataTable` wraps cell
  content in `.n-table__cell`.
- `.trim` and `.number` models of `NInput` normalize the field text on
  change/blur, not while typing.
- `tone` types of `NAlert`, `NProgress` and `NActivityRow` list only the
  supported values. Full `Messages` dictionaries need the new keys.
- `--ok`, `--warn`, `--info` and the dark `--accent-h` are darker for contrast;
  themes set `color-scheme`. The lightbox backdrop is dark in both themes
  (`--lightbox-bg`).

### Fixed

- Toasts stay above modals and drawers, clickable and announced; closing a
  toast no longer makes the stack jump.
- Releasing a text selection outside a dialog no longer closes it; a
  confirmation cannot be dismissed while `loading`.
- `NPopover` stays open while selects and pickers inside it are used and can be
  reached with Tab; closing it with such popups inside no longer throws.
- Opening dropdowns no longer scrolls the page, the flip side is chosen once per
  opening, and the disappearing scrollbar no longer shifts the content.
- `Ctrl/Cmd+K` works with non-Latin keyboard layouts.
- `NDataTable`: the bulk bar covers the header instead of pushing rows down,
  locale-aware sorting, no column jitter, a usable stacked layout; pagination
  wraps and keeps a constant number of slots.
- `NIconTooltip` near the right edge, hidden `NTooltip` causing scrollbars.
- `NMultiSelect` keeps selected values that are not among the current options.
- `NRichText` keeps lists, headings and quotes after the last character is
  erased.
- Error fields keep the danger ring while focused; a loading button keeps its
  width; controls no longer depend on the optional reset for `box-sizing`.
- `NAnchoredForm` scroll spy no longer jumps back from a short last section.
- With a modal open, toast buttons are part of the Tab cycle.
- Tab leaves a popover correctly from a list opened by its first or last control.
- `NDatePicker` shows a message under unreadable text (unless its `NFormField`
  shows an error).
- The `NSelectWithSearch` list can be wider than a narrow control, so labels are
  not broken mid-word, and keeps its width while searching.

## v1.2.0 - 2026-10-06

### Added

- `NDatePicker`: one picker for `type="date" | "datetime" | "time" | "month"
  | "year"`, a themed replacement for native date inputs. The value is the
  string a native input would hold (`2026-10-06`, `2026-10-06T14:30`,
  `14:30`, `2026-10`, `2026`). The field accepts typed text in the locale
  format; the popup has a day grid whose title zooms out to months and years,
  hour/minute fields, `min`/`max` bounds and full keyboard support. Locale,
  first weekday and labels come from the locale provider (`datePicker.*`
  keys).
- `clock` icon.
- `NBrand` `logo` prop and `NSidebar` `brand.logo`: an image URL (for
  example the site favicon) shown in the brand tile instead of the text
  glyph. If the image fails to load, the glyph is shown again.

### Fixed

- Content-sized popups (`NMultiSelect`, `NDropdown`, `NPopover`) no longer
  shrink frame by frame after opening; `NMultiSelect` no longer starts at full
  viewport width. `useFloating` measured them with `scrollWidth`, which
  returned the width it had just set minus the border, so every ResizeObserver
  pass narrowed the popup by 2px. The natural width is now measured with inline
  sizing lifted.

## v1.1.0 - 2026-10-05

### Added

- Locale provider: `createLocale`, `provideLocale`, `useMessages`, the
  `Messages` type and built-in `enMessages`/`ruMessages`. Labels resolve as
  prop → dictionary → English default, across all components.
- Components extracted from a production admin: `NMultiSelect`, `NPopover`,
  `NFilterChips`, `NActionBar`, `NConfirmDialog`, `NSortHandle`, `NToolbar`,
  `NBreadcrumbs`, `NColumnPicker`, `NIconTooltip`.
- Composables: `useConfirm`, `useSortable` (drag, keyboard and FLIP
  reordering with announcements), `useHotkeys` (layout-independent),
  `useColumnVisibility`, `installEnterSubmit`.
- `NDataTable`: "select all N" for server lists (`total`,
  `v-model:allMatching`) and a `stacked` card layout on phones.
- `NPagination`: `hideOnSinglePage` with `total`, and `navLabel`.
- `NButton`: `badge` counter.
- `useScrollSpy`: `scroller: "ancestor"` for page-flow forms.
- `createFormat`: `timeZone` option, `formatBytes` and `plural`
  (`Intl.PluralRules`).
- `columns` icon.

### Fixed

- `NSelect`/`NSelectWithSearch` put `aria-label` and other attributes on the
  wrapper instead of the combobox, leaving standalone selects unnamed.
- `NSidebar` rendered nothing for href items without `linkAs`.
- Contrast (WCAG AA): light `--text-3`, sidebar badge, table selection count and
  disabled checkbox labels.

## v1.0.7 - 2026-10-05

### Added

- Add an opt-in `preset="full"` to `NRichText`: undo/redo, underline,
  subscript/superscript, H4, alignment, images (URL dialog, app picker through
  `pickImage`, double-click editing), tables (insert dialog, row/column
  toolbar, Tab navigation), horizontal rules, links opening in a new tab, a
  file picker for links through `pickLink` and a full-screen mode.
- Keep images, tables, extra headings, sub/sup and validated layout styles in
  the full preset's sanitizer allowlist; image sources accept http, https and
  relative URLs only.
- Size the editable area through `--n-rte-min-height` / `--n-rte-max-height`.
- Add underline, subscript, superscript, alignment, table, rule, undo, redo,
  maximize and minimize icons.

### Fixed

- Drop SVG, MathML and frame elements together with their content in the
  editor sanitizer.

## v1.0.6 - 2026-09-24

### Added

- Add an opt-in rows-per-page selector to `NPagination` through
  `v-model:pageSize`, `pageSizes` and a locale-agnostic `pageSizeLabel`.

## v1.0.5 - 2026-09-24

### Added

- Add opt-in direct page navigation to `NPagination` with validated input,
  keyboard submission and locale-agnostic labels.

## v1.0.4 - 2026-09-17

### Fixed

- Restore cache-first archive installation with registry fallback so clean CI
  runners can resolve Vue without bypassing peer dependency validation.

### Added

- Real light/dark component and admin screenshots in README, with a reproducible
  isolated capture command. Screenshot assets stay outside the npm package.
- TSDoc for public components, props, events, slots, composables and formatter
  return values, with an automated TypeScript symbol-documentation gate.

## v1.0.3 — 2026-09-16

### Changed

- Renamed package and repository from `nergous-cit-ui-vue` to
  `nergous-ui-vue`. Update dependency names, import paths, vendored folder
  names and GitHub URLs when upgrading to this release.
- Make npm package installation the primary documented workflow; replace vendored
  imports and remove obsolete snapshot download instructions.
- Exclude maintainer development notes from the npm archive while retaining API
  and migration documentation. Ignore local agent notes and generated tarballs.
- Require offline archive consumer installation and validate the allowed package
  files to prevent development artifacts from entering releases.

### Fixed

- Import NToaster in the toast example and document the public stylesheet export.
- Correct outdated migration and release guidance.

## v1.0.2 — 2026-09-15

### Production stabilization — 2026-09-15

- Sanitize editor HTML on mount, external updates, paste and drop; reject unsafe
  and obfuscated URLs, preserve keyboard selection and drop caret placement.
- Guard/validate theme storage and retain legacy preference keys/reset class.
- Coordinate overlay layering/inertness and focus restoration, bound tall modals,
  add `dialogLabel`, and float select/dropdown popups outside scroll clipping.
- Fix disabled/loading link activation, table checkbox keyboard, stale pagination,
  searchable-select ARIA/Tab/focus, async palette selection and initial lightbox arrows.
- Enforce dropzone type/count, fit mobile toasts, honor scroll offset and return
  an em dash for empty/invalid number input. Improve error-text contrast.
- Add TypeScript contracts, isolated browser/axe regressions, SFC/export checks,
  cache-first archive consumer smoke and CI, with no new runtime dependency.
- Document package installation, API, migration and release checks. No registry
  publication or consumer synchronization is performed by this GitHub release.

### Fixed

- Select option clicks no longer re-activate a wrapping label and reopen the popup.
- `NSelectWithSearch` uses English search/empty labels by default; consumers can
  supply localized text through its existing props.
- Earlier modal/select fixes were shared with one vendored snapshot. The production
  stabilization above remains canonical-library-only until consumers update.

## v1.0.1 — 2026-07-18

### Added

- `NSelectWithSearch`, a searchable single-select listbox with client-side filtering.
- `rowClass` support in `NDataTable` for per-row classes.

### Fixed

- `NSelect` wraps long option labels and keeps its dropdown within the control width.
- `NToaster` vertically centers title-only and message-only single-line toasts.
- `NSelect` listboxes remain visible inside `NModal`, and Escape closes the listbox before the dialog.

## v1.0.0 — 2026-06-30

Initial release as a standalone repository (snapshot-distribution model).

First public cut of the nergous-ui-vue Vue 3 design system, extracted from an
application-local component collection:

- Themeable & density-aware design tokens (`styles/tokens.css`).
- 40 components across primitives, forms, data-display, feedback, overlays and
  navigation (including the admin-shell set: `NSidebar`, `NTopbar`, `NDataTable`,
  `NCommandPalette`, `NWizard`, `NAnchoredForm`).
- Composables: `useTheme`, `useToast`, `useScrollSpy`.
- Locale-agnostic formatting helpers (`createFormat`, `toDate`).
- Bundled Manrope + JetBrains Mono subsets.
