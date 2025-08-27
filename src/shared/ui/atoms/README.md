# UI atoms

These components are thin wrappers around the design system (e.g., shadcn/radix) that enforce tokens and consistent usage.

Guidelines:
- Centralize spacing, radii, and colors via tokens.
- Export only minimal, stable props from atoms; compose in features/widgets.
- Avoid importing design primitives directly in features—consume atoms instead.
