import { AuditLog } from '../models/AuditLog.js';
import { logger } from './logger.js';

/**
 * Record a back-office action. Never throws: the action has already happened, so a logging problem is
 * reported loudly rather than turned into a false failure. `actor` defaults to the signed-in user.
 */
export async function audit(req, action, entity, entityId, { label, changes, actor = req.user } = {}) {
  const id = entityId ? String(entityId) : undefined;
  try {
    await AuditLog.create({ actor: actor?._id, actorEmail: actor?.email, action, entity, entityId: id, label, changes, ip: req.ip });
  } catch (err) {
    logger.error('audit entry not saved', { action, entity, entityId: id, error: err });
  }
}
