# Dense directories

Use `TableSchema.toolbarLayout: 'compact-list'` for the teal directory preset. Shared styling is in `styles/directory.css`; palette values live in `styles/tokens.css`.

- `toolbarItemOrder` orders real controls and their keyboard sequence. Built-ins are `page-size`, `filters`, `refresh`, `export`, and `columns`; custom actions use their IDs.
- `toolbarPrimaryItems` opts into a More dialog below 1080px of available table width. Keep the filter trigger and the primary action visible. Other controls remain available inside More, including the column chooser. Escape closes the dialog and restores focus.
- `columnChooserLabel` renames the working column chooser, e.g. Extra Fields.
- `paginationAppearance: 'minimal'` removes the first/last and jump controls while retaining numbered pages and the responsive counter.
- `ColumnSchema.cellActionId` renders a value as a keyboard-accessible action through `onRowAction`. Privacy-masked values remain non-interactive.
- Column `minWidth` is respected alongside `width`. Dense tables scroll within their panel instead of compressing data or overflowing the page.

Shared buttons size to content, allow long labels to wrap, and keep icons from shrinking. Use `w-full` to explicitly stretch a button. Composite input focus belongs to the outer control, with the editable input kept borderless; this avoids clipped inner focus outlines beside icons.
