import { describe, expect, it } from 'vitest';

import { toAnnouncementDto } from '../../src/repositories/announcements.repository.js';
import { toFeedbackMessageDto, toFeedbackThreadDto } from '../../src/repositories/feedback.repository.js';
import { toForumReplyDto, toForumTopicDto } from '../../src/repositories/forum.repository.js';
import { toInstitutionDto } from '../../src/repositories/institutions.repository.js';
import { toManualDetailDto, toManualDto, toManualSummaryDto } from '../../src/repositories/manuals.repository.js';
import { toNavItemContactEmailDto, toNavItemDto } from '../../src/repositories/nav-items.repository.js';
import { toSiteImageDto } from '../../src/repositories/site-images.repository.js';
import { toUserProfileDto } from '../../src/repositories/user-profile.repository.js';
import { toHomeStepDto, toHonourBoardSettingsDto, toSiteColors, toSiteThemeDto } from '../../src/repositories/site-settings.repository.js';
import { toHonourBoardQuarterRecord } from '../../src/repositories/honour-board-quarters.repository.js';
import { toFormLayoutDto, toStoredFormDto } from '../../src/repositories/forms.repository.js';

// The DTO rule (see CLAUDE.md): camelCase, every field listed explicitly, never internal columns
// such as site_id. Checking the exact key set catches both a forgotten rename and a `...row`
// that would leak any (future) column.
const created = new Date('2026-01-02T03:04:05.000Z');
const later = new Date('2026-02-03T04:05:06.000Z');

