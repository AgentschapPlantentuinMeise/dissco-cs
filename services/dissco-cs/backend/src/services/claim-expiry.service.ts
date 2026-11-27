import { CLAIM_EXPIRY_HOURS } from '@dissco-cs/shared-types';
import { ClaimExpiryRepository } from '../madoc-db/claim-expiry.repository.js';
import { resyncManifestTaskCounter, updateMadocTask } from '../madoc-client/tasks.js';

const RUN_EVERY_MS = 15 * 60 * 1000;

type ReportError = (err: unknown, details: Record<string, unknown>) => void;

// Releases every claim unchanged for CLAIM_EXPIRY_HOURS. Madoc has its own expiry job
// (cron/check-expired-manifests.ts), but it skips every project not in 'transcription' mode, and
// ours are all in 'annotation' mode. One task that fails does not stop the others.
async function expireOldClaims(repository: ClaimExpiryRepository, report: ReportError): Promise<void> {
  const cutoff = new Date(Date.now() - CLAIM_EXPIRY_HOURS * 60 * 60 * 1000);
  const claims = await repository.findExpiredClaims(cutoff);

  const manifestTasks = new Map<string, number>();
  for (const claim of claims) {
    try {
      await updateMadocTask(claim.siteId, claim.taskId, { status: -1, status_text: 'expired' });
      if (claim.parentTaskId) manifestTasks.set(claim.parentTaskId, claim.siteId);
    } catch (err) {
      report(err, { taskId: claim.taskId, siteId: claim.siteId });
    }
  }

  // Madoc only recounts a manifest's volunteers on a new claim, so without this a manifest whose
  // claims all expired would stay marked full.
  for (const [manifestTaskId, siteId] of manifestTasks) {
    try {
      await resyncManifestTaskCounter(siteId, manifestTaskId);
    } catch (err) {
      report(err, { manifestTaskId, siteId });
    }
  }
}

/**
 * Starts the claim expiry: once right away, then every 15 minutes. A run that is still busy is
 * not started a second time.
 * @param repository reads the expired claims from Madoc's tables
 * @param report receives every error, with the task or manifest it was about
 * Returns: nothing.
 */
export function startClaimExpiry(repository: ClaimExpiryRepository, report: ReportError): void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await expireOldClaims(repository, report);
    } catch (err) {
      report(err, {});
    } finally {
      running = false;
    }
  };

  void run();
  setInterval(() => void run(), RUN_EVERY_MS);
}
