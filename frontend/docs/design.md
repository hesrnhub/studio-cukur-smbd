---
name: Studio Cukur
colors:
  surface: '#141313'
  surface-dim: '#141313'
  surface-bright: '#3a3939'
  surface-container-lowest: '#0f0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2b2a2a'
  surface-container-highest: '#363434'
  on-surface: '#e6e1e1'
  on-surface-variant: '#c4c7c8'
  inverse-surface: '#e6e1e1'
  inverse-on-surface: '#313030'
  outline: '#8e9192'
  outline-variant: '#444748'
  surface-tint: '#c6c6c6'
  primary: '#fdfdfc'
  on-primary: '#2f3131'
  primary-container: '#e0e0e0'
  on-primary-container: '#626363'
  inverse-primary: '#5d5f5f'
  secondary: '#a7c9f8'
  on-secondary: '#063258'
  secondary-container: '#274b73'
  on-secondary-container: '#99bbe9'
  tertiary: '#fffcff'
  on-tertiary: '#581d19'
  tertiary-container: '#ffd7d3'
  on-tertiary-container: '#974d47'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e2e2e2'
  primary-fixed-dim: '#c6c6c6'
  on-primary-fixed: '#1a1c1c'
  on-primary-fixed-variant: '#454747'
  secondary-fixed: '#d3e4ff'
  secondary-fixed-dim: '#a7c9f8'
  on-secondary-fixed: '#001c38'
  on-secondary-fixed-variant: '#254870'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb3ac'
  on-tertiary-fixed: '#3c0707'
  on-tertiary-fixed-variant: '#74322d'
  background: '#141313'
  on-background: '#e6e1e1'
  surface-variant: '#363434'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: 0em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.04em
  label-md:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Space Grotesk
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.08em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system embodies a modern, precision-engineered barbershop aesthetic built on industrial minimalism, chrome accents, and carbon surfaces. Designed for academic clarity and everyday utility, it prioritizes immediate cognitive ease for students, staff, and customers tracking queues and services.

The design movement combines Industrial Minimalism with Metallic Precision:
- Surfaces reflect the cold, sharp efficiency of steel shears, straight razors, and brushed aluminum clippers.
- Strict chromatic discipline: eliminating warm golds and amber cliches in favor of pure monochrome luminance tiers (chrome, brushed aluminum, carbon, deep obsidian).
- Immediate, unpretentious interactions designed for high-stress, glanceable contexts such as real-time queue monitors (`ANTREAN`) and quick service checkouts.
- High structural contrast, tactile button states, and zero-distraction utilitarian clarity.

## Colors

The palette establishes an authentic metallic monochrome hierarchy augmented by deep industrial steel and rust-accented highlights. It mimics cold-rolled steel, polished chrome, and deep matte carbon.

### Functional Color Roles
- **Canvas Base (`#615f5f` / `#121212`)**: Ultra-deep carbon floor providing contrast for metallic planes.
- **Surface Elevation 1 (`#181818`)**: Primary panel and container layer.
- **Surface Elevation 2 (`#222222`)**: Elevated cards, input wells, and interactive row items.
- **Surface Elevation 3 (`#2C2C2C`)**: Floating dialogs, active modal surfaces, and hover fills.
- **Border Subtle (`#333333`)**: Structural containment lines.
- **Border Metallic / Chrome (`#505050`)**: Standard border evoking raw industrial steel.
- **Border Highlight (`#385a83`)**: Focused states, active tabs, and primary queue badges.
- **Primary Accent (`#E0E0E0` - `#FFFFFF`)**: Crisp stainless steel and stark white used for primary actions, titles, and live status numbers.
- **Secondary Tone (`#385a83`)**: Industrial deep steel-blue for secondary metadata, column headers, and active navigational states.
- **Tertiary Tone (`#783530`)**: Muted industrial rust-red highlight for specialized markers, warnings, and system badges.
- **Subdued Muted (`#666666`)**: Helper labels and disabled controls.

### Semantic Status Mappings (Metallic Monochromatic)
- **Active / Calling Queue**: Stark White (`#FFFFFF`) with subtle silver glow (`rgba(224, 224, 224, 0.25)`).
- **Waiting / In-Progress**: Stainless Steel (`#385a83`).
- **Completed / Neutral Inactive**: Steel Gray (`#505050`).

## Typography

Typography reinforces the raw technical edge of barbershop equipment balanced with frictionless readability. 

- **Space Grotesk** commands all headings, queue indicators, prices, and navigation labels (`HOME`, `SERVICE`, `ANTREAN`). Its geometric, slightly mechanical grotesque terminals provide an authentic industrial feel without sacrificing structural cleanliness. All navigation links and queue badges default to uppercase tracking.
- **Inter** handles all narrative text, service item descriptions, disclaimers, and form inputs. It ensures zero eye strain in dark environments and preserves legibility at small sizes.
- **Monospace/Tabular Figures**: Numeric outputs, queue tokens (e.g., `A-01`, `B-14`), and financial tallies must consistently use tabular numeral formatting (`font-variant-numeric: tabular-nums`) to prevent shifting layouts in live-updating tables.

## Layout & Spacing

The layout model enforces a strict, predictable 12-column grid system built around a central viewport maximum width of `1200px` for optimal data density.

