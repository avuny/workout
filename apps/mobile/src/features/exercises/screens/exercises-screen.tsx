import { useEffect, useState } from 'react';
import { Button, FlatList, Text, TextInput, View } from 'react-native';
import { getLocalDb } from '../../../db/client';
import { localExercises } from '../../../db/schema';
import { createCustomExercise, searchExercises, validateCustomExercise } from '../lib/custom-exercise';

type ExerciseRow = typeof localExercises.$inferSelect;

export default function ExercisesScreen() {
  const [items, setItems] = useState<ExerciseRow[]>([]); const [query, setQuery] = useState('');
  const [name, setName] = useState(''); const [equipment, setEquipment] = useState(''); const [primaryMuscle, setPrimaryMuscle] = useState('');
  const valid = validateCustomExercise({ name, equipment, primaryMuscle }).length === 0;
  async function load() { const db = await getLocalDb(); setItems(await db.select().from(localExercises)); }
  useEffect(() => { void load(); }, []);
  async function save() {
    const e = createCustomExercise({ name, equipment, primaryMuscle }, globalThis.crypto.randomUUID(), new Date().toISOString());
    const db = await getLocalDb();
    await db.insert(localExercises).values({ ...e, secondaryMuscles: JSON.stringify(e.secondaryMuscles), isCustom: true });
    setName(''); setEquipment(''); setPrimaryMuscle(''); await load();
  }
  return (<View style={{ padding: 16, gap: 12 }}>
    <Text>Exercises</Text>
    <TextInput placeholder="Search" value={query} onChangeText={setQuery} />
    <FlatList data={searchExercises(items, query)} keyExtractor={(i) => i.id} renderItem={({ item }) => <Text>{item.name}{item.isCustom ? ' (custom)' : ''} · {item.primaryMuscle} · {item.equipment}</Text>} />
    <Text>New custom exercise</Text>
    <TextInput placeholder="Name" value={name} onChangeText={setName} />
    <TextInput placeholder="Equipment" value={equipment} onChangeText={setEquipment} />
    <TextInput placeholder="Primary muscle" value={primaryMuscle} onChangeText={setPrimaryMuscle} />
    <Button title="Save" disabled={!valid} onPress={() => void save()} />
  </View>);
}
