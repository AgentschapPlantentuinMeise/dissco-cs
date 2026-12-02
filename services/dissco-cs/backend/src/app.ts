import { existsSync, readFileSync } from 'node:fs';

import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

import { DisscoCSDatabase } from './database/database.js';
import { HonourBoardRepository } from './madoc-db/honour-board.repository.js';
import { HonourBoardQuarterLoader } from './madoc-db/honour-board.loader.js';
import { StatsRepository } from './madoc-db/stats.repository.js';
import { verifiedJwt } from './auth/auth.js';
import { requestLog } from './infrastructure/request-log.js';
import { errorResponse } from './infrastructure/error-response.js';
import { announcementsController } from './controllers/announcements.controller.js';
import { clientErrorsController } from './controllers/client-errors.controller.js';
import { contactController } from './controllers/contact.controller.js';
import { captureModelsController } from './controllers/capture-models.controller.js';
import { forumController } from './controllers/forum.controller.js';
import { formsController } from './controllers/forms.controller.js';
import { iiifController } from './controllers/iiif.controller.js';
import { institutionsController } from './controllers/institutions.controller.js';
import { manualsController } from './controllers/manuals.controller.js';
import { userProfileController } from './controllers/user-profile.controller.js';
import { siteSettingsController } from './controllers/site-settings.controller.js';
import { honourBoardQuartersController } from './controllers/honour-board-quarters.controller.js';
import { projectsController } from './controllers/projects.controller.js';
import { feedbackController } from './controllers/feedback.controller.js';
import { reviewController } from './controllers/review.controller.js';
import { navItemsController } from './controllers/nav-items.controller.js';
import { siteThemeController } from './controllers/site-theme.controller.js';
import { siteImagesController } from './controllers/site-images.controller.js';
import { homeStepsController } from './controllers/home-steps.controller.js';
import { statsController } from './controllers/stats.controller.js';
import { tasksController } from './controllers/tasks.controller.js';

export function createDisscoCSApp(
  database: DisscoCSDatabase,
  statsRepository: StatsRepository,
  honourBoardRepository: HonourBoardRepository
): Hono {
  const app = new Hono();

  app.get('/api/dissco-cs/health', c => c.text('ok'));

  // Logging and errors (see infrastructure/request-log.ts): every request is logged once, every
  // uncaught error becomes a JSON error answer here (see error-response.ts) and a 5xx is stored by
  // the middleware -- controllers only catch errors when they answer something else.
  app.use('/api/dissco-cs/*', verifiedJwt);
  app.use('/api/dissco-cs/*', requestLog(database.appLog));
  app.onError(errorResponse);
  app.notFound(c => c.json({ error: 'Not Found' }, 404));

  // Each controller gets exactly the repositories it uses.
  const quarterLoader = new HonourBoardQuarterLoader(database.siteSettings, database.honourBoardQuarters, honourBoardRepository);
  app.route('/api/dissco-cs/client-errors', clientErrorsController(database.appLog));
  app.route('/api/dissco-cs/forum', forumController(database.forum));
  app.route('/api/dissco-cs/nav-items', navItemsController(database.navItems));
  app.route('/api/dissco-cs/contact', contactController(database.navItems));
  app.route('/api/dissco-cs/site-theme', siteThemeController(database.siteSettings));
  app.route('/api/dissco-cs/site-images', siteImagesController(database.siteImages));
  app.route('/api/dissco-cs/home-steps', homeStepsController(database.siteSettings));
  app.route('/api/dissco-cs/announcements', announcementsController(database.announcements));
  app.route('/api/dissco-cs/institutions', institutionsController(database.institutions, database.forms));
  app.route('/api/dissco-cs/stats', statsController(database.institutions, database.forms, statsRepository, quarterLoader));
  app.route('/api/dissco-cs/projects', projectsController(database.institutions, database.manuals, database.forms));
  app.route('/api/dissco-cs/tasks', tasksController());
  app.route('/api/dissco-cs/iiif', iiifController());
  app.route('/api/dissco-cs/capture-models', captureModelsController());
  app.route('/api/dissco-cs/manuals', manualsController(database.manuals, database.forms));
  app.route('/api/dissco-cs/forms', formsController(database.forms, database.institutions, database.manuals));
  app.route('/api/dissco-cs/review', reviewController());
  app.route('/api/dissco-cs/feedback', feedbackController(database.feedback));
  app.route('/api/dissco-cs/user-profile', userProfileController(database.userProfile));
  app.route('/api/dissco-cs/site-settings', siteSettingsController(database.siteSettings));
  app.route('/api/dissco-cs/honour-board-quarters', honourBoardQuartersController(database.honourBoardQuarters, quarterLoader));

  // Frontend static serving — only active in Docker where frontend-dist is bundled in.
  if (existsSync('./frontend-dist/index.html')) {
    const indexHtml = readFileSync('./frontend-dist/index.html', 'utf-8');

    app.use('/cs-assets/*', serveStatic({
      root: './frontend-dist',
      rewriteRequestPath: path => path.replace('/cs-assets', ''),
      // The build puts a hash in every file name: a release gives a changed file a new name, so a
      // name never gets other content and the browser may keep the file for a year.
      onFound: (_path, c) => {
        c.header('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }));

    // The opposite for the page itself: after a release the browser must fetch the new index.html,
    // because it names the new files.
    app.get('/s/*', c => {
      c.header('Cache-Control', 'no-cache');
      return c.html(indexHtml);
    });
  }

  return app;
}
