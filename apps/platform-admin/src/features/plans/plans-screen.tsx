import { useState, type FormEvent } from 'react';
import {
  featureSchema,
  limitSchema,
  type Feature,
  type Limit,
  type Limits,
  type Plan,
} from '@avuny/workout-contracts';
import type { PlansAdminApi } from './api';
import { usePlans, type PlansController } from './use-plans';

/** Limit fields are text in the form: blank means unlimited (null), never 0. */
type LimitFields = Record<Limit, string>;

function toFields(limits: Limits): LimitFields {
  return {
    'max-templates': limits['max-templates'] === null ? '' : String(limits['max-templates']),
    'max-exercises-per-workout':
      limits['max-exercises-per-workout'] === null ? '' : String(limits['max-exercises-per-workout']),
    'max-custom-exercises':
      limits['max-custom-exercises'] === null ? '' : String(limits['max-custom-exercises']),
  };
}

/** Null when any field is not blank-or-a-non-negative-integer. */
function fromFields(fields: LimitFields): Limits | null {
  const limits = {} as Limits;
  for (const key of limitSchema.options) {
    const raw = fields[key].trim();
    if (raw === '') {
      limits[key] = null;
      continue;
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) return null;
    limits[key] = value;
  }
  return limits;
}

function FeatureCheckboxes({
  features,
  onChange,
  labelPrefix,
}: {
  features: Feature[];
  onChange: (features: Feature[]) => void;
  labelPrefix: string;
}) {
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
      {featureSchema.options.map((feature) => (
        <label key={feature}>
          <input
            type="checkbox"
            aria-label={`${labelPrefix} feature ${feature}`}
            checked={features.includes(feature)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...features, feature]
                  : features.filter((held) => held !== feature),
              )
            }
          />{' '}
          {feature}
        </label>
      ))}
    </div>
  );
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
          {key} (blank = unlimited)
          <input
            inputMode="numeric"
            aria-label={`${labelPrefix} limit ${key}`}
            value={fields[key]}
            placeholder="unlimited"
            onChange={(event) => onChange({ ...fields, [key]: event.target.value })}
            style={{ display: 'block', width: 140 }}
          />
        </label>
      ))}
    </div>
  );
}

