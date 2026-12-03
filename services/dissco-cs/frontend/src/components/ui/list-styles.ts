// A list row with its actions far to the right lights up under the mouse, so it is clear which
// edit or delete icon belongs to which name (style guide, "Lijsten", variant A).
export const rowHoverClass = 'transition-colors duration-150 hover:bg-cs-primary/[0.06]';

// The name of a row in a list or table: medium weight, so it stands out from the other cells
// without competing with the column headers. A link in the site's color, plain text in strong.
export const rowNameClass = 'font-medium text-strong';
export const rowNameLinkClass = 'font-medium text-cs-primary no-underline hover:underline';

// The row that was just saved (useSavedFlash). The left border only shows on rows that have one.
export const savedRowClass = 'bg-success-50 border-l-success-600';
