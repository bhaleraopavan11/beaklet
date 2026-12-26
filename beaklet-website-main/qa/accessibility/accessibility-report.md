# Accessibility (target WCAG 2.2 AA)

| Check | Status | Evidence |
|---|---|---|
| Page language set, zoom not blocked | PASS | A11Y-02 |
| All 30 images have `alt` | PASS | A11Y-01 |
| Checkout and account fields have labels, `aria-invalid`, linked and announced errors | PASS (inspection) | `Inputs.jsx`, `FormRow.jsx` |
| Dialogs trap focus, close on Escape, return focus | PASS (inspection) | `useDialog.js` |
| Keyboard walkthrough of every page | NOT TESTED | needs a browser |
| Focus visibility, colour contrast | NOT TESTED | needs a browser |
| Screen reader (NVDA, VoiceOver) | NOT TESTED | needs a browser and device |
| Reduced motion for films and animations | NOT TESTED | |
| axe or Lighthouse scan | NOT TESTED | |

This is not a WCAG conformance statement.
