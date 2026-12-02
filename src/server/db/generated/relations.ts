import { relations } from 'drizzle-orm/relations';
import { tenants, invitations, greetings, sessions, workplaces } from './schema';

export const invitationsRelations = relations(invitations, ({ one }) => ({
  tenant: one(tenants, {
    fields: [invitations.tenantId],
    references: [tenants.id],
  }),
}));

export const tenantsRelations = relations(tenants, ({ many }) => ({
  invitations: many(invitations),
  greetings: many(greetings),
  sessions: many(sessions),
  workplaces: many(workplaces),
}));

export const greetingsRelations = relations(greetings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [greetings.tenantId],
    references: [tenants.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  tenant: one(tenants, {
    fields: [sessions.tenantId],
    references: [tenants.id],
  }),
}));

export const workplacesRelations = relations(workplaces, ({ one }) => ({
  tenant: one(tenants, {
    fields: [workplaces.tenantId],
    references: [tenants.id],
  }),
}));
