# Design QA

**Source visual truth**

- Desktop: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\work\reference\source-desktop.png`
- Mobile: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\work\reference\source-mobile.png`

**Implementation evidence**

- Desktop: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\score-grader\qa\implementation-desktop.png`
- Mobile: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\score-grader\qa\implementation-mobile-v2.png`
- Full-view desktop comparison: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\score-grader\qa\comparison-desktop.png`
- Full-view mobile comparison: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\score-grader\qa\comparison-mobile-v2.png`
- Focused form comparison: `C:\Users\Administrator\Documents\Codex\2026-08-30\https-gcniprroll97-feishu-cn-share-base\score-grader\qa\comparison-form-focus.png`

**Viewport and normalization**

- Desktop source and implementation: 1280 × 720 pixels, 1280 × 720 CSS viewport, deviceScaleFactor 1.
- Mobile source and implementation: 390 × 844 pixels, 390 × 844 CSS viewport, deviceScaleFactor 1.
- Both comparisons use equal pixel dimensions and aligned top-left crops; no density resampling was needed.
- State: empty score form with default thresholds and the original QR artwork visible.

**Findings**

- No actionable P0/P1/P2 mismatches remain.
- Fonts and typography: Chinese system sans-serif fallback, title scale, body size, weight, line height, and wrapping align with the source at both target viewports.
- Spacing and layout rhythm: header height, content width, title origin, button width/radius, and desktop vertical positions align. The three requested subject inputs intentionally replace the source's one input; desktop uses three equal columns and mobile uses three stacked rows while preserving the source card treatment.
- Colors and visual tokens: page gray, white field surface, navy headings/button, muted body copy, borders, and corner radii match the reference palette.
- Image quality and asset fidelity: the header/brand/QR artwork is sourced directly from captured source evidence at native target sizes. The footer support mark uses the source SVG path. No placeholder or generated brand assets are used.
- Copy and content: source wording and hierarchy are retained, with the minimum required changes for three subjects and rating output.
- Icons: search and management actions use a consistent outline icon library; the footer mark uses the captured source asset.
- Responsiveness/accessibility: no clipping or overlap at 1280 × 720 or 390 × 844. Inputs have semantic labels, numeric bounds, focus rings, validation feedback, keyboard access, reduced-motion handling, and practical touch sizes.

**Primary interactions tested**

- Entered 93 / 78 / 59 and verified A / B / D subject grades plus a 76.7 / B average result.
- Verified reset behavior.
- Verified management login flow in local preview.
- Changed A/B/C thresholds, saved them, and verified success state.
- Uploaded a QR image, verified its preview/success state, then restored the default QR.
- Restored default thresholds (90 / 75 / 60).
- Checked browser console errors: none.

**Comparison history**

1. Initial mobile comparison found a P2 vertical-position drift: the primary query button appeared around 126 px above the source because the three required subject rows changed the form height.
2. Fixed mobile form/button spacing so the query button aligns with the source near the bottom of the 390 × 844 viewport.
3. Recaptured `implementation-mobile-v2.png` and compared it with the same source viewport in `comparison-mobile-v2.png`; the earlier P2 is resolved. The remaining footer offset is minor P3 polish and does not affect use or fidelity.

**Implementation Checklist**

- [x] Desktop source and implementation compared together.
- [x] Mobile source and implementation compared together.
- [x] Focused form region compared.
- [x] Core score and management interactions tested.
- [x] Console checked.
- [x] P2 mobile button position fixed and recaptured.

**Follow-up Polish**

- P3: The mobile footer sits slightly lower than the source because the required three-input form consumes more vertical space.

final result: passed
