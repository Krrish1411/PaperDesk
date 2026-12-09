# PaperDesk Design System

## 1. Visual Philosophy

PaperDesk avoids flat, generic "vibe-coded" UI templates by pairing **spacious modern SaaS layout hierarchy** (inspired by Linear, Raycast, and Vercel) with **tactile 3D surfaces**:

- **Typography:**
  - Display & Headings: `Plus Jakarta Sans` (weights 600–800, tight tracking)
  - UI & Body: `Inter`
  - Code, Cells, Shortcuts: `JetBrains Mono`
- **3D Tactile Card & Surface System (`src/index.css`):**
  - `.card-3d`: Crisp border + top inner specular highlight (`inset 0 1px 0`) + layered ambient drop shadow + subtle `-3px` lift on hover with luminous indigo border accent.
  - `.surface-3d`: Static elevated panels, headers, and dropdown menus without hover jump.
  - `.icon-3d`: Gradient squircle icon tiles (`from-rose-500 to-pink-600`, `from-emerald-500 to-teal-600`, `from-indigo-500 to-violet-600`, etc.) with top rim shine and bottom bevel shadow.
- **Color & Theme Support:**
  - **Light Mode:** Warm alabaster canvas (`#f5f7fb`), pure white cards (`#ffffff`), crisp slate typography.
  - **Dark Mode:** Deep obsidian canvas (`#08090e`), layered charcoal-slate cards (`#11131b`), luminous gradient headings (`.text-gradient-brand`).

## 2. Anti-Clutter Organization Rules

1. **No Fake/Placeholder Cards in the Main Directory:** Only 100% live, working tools appear in `All Tools`. Queued tools live separately in the `Roadmap` page.
2. **Automatic Category Grouping:** Selecting `All Sections` in `All Tools` automatically groups tools into clear category sections with 3D category icon headers and descriptions — never an undifferentiated flat wall of 100+ cards.
3. **No Redundant Helper Labels:** Avoid self-explanatory filler badges (`Live`, `Blueprint`, `"Auto-adapts as you use tools"`) or noisy checklist icons on cards.
4. **Focused Tool Workspace:** Opening any tool replaces the directory with a clean, full-width tool canvas with a single Back button, Pin toggle, and concise engine description.
