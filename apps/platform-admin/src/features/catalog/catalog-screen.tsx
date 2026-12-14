import { useState, type FormEvent } from 'react';
import {
  equipmentSchema,
  exerciseTypeSchema,
  muscleSchema,
  type CatalogExercise,
} from '@avuny/workout-contracts';
import type { CatalogAdminApi } from './api';
import { useCatalog, type CatalogController } from './use-catalog';

type Equipment = CatalogExercise['equipment'];
type Muscle = CatalogExercise['primaryMuscle'];
type ExerciseType = CatalogExercise['exerciseType'];

function ExerciseRow({ exercise, catalog }: { exercise: CatalogExercise; catalog: CatalogController }) {
  const [name, setName] = useState(exercise.name);
  const [equipment, setEquipment] = useState<Equipment>(exercise.equipment);
  const [primaryMuscle, setPrimaryMuscle] = useState<Muscle>(exercise.primaryMuscle);
  const [exerciseType, setExerciseType] = useState<ExerciseType>(exercise.exerciseType);
  const [assetUrl, setAssetUrl] = useState(exercise.assetUrl ?? '');
  const dirty =
    name !== exercise.name ||
    equipment !== exercise.equipment ||
    primaryMuscle !== exercise.primaryMuscle ||
    exerciseType !== exercise.exerciseType ||
    (assetUrl.trim() === '' ? null : assetUrl.trim()) !== exercise.assetUrl;

  return (
    <li style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12, color: '#555' }}>
        {exercise.name} · catalog v{exercise.catalogVersion}
        {exercise.secondaryMuscles.length > 0 ? ` · secondary: ${exercise.secondaryMuscles.join(', ')}` : ''}
      </div>
      <label style={{ display: 'block' }}>
        Name
        <input
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
        <label>
          Equipment
          <select value={equipment} onChange={(event) => setEquipment(event.target.value as Equipment)}>
            {equipmentSchema.options.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <label>
          Primary muscle
          <select value={primaryMuscle} onChange={(event) => setPrimaryMuscle(event.target.value as Muscle)}>
            {muscleSchema.options.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select value={exerciseType} onChange={(event) => setExerciseType(event.target.value as ExerciseType)}>
            {exerciseTypeSchema.options.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
      </div>
      <label style={{ display: 'block', marginTop: 4 }}>
        Image URL (optional)
        <input
          value={assetUrl}
          onChange={(event) => setAssetUrl(event.target.value)}
          placeholder="https://…"
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button
          type="button"
          disabled={catalog.busy || !dirty || name.trim() === ''}
          onClick={() =>
            void catalog.update(exercise.id, {
              name: name.trim(),
              equipment,
              primaryMuscle,
              exerciseType,
              assetUrl: assetUrl.trim() === '' ? null : assetUrl.trim(),
            })
          }
        >
          Save
        </button>
        <button
          type="button"
          disabled={catalog.busy}
          onClick={() => {
            // Destructive: confirm, and say what phones will see. Custom
            // exercises are never touched by catalog deletes (server enforces).
            if (window.confirm(`Delete "${exercise.name}" from the catalog? Phones remove it on the next delta; custom exercises are untouched.`)) {
              void catalog.remove(exercise.id);
            }
          }}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

/**
 * Exercise catalog admin screen (Slice 3, #11): list, create, edit and delete
 * catalog rows. Every save bumps the catalog version and reaches phones as a
 * delta; it never overwrites a user's custom exercises.
 */
export function CatalogScreen({ api }: { api: CatalogAdminApi }) {
  const catalog = useCatalog(api);
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState<Equipment>('none');
  const [primaryMuscle, setPrimaryMuscle] = useState<Muscle>('full-body');
  const [exerciseType, setExerciseType] = useState<ExerciseType>('bodyweight-reps');
  const [assetUrl, setAssetUrl] = useState('');

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    await catalog.create({
      name: name.trim(),
      equipment,
      primaryMuscle,
      secondaryMuscles: [],
      exerciseType,
      assetUrl: assetUrl.trim() === '' ? null : assetUrl.trim(),
    });
    setName('');
    setAssetUrl('');
  }

  return (
    <section>
      <h2>Exercise catalog</h2>
      <p>
        {catalog.exercises.length} catalog exercises · catalog version {catalog.version}. Saves bump
        the version and reach phones as a delta on next sync; custom exercises are never overwritten.
      </p>

      {catalog.error ? (
        <p role="alert" style={{ color: '#b00020' }}>
          {catalog.error}
        </p>
      ) : null}
      {catalog.loading ? <p>Loading catalog…</p> : null}
      {!catalog.loading && catalog.exercises.length === 0 ? <p>No catalog exercises yet. Add the first one below.</p> : null}

      <ul style={{ paddingLeft: 18 }}>
        {catalog.exercises.map((exercise) => (
          <ExerciseRow key={exercise.id} exercise={exercise} catalog={catalog} />
        ))}
      </ul>

      <form onSubmit={(event) => void onCreate(event)} style={{ marginTop: 24 }}>
        <h3>New exercise</h3>
        <label style={{ display: 'block' }}>
          Name
          <input
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Barbell Bench Press"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <label>
            Equipment
            <select value={equipment} onChange={(event) => setEquipment(event.target.value as Equipment)}>
              {equipmentSchema.options.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label>
            Primary muscle
            <select value={primaryMuscle} onChange={(event) => setPrimaryMuscle(event.target.value as Muscle)}>
              {muscleSchema.options.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select value={exerciseType} onChange={(event) => setExerciseType(event.target.value as ExerciseType)}>
              {exerciseTypeSchema.options.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
        <label style={{ display: 'block', marginTop: 8 }}>
          Image URL (optional)
          <input
            value={assetUrl}
            onChange={(event) => setAssetUrl(event.target.value)}
            placeholder="https://…"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <button type="submit" disabled={catalog.busy || name.trim() === ''} style={{ marginTop: 8 }}>
          {catalog.busy ? 'Saving…' : 'Add exercise'}
        </button>
      </form>
    </section>
  );
}
