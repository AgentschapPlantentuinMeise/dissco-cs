import { Pool } from 'pg';
import {
  HONOUR_BOARD_DEFAULT_THRESHOLD,
  HomeStepDto,
  HonourBoardMode,
  HonourBoardSettingsDto,
  MultilingualText,
  SiteColors,
  SiteThemeDto,
} from '@dissco-cs/shared-types';
import { caches } from '../infrastructure/cache/caches.js';

// One element of the home_steps column: the JSON written by setHomeSteps().
type HomeStepJson = { title: MultilingualText; body: MultilingualText };

// One row per site that set something of its own. Each group of settings (honour board, colors,
// home steps) has its own methods below, and each write sets only its own columns.
export type SiteSettingsRow = {
  site_id: number;
  honour_board_mode: HonourBoardMode;
  honour_board_threshold: number;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  dark_color: string | null;
  tertiary_color: string | null;
  home_steps: HomeStepJson[];
  updated_at: Date;
  updated_by: number;
};

type SiteColorColumns = Pick<SiteSettingsRow, 'primary_color' | 'secondary_color' | 'accent_color' | 'dark_color' | 'tertiary_color'>;

export class SiteSettingsRepository {
  constructor(
    private readonly pool: Pool,
    private readonly schemaRef: string
  ) {}

  private get table(): string {
    return `${this.schemaRef}.site_settings`;
  }

  private async getRow(siteId: number): Promise<SiteSettingsRow | null> {
    const result = await this.pool.query<SiteSettingsRow>(`SELECT * FROM ${this.table} WHERE site_id = $1`, [siteId]);
    return result.rows[0] ?? null;
  }

  // ---- honour board ----

  getHonourBoard(siteId: number): Promise<SiteSettingsRow | null> {
    return this.getRow(siteId);
  }

  async setHonourBoard(siteId: number, userId: number, settings: HonourBoardSettingsDto): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table} (site_id, honour_board_mode, honour_board_threshold, updated_by)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (site_id) DO UPDATE
      SET honour_board_mode = EXCLUDED.honour_board_mode,
          honour_board_threshold = EXCLUDED.honour_board_threshold,
          updated_at = NOW(),
          updated_by = EXCLUDED.updated_by
    `,
      [siteId, settings.mode, settings.threshold, userId]
    );
  }

  // ---- colors ----

  // Read on every page (the site's colors), changed only by the writes below, which clear the cache.
  getColors(siteId: number): Promise<SiteSettingsRow | null> {
    return caches.siteTheme.get(siteId, 'all', () => this.getRow(siteId));
  }

  async setColors(siteId: number, userId: number, colors: SiteColors): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table} (site_id, primary_color, secondary_color, accent_color, dark_color, tertiary_color, updated_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (site_id) DO UPDATE
      SET primary_color = EXCLUDED.primary_color,
          secondary_color = EXCLUDED.secondary_color,
          accent_color = EXCLUDED.accent_color,
          dark_color = EXCLUDED.dark_color,
          tertiary_color = EXCLUDED.tertiary_color,
          updated_at = NOW(),
          updated_by = EXCLUDED.updated_by
    `,
      [siteId, colors.primary, colors.secondary, colors.accent, colors.dark, colors.tertiary, userId]
    );
    caches.siteTheme.clear(siteId);
  }

  async clearColors(siteId: number, userId: number): Promise<void> {
    await this.pool.query(
      `
      UPDATE ${this.table}
      SET primary_color = NULL, secondary_color = NULL, accent_color = NULL, dark_color = NULL, tertiary_color = NULL,
          updated_at = NOW(), updated_by = $2
      WHERE site_id = $1
    `,
      [siteId, userId]
    );
    caches.siteTheme.clear(siteId);
  }

  // ---- home steps ----

  async getHomeSteps(siteId: number): Promise<HomeStepJson[]> {
    return (await this.getRow(siteId))?.home_steps ?? [];
  }

  async setHomeSteps(siteId: number, userId: number, steps: HomeStepJson[]): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO ${this.table} (site_id, home_steps, updated_by)
      VALUES ($1, $2::jsonb, $3)
      ON CONFLICT (site_id) DO UPDATE SET home_steps = EXCLUDED.home_steps, updated_at = NOW(), updated_by = EXCLUDED.updated_by
    `,
      [siteId, JSON.stringify(steps), userId]
    );
  }
}

// ---- DTO mapping ----

// row null: the site has no settings of its own, so the defaults apply.
export function toHonourBoardSettingsDto(row: Pick<SiteSettingsRow, 'honour_board_mode' | 'honour_board_threshold'> | null): HonourBoardSettingsDto {
  return row
    ? { mode: row.honour_board_mode, threshold: row.honour_board_threshold }
    : { mode: 'prize', threshold: HONOUR_BOARD_DEFAULT_THRESHOLD };
}

// row null: the site has no settings of its own. name: Madoc's site title (getSiteTitle).
export function toSiteThemeDto(row: SiteColorColumns | null, name: string | null): SiteThemeDto {
  return { colors: row ? toSiteColors(row) : null, name };
}

// null while the site has no palette of its own (the colors are set and cleared together).
export function toSiteColors(row: SiteColorColumns): SiteColors | null {
  if (
    row.primary_color === null ||
    row.secondary_color === null ||
    row.accent_color === null ||
    row.dark_color === null ||
    row.tertiary_color === null
  ) {
    return null;
  }
  return {
    primary: row.primary_color,
    secondary: row.secondary_color,
    accent: row.accent_color,
    dark: row.dark_color,
    tertiary: row.tertiary_color,
  };
}

export function toHomeStepDto(step: HomeStepJson): HomeStepDto {
  return { title: step.title, body: step.body };
}