### Breakpoints & Adaptability
- **Mobile (`< 640px`)**: 4-column layout, `1rem` outer margin, `1rem` gutter. Bottom tab navigation bar replaces desktop header for rapid single-handed thumb tapping (`HOME`, `SERVICE`, `ANTREAN`).
- **Tablet (`640px - 1024px`)**: 8-column layout, `1.5rem` outer margin, `1rem` gutter. Service cards rearrange into 2-column cards; queue display splits into summary cards and an inline list.
- **Desktop (`> 1024px`)**: 12-column layout, `2.5rem` outer margin, `1.5rem` gutter. Sticky top navigation bar. Dedicated 3-column split view for real-time queue monitors alongside active service selection.

### Spacing Rhythm
- Compact vertical rhythm prevents excessive scrolling for students and operators.
- `space-xs` (4px) and `space-sm` (8px) are reserved for internal component padding, icon-text pairings, and status chips.
- `space-md` (16px) defines standard card padding, list item separation, and input gaps.
- `space-lg` (24px) and `space-xl` (32px) orchestrate distinct section blocks and layout splits.

## Elevation & Depth

Visual hierarchy does not use colored dropshadows or blur-heavy effects. Depth is achieved via **Tonal Stacking and Brushed Metallic Edges**:

1. **Floor (Level 0)**: Background `#615f5f` / `#121212`. Deep, non-reflective carbon.
2. **Structural Planes (Level 1)**: Cards, sidebars, and tables sit on `#181818` with a 1px solid perimeter of `#2C2C2C`.
3. **Elevated Surface (Level 2)**: Hover states, active tickets, and dropdown containers shift to `#222222` bordered by `#505050`.
4. **Specular Edge Lighting (Level 3 - Metallic Highlight)**:
   - Cards and containers feature an interior top hairline stroke (`box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, 0.12)`) simulating light skimming a beveled steel edge.
   - Modals and active calling tokens employ an ambient shadow: `0 8px 24px rgba(0, 0, 0, 0.7), 0 0 1px 1px rgba(56, 90, 131, 0.25)`.

## Shapes

The shape system employs an intentional **Soft Precision** (`roundedness: 1`):
- Base radius is `0.25rem` (4px) for small controls, buttons, badges, and form inputs.
- `rounded-lg` is `0.5rem` (8px) for modular cards, service tiles, and queue panels.
- `rounded-xl` is `0.75rem` (12px) strictly for full-screen floating dialogs and action sheets.

This restrained radius echoes machine tooling, straight blades, and stainless steel trays, rejecting oversized bubbly pill shapes in favor of an orderly, industrial profile.

## Components

### Navigation (Header & Bottom Bar)
- **Top Navigation Bar (Desktop)**: Solid `#181818` with a continuous bottom border of `1px solid #333333`. Contains logo/brandmark and 3 primary links: `HOME`, `SERVICE`, `ANTREAN`.
- **Navigation Links**: Uppercase Space Grotesk (`13px`, tracking `0.06em`). Inactive state is `#385a83`; active state is `#FFFFFF` with a crisp metallic underline bar (`2px solid #E0E0E0`).
- **Mobile Navigation Bar**: Fixed bottom dock (`#181818` with top border `#333333`), height `64px`, featuring 3 equidistant touch targets with icon and label.

### Buttons
- **Primary Button**: Solid brushed silver fill (`#E0E0E0`), dark carbon text (`#121212`, 600 weight). Hover shifts to pure white (`#FFFFFF`) with a micro-glow `0 0 8px rgba(255, 255, 255, 0.3)`. Pressed scale `0.98`.
- **Secondary Button**: Matte surface `#222222`, 1px steel border (`#385a83`), crisp white text (`#FFFFFF`). Hover shifts border to `#E0E0E0` and background to `#2C2C2C`.
- **Ghost / Destructive**: Transparent background with subdued steel text (`#385a83`) or high-contrast silver borders for utility actions.

### Cards & Service Tiles
- Background `#181818`, 1px border `#333333`, radius `8px` (`rounded-lg`).
- Top-edge specular accent (`inset 0 1px 0 rgba(255, 255, 255, 0.08)`).
- **Service Card**: Displays haircut or treatment name, duration badge, price tag in prominent white (`Space Grotesk`), and a quick "PILIH" (Select) button. Hover state elevates the border to `#385a83`.

### Queue Monitor (`ANTREAN`) Components
- **Now Serving Token Display**: Large high-contrast hero module (`#222222`, border `2px solid #385a83`). Houses the current queue number in extra-large tabular bold text (`48px`, `#FFFFFF`).
- **Queue Status List**: Alternating rows using `#181818` and `#1D1D1D`. Shows ticket number, customer name, barber assigned, and status indicator.
- **Status Chips**:
  - *Dipanggil (Calling)*: Background `#FFFFFF`, text `#121212`, bold Space Grotesk.
  - *Menunggu (Waiting)*: Border `1px solid #385a83`, background `#222222`, text `#CCCCCC`.
  - *Selesai (Done)*: Text `#666666`, border `1px dashed #333333`.

### Input Fields & Controls
- **Text Inputs**: Background `#151515`, border `1px solid #333333`, text `#FFFFFF`, placeholder `#666666`. Focus state triggers border `1px solid #385a83` without soft colored glows.
- **Checkboxes & Radios**: Industrial square/circle with `1px solid #385a83`. When checked, background fills with `#E0E0E0` with an inverted deep carbon `#121212` checkmark.