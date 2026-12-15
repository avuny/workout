import { pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';

/**
 * Linked provider identities (#6 account linking). One account across
 * providers: `(provider, provider_subject)` is unique so a provider
 * account resolves to exactly one user, and `(user_id, provider)` is
 * unique so an account links at most one identity per provider.
 * `email_at_provider` is the verified email the provider reported at
 * link time; it is evidence for the resolution rule, never a merge key
 * on its own (linking requires the signed-in account, #18 7726923070).
 */
export const identityProviderEnum = pgEnum('identity_provider', ['google', 'facebook', 'apple']);

export const identities = pgTable(
  'identities',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id),
    provider: identityProviderEnum('provider').notNull(),
    providerSubject: text('provider_subject').notNull(),
    emailAtProvider: text('email_at_provider').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('identities_provider_subject').on(table.provider, table.providerSubject),
    uniqueIndex('identities_user_provider').on(table.userId, table.provider),
  ],
);
