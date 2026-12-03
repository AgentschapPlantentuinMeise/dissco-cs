// Tailwind 3 has no package exports map, so an ES module needs the file name with .js.
import colors from 'tailwindcss/colors.js';
import { readFileSync } from 'node:fs';

// The default brand colors, also read by the colors form in site management (palette.ts).
const defaultSiteColors = JSON.parse(readFileSync(new URL('./src/default-site-colors.json', import.meta.url), 'utf8'));

// The brand colors read the CSS variables (their defaults are set on :root by the plugin below), so
// a palette set per site at runtime also changes every Tailwind class. The relative color syntax
// keeps opacity modifiers working: bg-cs-primary/10.
const fromVar = name => `rgb(from var(--cs-${name}) r g b / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // top-navbar, pt-navbar: the height of the fixed navbar (--cs-navbar-height in the theme).
      spacing: {
        navbar: 'var(--cs-navbar-height)',
      },
      boxShadow: {
        menu: '0 10px 30px rgba(0, 0, 0, 0.16)', // a dropdown or popover just below what opened it
        dialog: '0 25px 60px rgba(0, 0, 0, 0.3)', // a dialog or window above the page
      },
      colors: {
        cs: {
          primary: fromVar('primary'),
          secondary: fromVar('secondary'),
          accent: fromVar('accent'),
          dark: fromVar('dark'),
          tertiary: fromVar('tertiary'),
        },
        // Signal colors, named after what they mean: the same on every site, with every shade
        // (text-danger-700, bg-attention-50). Changing one here changes it everywhere.
        danger: colors.red, // errors, required fields, deleting
        success: colors.green, // saved, a requirement met
        attention: colors.amber, // announcements, warnings, "look here"
        award: colors.amber, // the winner of the quarter pool; its own name, so it can change on its own
        info: colors.sky, // someone is working on it; blue so it differs from success green and attention amber
        // Text colors, named after the role of the text; running text needs no class (body is set
        // once on body in citizen-science-theme.css).
        body: colors.gray[800], // running text, labels, menu items
        strong: fromVar('dark'), // headings at every level, names, emphasis within a sentence; the site's dark color, not black
        muted: colors.gray[600], // intros, descriptions, meta lines, dates, hints, tables, empty and loading states
        subtle: colors.gray[400], // only what nobody has to read: decorative icons, placeholders, disabled
        'on-dark-muted': 'rgb(255 255 255 / 0.75)', // secondary text on cs-dark or cs-primary; white adapts to any site palette
        // Lines and surfaces, named after their role; they work with bg-, border- and divide- alike.
        line: {
          strong: colors.gray[300], // the edge of something you type in or drag: fields, a switch that is off, a resize handle
          DEFAULT: colors.gray[200], // the frame of a block, and a line between blocks
          subtle: colors.gray[100], // a line between rows inside one block
        },
        page: '#f8f9fa', // the page behind every block
        surface: {
          DEFAULT: colors.white, // cards, panels, lists, fields
          subtle: colors.gray[50], // a recessed area inside a block: a footer, toolbar, open row, info strip
          muted: colors.gray[100], // a neutral fill: tag, read-only field, empty image, a hovered menu item
          strong: colors.gray[200], // the empty part of a bar; hover on something that is already muted
          // A light area in the site's own color. Mixed with white, not transparent: the review bulk bar
          // floats over the table, and a see-through tint lets the rows show through it.
          tint: 'color-mix(in srgb, var(--cs-primary) 5%, white)',
        },
        media: '#1e1e1e', // behind an image in a viewer
      },
    },
  },
  plugins: [
    // A site's own palette overrides these as inline styles on <html> (utility/site-colors.ts).
    ({ addBase }) =>
      addBase({
        ':root': Object.fromEntries(Object.entries(defaultSiteColors).map(([key, value]) => [`--cs-${key}`, value])),
      }),
  ],
};