describe('DTO mappers', () => {
  it('toAnnouncementDto', () => {
    const dto = toAnnouncementDto({
      id: '7', site_id: 3, title: { nl: 'T' }, description: { nl: 'D' }, target_type: 'project',
      target_project_slug: 'p', is_active: true, start_date: created, end_date: null, created_at: created,
      created_by: 10, updated_at: later, updated_by: 10,
    });
    expect(dto).toEqual({
      id: 7, title: { nl: 'T' }, description: { nl: 'D' }, targetType: 'project', targetProjectSlug: 'p',
      isActive: true, startDate: '2026-01-02T03:04:05.000Z', endDate: null,
    });
  });

  it('toStoredFormDto', () => {
    const layout_items = [{ kind: 'row' as const, terms: ['habitat'] }];
    const dto = toStoredFormDto({
      site_id: 3, form_name: 'Review project 3', template_project_id: 4, institution_id: '5', manual_id: null, layout_items,
      field_options: { habitat: { partialDate: true } }, updated_at: later, updated_by: 11,
    });
    expect(dto).toEqual({ formName: 'Review project 3', templateProjectId: 4, institutionId: 5, manualId: null, layout: layout_items,
      fieldOptions: { habitat: { partialDate: true } } });
  });

  it('toFormLayoutDto', () => {
    const layout_items = [{ kind: 'row' as const, terms: ['habitat'] }];
    const row = { site_id: 3, form_name: 'Review project 3', template_project_id: null, institution_id: null, manual_id: null,
      field_options: { habitat: { partialDate: true } }, updated_at: later, updated_by: 11 };
    expect(toFormLayoutDto({ ...row, layout_items })).toEqual({
      formName: 'Review project 3', items: layout_items, fieldOptions: { habitat: { partialDate: true } },
    });
    expect(toFormLayoutDto({ ...row, layout_items: null })).toBeNull();
  });

  it('toInstitutionDto', () => {
    const dto = toInstitutionDto({
      id: 1, site_id: 3, slug: 'meise', name: { nl: 'Meise' }, description: {}, email: null, phone: null,
      website: null, logo_mime_type: null, logo_updated_at: null, is_active: false, sort_order: 2,
      created_at: created, created_by: 10, updated_at: later, updated_by: 10,
    });
    expect(Object.keys(dto).sort()).toEqual(
      ['description', 'email', 'id', 'isActive', 'logoUpdatedAt', 'name', 'phone', 'slug', 'sortOrder', 'website']
    );
    expect(dto).toMatchObject({ isActive: false, sortOrder: 2 });
  });

  it('toSiteColors', () => {
    const colors = toSiteColors({
      site_id: 3, primary_color: '#111111', secondary_color: '#222222', accent_color: '#333333',
      dark_color: '#444444', tertiary_color: '#555555', updated_at: later, updated_by: 10,
    });
    expect(colors).toEqual({
      primary: '#111111', secondary: '#222222', accent: '#333333', dark: '#444444', tertiary: '#555555',
    });
  });

  it('toSiteColors is null for a site without a palette of its own', () => {
    const colors = toSiteColors({
      site_id: 3, primary_color: null, secondary_color: null, accent_color: null,
      dark_color: null, tertiary_color: null, updated_at: later, updated_by: 10,
    });
    expect(colors).toBeNull();
  });

  it('toSiteImageDto', () => {
    const dto = toSiteImageDto({ image_key: 'home', credit: 'Photo: X', updated_at: later });
    expect(dto).toEqual({ key: 'home', credit: 'Photo: X', updatedAt: '2026-02-03T04:05:06.000Z' });
  });

  it('toHomeStepDto keeps only title and body', () => {
    const dto = toHomeStepDto({ title: { nl: 'Kies' }, body: { nl: 'Een project' }, extra: 1 } as Parameters<typeof toHomeStepDto>[0]);
    expect(dto).toEqual({ title: { nl: 'Kies' }, body: { nl: 'Een project' } });
  });

  it('toNavItemDto leaves the admin-only contact email out', () => {
    const dto = toNavItemDto({
      site_id: 3, page_key: 'contact', is_active: true, content: { nl: 'x' }, intro: { nl: 'i' }, show_contact_form: true,
      contact_email: 'secret@example.org', sort_order: 4, updated_at: later,
    } as Parameters<typeof toNavItemDto>[0]);
    expect(dto).toEqual({ pageKey: 'contact', isActive: true, content: { nl: 'x' }, intro: { nl: 'i' }, showContactForm: true, sortOrder: 4 });
  });

  it('toFeedbackThreadDto and toFeedbackMessageDto', () => {
    const thread = toFeedbackThreadDto({
      id: 1, site_id: 3, reviewer_user_id: 10, reviewer_name: 'R', recipient_user_id: 11, recipient_name: 'S',
      subject: 'Hi', created_at: created, last_activity: later, reviewer_hidden_at: null, recipient_hidden_at: null,
      role: 'recipient', message_count: 2, unread_count: 1,
    } as Parameters<typeof toFeedbackThreadDto>[0]);
    expect(Object.keys(thread).sort()).toEqual([
      'createdAt', 'id', 'lastActivity', 'messageCount', 'recipientName', 'recipientUserId',
      'reviewerName', 'reviewerUserId', 'role', 'subject', 'unreadCount',
    ]);
    expect(thread.lastActivity).toBe('2026-02-03T04:05:06.000Z');

    const message = toFeedbackMessageDto({
      id: 5, thread_id: 1, author_user_id: 10, author_name: 'R', body: 'B', read_at: null, created_at: created,
    } as Parameters<typeof toFeedbackMessageDto>[0]);
    expect(message).toEqual({ id: 5, threadId: 1, authorUserId: 10, authorName: 'R', body: 'B', createdAt: '2026-01-02T03:04:05.000Z' });
  });

  it('toForumTopicDto and toForumReplyDto', () => {
    const topic = toForumTopicDto({
      id: 1, site_id: 3, author_user_id: 10, author_name: 'A', title: 'T', task_url: null, project_slug: 'p',
      project_label: 'P', body: 'B', created_at: created, last_activity: later, closed_at: null,
      reply_count: 4, last_seen_reply_count: null,
    } as Parameters<typeof toForumTopicDto>[0]);
    expect(Object.keys(topic).sort()).toEqual([
      'authorName', 'authorUserId', 'body', 'closedAt', 'createdAt', 'id', 'lastActivity',
      'lastSeenReplyCount', 'projectLabel', 'projectSlug', 'replyCount', 'taskUrl', 'title',
    ]);
    expect(topic.closedAt).toBeNull();

    const reply = toForumReplyDto({
      id: 9, site_id: 3, topic_id: 1, author_user_id: 10, author_name: 'A', body: 'B', created_at: created,
    } as Parameters<typeof toForumReplyDto>[0]);
    expect(reply).toEqual({ id: 9, topicId: 1, authorUserId: 10, authorName: 'A', body: 'B', createdAt: '2026-01-02T03:04:05.000Z' });
  });

  it('BIGSERIAL ids (strings from pg) become numbers in every DTO that promises one', () => {
    const institution = toInstitutionDto({
      id: '4', site_id: 3, slug: 's', name: {}, description: {}, email: null, phone: null,
      website: null, logo: null, is_active: true, sort_order: 0, created_at: created, updated_at: later,
    } as unknown as Parameters<typeof toInstitutionDto>[0]);
    expect(institution.id).toBe(4);

    const manual = toManualDetailDto(
      { id: '2', site_id: 3, title: {}, content: {}, updated_at: later } as unknown as Parameters<typeof toManualDetailDto>[0],
      []
    );
    expect(manual.id).toBe(2);

    const message = toFeedbackMessageDto({
      id: '8', thread_id: '6', author_user_id: 10, author_name: 'A', body: 'B', read_at: null, created_at: created,
    } as unknown as Parameters<typeof toFeedbackMessageDto>[0]);
    expect(message).toMatchObject({ id: 8, threadId: 6 });
  });

  it('the forum mappers turn BIGSERIAL ids (strings from pg) into numbers', () => {
    const topic = toForumTopicDto({
      id: '5', site_id: 3, author_user_id: 10, author_name: 'A', title: 'T', task_url: null, project_slug: null,
      project_label: null, body: 'B', created_at: created, last_activity: later, closed_at: null,
      reply_count: 0, last_seen_reply_count: null,
    } as unknown as Parameters<typeof toForumTopicDto>[0]);
    expect(topic.id).toBe(5);

    const reply = toForumReplyDto({
      id: '9', site_id: 3, topic_id: '5', author_user_id: 10, author_name: 'A', body: 'B', created_at: created,
    } as unknown as Parameters<typeof toForumReplyDto>[0]);
    expect(reply).toMatchObject({ id: 9, topicId: 5 });
  });

  it('toManualSummaryDto and toManualDetailDto', () => {
    const row = { id: 2, site_id: 3, title: { nl: 'H' }, content: { nl: 'C' }, updated_at: later };
    const summary = toManualSummaryDto({ ...row, linkedProjectSlugs: ['p'], attachmentLangs: ['nl'] } as Parameters<typeof toManualSummaryDto>[0]);
    expect(summary).toEqual({
      id: 2, title: { nl: 'H' }, content: { nl: 'C' }, updatedAt: '2026-02-03T04:05:06.000Z',
      linkedProjectSlugs: ['p'], attachmentLangs: ['nl'],
    });

    const detail = toManualDetailDto(row as Parameters<typeof toManualDetailDto>[0], [
      { lang: 'nl', filename: 'a.pdf', mime_type: 'application/pdf', file_size: 123 } as Parameters<typeof toManualDetailDto>[1][number],
    ]);
    expect(detail.attachments).toEqual({ nl: { filename: 'a.pdf', mimeType: 'application/pdf', size: 123 } });
  });

  it('toManualDto', () => {
    const dto = toManualDto({
      id: 2, site_id: 3, title: { nl: 'H' }, content: { nl: 'C' }, created_at: created, created_by: 10, updated_at: later, updated_by: 10,
    });
    expect(dto).toEqual({ id: 2, title: { nl: 'H' }, content: { nl: 'C' }, updatedAt: '2026-02-03T04:05:06.000Z' });
  });

  it('toNavItemContactEmailDto', () => {
    const row = { site_id: 3, contact_email: 'a@b.be' } as Parameters<typeof toNavItemContactEmailDto>[0];
    expect(toNavItemContactEmailDto(row)).toEqual({ email: 'a@b.be' });
    expect(toNavItemContactEmailDto(undefined)).toEqual({ email: null });
  });

  it('toSiteThemeDto', () => {
    const row = {
      site_id: 3, primary_color: null, secondary_color: null, accent_color: null,
      dark_color: null, tertiary_color: null, updated_at: later, updated_by: 10,
    } as Parameters<typeof toSiteThemeDto>[0];
    expect(toSiteThemeDto(row, 'Site')).toEqual({ colors: null, name: 'Site' });
    expect(toSiteThemeDto(null, null)).toEqual({ colors: null, name: null });
  });

  it('toUserProfileDto', () => {
    const row = { user_id: 7, preferred_language: 'fr', last_seen_at: later, created_at: created, updated_at: later } as Parameters<typeof toUserProfileDto>[0];
    expect(toUserProfileDto(row)).toEqual({ preferredLanguage: 'fr' });
    expect(toUserProfileDto({ preferred_language: null })).toEqual({ preferredLanguage: null });
  });

  it('toHonourBoardSettingsDto, with the defaults for a site without a row', () => {
    const row = { site_id: 3, honour_board_mode: 'recognition', honour_board_threshold: 20, updated_at: later, updated_by: 10 } as const;
    expect(toHonourBoardSettingsDto(row)).toEqual({ mode: 'recognition', threshold: 20 });
    expect(toHonourBoardSettingsDto(null)).toEqual({ mode: 'prize', threshold: 25 });
  });

  it('toHonourBoardQuarterRecord', () => {
    const pool = [{ userUrn: 'urn:madoc:user:5', name: 'Anna', count: 30 }];
    const record = toHonourBoardQuarterRecord({
      site_id: 3, quarter: '2026-Q3', prize_title: { nl: 'Rondleiding' }, prize_note: null, winner_user_urn: 'urn:madoc:user:5',
      pool, pool_threshold: 25, winner_chosen_at: created, updated_at: later, updated_by: 10,
    });
    expect(record).toEqual({
      prize: { title: { nl: 'Rondleiding' }, note: {} }, winnerUrn: 'urn:madoc:user:5', frozenPool: pool, frozenThreshold: 25, winnerChosenAt: created,
    });
    expect(toHonourBoardQuarterRecord(null)).toBeNull();
  });

  it('toHonourBoardQuarterRecord has no prize without a title', () => {
    const record = toHonourBoardQuarterRecord({
      site_id: 3, quarter: '2026-Q3', prize_title: null, prize_note: null, winner_user_urn: null, pool: null,
      pool_threshold: null, winner_chosen_at: null, updated_at: later, updated_by: 10,
    });
    expect(record?.prize).toBeNull();
  });
});