function PlanRow({ plan, plans }: { plan: Plan; plans: PlansController }) {
  const [name, setName] = useState(plan.name);
  const [description, setDescription] = useState(plan.description ?? '');
  const [features, setFeatures] = useState<Feature[]>(plan.features);
  const [limitFields, setLimitFields] = useState<LimitFields>(toFields(plan.limits));
  const limits = fromFields(limitFields);
  const dirty =
    name !== plan.name ||
    (description.trim() === '' ? null : description.trim()) !== plan.description ||
    features.length !== plan.features.length ||
    features.some((feature) => !plan.features.includes(feature)) ||
    JSON.stringify(limits) !== JSON.stringify(plan.limits);

  return (
    <li style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: '#555' }}>
        {plan.slug}
        {plan.isDefault ? ' · default (guests get this plan)' : ''}
        {plan.isActive ? '' : ' · inactive'}
      </div>
      <label style={{ display: 'block' }}>
        Name
        <input
          maxLength={120}
          aria-label={`${plan.slug} name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <label style={{ display: 'block', marginTop: 4 }}>
        Description (optional)
        <input
          maxLength={500}
          aria-label={`${plan.slug} description`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <FeatureCheckboxes features={features} onChange={setFeatures} labelPrefix={plan.slug} />
      <LimitInputs fields={limitFields} onChange={setLimitFields} labelPrefix={plan.slug} />
      {limits === null ? (
        <p role="alert" style={{ color: '#b00020' }}>
          Limits must be whole numbers of 0 or more, or blank for unlimited.
        </p>
      ) : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={plans.busy || !dirty || name.trim() === '' || limits === null}
          onClick={() =>
            limits &&
            void plans.update(plan.id, {
              name: name.trim(),
              description: description.trim() === '' ? null : description.trim(),
              features,
              limits,
            })
          }
        >
          Save {plan.slug}
        </button>
        {!plan.isDefault && plan.isActive ? (
          <button
            type="button"
            disabled={plans.busy}
            onClick={() => void plans.update(plan.id, { isDefault: true })}
          >
            Make {plan.slug} the default
          </button>
        ) : null}
        {plan.isActive && !plan.isDefault ? (
          <button
            type="button"
            disabled={plans.busy}
            onClick={() => {
              // Destructive: confirm, and say what changes. Users on this plan
              // keep their data; entitlements resolve from the remaining plans.
              if (
                window.confirm(
                  `Deactivate "${plan.name}"? It stops being offered and its limits stop applying; user data is untouched. You can reactivate it here.`,
                )
              ) {
                void plans.remove(plan.id);
              }
            }}
          >
            Deactivate {plan.slug}
          </button>
        ) : null}
        {!plan.isActive ? (
          <button
            type="button"
            disabled={plans.busy}
            onClick={() => void plans.update(plan.id, { isActive: true })}
          >
            Reactivate {plan.slug}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * Plans/limits admin screen (#27): list, create, edit and deactivate plan
 * definitions. Enforcement gates on these features/limits, never on the
 * slug; a blank limit is unlimited. Exactly one active plan is the default,
 * which is what guests get — the server enforces that, this screen only
 * offers the moves that keep it true.
 */
export function PlansScreen({ api }: { api: PlansAdminApi }) {
  const plans = usePlans(api);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [features, setFeatures] = useState<Feature[]>([]);
  const [limitFields, setLimitFields] = useState<LimitFields>({
    'max-templates': '',
    'max-exercises-per-workout': '',
    'max-custom-exercises': '',
  });
  const limits = fromFields(limitFields);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!limits) return;
    await plans.create({
      slug: slug.trim(),
      name: name.trim(),
      description: null,
      isDefault: false,
      sortOrder: plans.plans.length,
      features,
      limits,
    });
    setSlug('');
    setName('');
    setFeatures([]);
  }

  return (
    <section>
      <h2>Plans and limits</h2>
      <p>
        {plans.plans.length} plans · config version {plans.version}. Saves bump the version;
        enforcement checks features and limits, never plan names. A blank limit is unlimited.
      </p>

      {plans.error ? (
        <p role="alert" style={{ color: '#b00020' }}>
          {plans.error}
        </p>
      ) : null}
      {plans.loading ? <p>Loading plans…</p> : null}
      {!plans.loading && plans.plans.length === 0 ? (
        <p>No plans yet. Add the first one below.</p>
      ) : null}

      <ul style={{ paddingLeft: 18 }}>
        {plans.plans.map((plan) => (
          <PlanRow key={plan.id} plan={plan} plans={plans} />
        ))}
      </ul>

      <form onSubmit={(event) => void onCreate(event)} style={{ marginTop: 24 }}>
        <h3>New plan</h3>
        <label style={{ display: 'block' }}>
          Slug (lowercase, hyphens; cannot be renamed later)
          <input
            required
            maxLength={64}
            aria-label="new plan slug"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="team"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <label style={{ display: 'block', marginTop: 8 }}>
          Name
          <input
            required
            maxLength={120}
            aria-label="new plan name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Team"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <FeatureCheckboxes features={features} onChange={setFeatures} labelPrefix="new plan" />
        <LimitInputs fields={limitFields} onChange={setLimitFields} labelPrefix="new plan" />
        <button
          type="submit"
          disabled={plans.busy || slug.trim() === '' || name.trim() === '' || limits === null}
          style={{ marginTop: 8 }}
        >
          {plans.busy ? 'Saving…' : 'Add plan'}
        </button>
      </form>
    </section>
  );
}
