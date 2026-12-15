import { useState, type FormEvent } from 'react';
import {
  limitSchema,
  type EntitlementOverride,
  type Limit,
  type LimitOverrides,
  type Plan,
} from '@avuny/workout-contracts';
import type { PlansAdminApi } from '../plans/api';
import type { OverridesAdminApi } from './api';
import { useOverrides, type OverridesController } from './use-overrides';

/**
 * Limit-override fields are text: blank leaves the plan value unchanged,
 * "unlimited" grants null, a whole number grants that cap. Anything else
 * is invalid and blocks saving — the server re-checks regardless.
 */
type LimitFields = Record<Limit, string>;

const blankFields: LimitFields = {
  'max-templates': '',
  'max-exercises-per-workout': '',
  'max-custom-exercises': '',
};

function toFields(overrides: LimitOverrides): LimitFields {
  const fields = { ...blankFields };
  for (const key of limitSchema.options) {
    if (!(key in overrides)) continue;
    fields[key] = overrides[key] === null ? 'unlimited' : String(overrides[key]);
  }
  return fields;
}

/** Null when any field is not blank, "unlimited", or a non-negative integer. */
function fromFields(fields: LimitFields): LimitOverrides | null {
  const overrides: LimitOverrides = {};
  for (const key of limitSchema.options) {
    const raw = fields[key].trim().toLowerCase();
    if (raw === '') continue;
    if (raw === 'unlimited') {
      overrides[key] = null;
      continue;
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) return null;
    overrides[key] = value;
  }
  return overrides;
}

function LimitInputs({
  fields,
  onChange,
  labelPrefix,
}: {
  fields: LimitFields;
  onChange: (fields: LimitFields) => void;
  labelPrefix: string;
}) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
      {limitSchema.options.map((key) => (
        <label key={key}>
          {key} (blank = plan value, unlimited = no cap)
          <input
            aria-label={`${labelPrefix} limit ${key}`}
            value={fields[key]}
            placeholder="plan value"
            onChange={(event) => onChange({ ...fields, [key]: event.target.value })}
            style={{ display: 'block', width: 170 }}
          />
        </label>
      ))}
    </div>
  );
}

function PlanSelect({
  plans,
  value,
  onChange,
  label,
}: {
  plans: Plan[];
  value: string;
  onChange: (planId: string) => void;
  label: string;
}) {
  return (
    <label style={{ display: 'block', marginTop: 8 }}>
      Granted plan (optional)
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{ display: 'block' }}
      >
        <option value="">No plan — limit overrides only</option>
        {plans.map((plan) => (
          <option key={plan.id} value={plan.id}>
            {plan.name} ({plan.slug})
          </option>
        ))}
      </select>
    </label>
  );
}

function statusOf(override: EntitlementOverride): string {
  if (override.revokedAt) return `revoked ${override.revokedAt}`;
  if (Date.parse(override.expiresAt) <= Date.now()) return `expired ${override.expiresAt}`;
  return `active until ${override.expiresAt}`;
}

function OverrideRow({
  override,
  controller,
}: {
  override: EntitlementOverride;
  controller: OverridesController;
}) {
  const [planId, setPlanId] = useState(override.planId ?? '');
  const [limitFields, setLimitFields] = useState<LimitFields>(toFields(override.limitOverrides));
  const [expiresAt, setExpiresAt] = useState(override.expiresAt.slice(0, 16));
  const limitOverrides = fromFields(limitFields);
  const revoked = override.revokedAt !== null;
  const grantsSomething =
    planId !== '' || (limitOverrides !== null && Object.keys(limitOverrides).length > 0);
  const expiryValid = expiresAt !== '' && Date.parse(expiresAt) > Date.now();
  const planName = controller.plans.find((plan) => plan.id === override.planId)?.name;

  return (
    <li style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: '#555' }}>
        user {override.userId} · {statusOf(override)}
        {override.planId ? ` · plan ${planName ?? override.planId}` : ' · no plan grant'}
      </div>
      <PlanSelect
        plans={controller.plans}
        value={planId}
        onChange={setPlanId}
        label={`override ${override.id} plan`}
      />
      <LimitInputs
        fields={limitFields}
        onChange={setLimitFields}
        labelPrefix={`override ${override.id}`}
      />
      <label style={{ display: 'block', marginTop: 8 }}>
        Expires at
        <input
          type="datetime-local"
          aria-label={`override ${override.id} expiry`}
          value={expiresAt}
          onChange={(event) => setExpiresAt(event.target.value)}
          style={{ display: 'block' }}
        />
      </label>
      {limitOverrides === null ? (
        <p role="alert" style={{ color: '#b00020' }}>
          Limit overrides must be blank, "unlimited", or a whole number of 0 or more.
        </p>
      ) : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={
            controller.busy || revoked || limitOverrides === null || !grantsSomething || !expiryValid
          }
          onClick={() =>
            limitOverrides &&
            void controller.update(override.id, {
              planId: planId === '' ? null : planId,
              limitOverrides,
              expiresAt: new Date(expiresAt).toISOString(),
            })
          }
        >
          Save override
        </button>
        {!revoked ? (
          <button
            type="button"
            disabled={controller.busy}
            onClick={() => {
              if (
                window.confirm(
                  `Revoke this grant for user ${override.userId}? It stops applying immediately; their data is untouched and the grant stays listed as revoked.`,
                )
              ) {
                void controller.remove(override.id);
              }
            }}
          >
            Revoke override
          </button>
        ) : null}
        <button
          type="button"
          disabled={controller.busy}
          onClick={() => void controller.loadPreview(override.userId)}
        >
          Preview effective entitlements
        </button>
      </div>
    </li>
  );
}

/**
 * Per-user overrides admin screen (#15 slice 5): grant one user a plan
 * and/or custom limits with a mandatory future expiry, edit or revoke
 * the grant, and preview the effective entitlements the server resolves
 * for that user before saving. Enforcement gates on features/limits,
 * never plan names; the server enforces `users:override`.
 */
export function OverridesScreen({
  api,
  plansApi,
}: {
  api: OverridesAdminApi;
  plansApi: PlansAdminApi;
}) {
  const controller = useOverrides(api, plansApi);
  const [filterUserId, setFilterUserId] = useState('');
  const [userId, setUserId] = useState('');
  const [planId, setPlanId] = useState('');
  const [limitFields, setLimitFields] = useState<LimitFields>(blankFields);
  const [expiresAt, setExpiresAt] = useState('');
  const limitOverrides = fromFields(limitFields);
  const grantsSomething =
    planId !== '' || (limitOverrides !== null && Object.keys(limitOverrides).length > 0);
  const expiryValid = expiresAt !== '' && Date.parse(expiresAt) > Date.now();

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!limitOverrides) return;
    const created = await controller.create({
      userId: userId.trim(),
      planId: planId === '' ? null : planId,
      limitOverrides,
      expiresAt: new Date(expiresAt).toISOString(),
    });
    if (created) {
      setPlanId('');
      setLimitFields(blankFields);
      setExpiresAt('');
    }
  }

  return (
    <section>
      <h2>User overrides</h2>
      <p>
        {controller.overrides.length} grants · config version {controller.version}. A grant gives
        one user a plan and/or custom limits until it expires or is revoked; existing data is
        never touched.
      </p>

      {controller.error ? (
        <p role="alert" style={{ color: '#b00020' }}>
          {controller.error}
        </p>
      ) : null}
      {controller.loading ? <p>Loading overrides…</p> : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void controller.refresh(filterUserId.trim() === '' ? undefined : filterUserId.trim());
        }}
        style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}
      >
        <label>
          Filter by user id (blank = all)
          <input
            aria-label="filter user id"
            value={filterUserId}
            onChange={(event) => setFilterUserId(event.target.value)}
            style={{ display: 'block', width: 320 }}
          />
        </label>
        <button type="submit" disabled={controller.busy}>
          Filter
        </button>
      </form>

      {!controller.loading && controller.overrides.length === 0 ? (
        <p>No overrides yet. Grant the first one below.</p>
      ) : null}

      <ul style={{ paddingLeft: 18 }}>
        {controller.overrides.map((override) => (
          <OverrideRow key={override.id} override={override} controller={controller} />
        ))}
      </ul>

      {controller.preview ? (
        <div style={{ marginTop: 16 }}>
          <h3>Effective entitlements for {controller.previewUserId}</h3>
          <p>
            Plan {controller.preview.plan} · source {controller.preview.source} · version{' '}
            {controller.preview.version}
            {controller.preview.expiresAt ? ` · expires ${controller.preview.expiresAt}` : ''}
          </p>
          <p>Features: {controller.preview.features.join(', ') || 'none'}</p>
          <ul style={{ paddingLeft: 18 }}>
            {limitSchema.options.map((key) => (
              <li key={key}>
                {key}:{' '}
                {controller.preview!.limits[key] === null
                  ? 'unlimited'
                  : controller.preview!.limits[key]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={(event) => void onCreate(event)} style={{ marginTop: 24 }}>
        <h3>New override</h3>
        <label style={{ display: 'block' }}>
          User id
          <input
            required
            aria-label="new override user id"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            placeholder="00000000-0000-4000-8000-000000000000"
            style={{ display: 'block', width: 320 }}
          />
        </label>
        <button
          type="button"
          disabled={controller.busy || userId.trim() === ''}
          onClick={() => void controller.loadPreview(userId.trim())}
          style={{ marginTop: 4 }}
        >
          Preview current entitlements before saving
        </button>
        <PlanSelect
          plans={controller.plans}
          value={planId}
          onChange={setPlanId}
          label="new override plan"
        />
        <LimitInputs fields={limitFields} onChange={setLimitFields} labelPrefix="new override" />
        {limitOverrides === null ? (
          <p role="alert" style={{ color: '#b00020' }}>
            Limit overrides must be blank, "unlimited", or a whole number of 0 or more.
          </p>
        ) : null}
        <label style={{ display: 'block', marginTop: 8 }}>
          Expires at (required, must be in the future)
          <input
            required
            type="datetime-local"
            aria-label="new override expiry"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
            style={{ display: 'block' }}
          />
        </label>
        {!grantsSomething ? (
          <p>Grant a plan, at least one limit override, or both.</p>
        ) : null}
        <button
          type="submit"
          disabled={
            controller.busy ||
            userId.trim() === '' ||
            limitOverrides === null ||
            !grantsSomething ||
            !expiryValid
          }
          style={{ marginTop: 8 }}
        >
          {controller.busy ? 'Saving…' : 'Grant override'}
        </button>
      </form>
    </section>
  );
}
