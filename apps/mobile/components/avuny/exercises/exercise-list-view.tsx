import type { ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
// Themed Text, not react-native's: RN Text paints platform black in both
// schemes, which is invisible on the dark surface (gate: exercises ar
// (dark) spread 19.2 < 40 at 1a10b302, comment 7827228938).
import { PrimaryButton } from '../../ui/kit';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import { typeStyle } from '../../ui/type-scale';
import type { ExerciseListMode, LocalExercise } from '../../../src/features/exercises/types';
import {
  enumLabel,
  EQUIPMENT_OPTIONS,
  MUSCLE_OPTIONS,
  type Equipment,
  type Muscle,
} from '../../../src/features/exercises/lib/enums';

export interface ExerciseListCopy {
  title: string;
  searchPlaceholder: string;
  alphabetical: string;
  recent: string;
  allEquipment: string;
  allMuscles: string;
  loading: string;
  empty: string;
  custom: string;
  create: string;
  /** Catalogue labels for equipment/muscle/type enum values (#131). */
  enumLabels: Record<string, string>;
}

export interface ExerciseListViewProps {
  copy: ExerciseListCopy;
  exercises: readonly LocalExercise[];
  query: string;
  mode: ExerciseListMode;
  equipment: Equipment | null;
  muscle: Muscle | null;
  loading: boolean;
  error: string | null;
  onQueryChange: (query: string) => void;
  onModeChange: (mode: ExerciseListMode) => void;
  onEquipmentChange: (equipment: Equipment | null) => void;
  onMuscleChange: (muscle: Muscle | null) => void;
  onSelect: (exercise: LocalExercise) => void;
  onCreate: () => void;
}

/**
 * Pure list view (books web pattern): copy and data arrive as props,
 * selection leaves through a callback, routes decide navigation.
 * Reads nothing and fetches nothing; the container owns local data.
 */
export function ExerciseListView(props: ExerciseListViewProps) {
  const theme = useTheme();
  const { copy } = props;

  // Filter options are chips, never underlined text: the selected chip
  // takes the primary tint surface, the rest sit on the card surface.
  function chip(
    key: string,
    label: string,
    selected: boolean,
    onPress: () => void,
  ) {
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={{
          borderRadius: theme.radius.pill,
          borderWidth: theme.border.hairline,
          borderColor: selected
            ? theme.color.primaryBorder
            : theme.color.border,
          backgroundColor: selected
            ? theme.color.primaryTint
            : theme.color.card,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
        }}
      >
        <Text
          style={{
            ...typeStyle('chip'),
            color: selected
              ? theme.color.primaryTintForeground
              : theme.color.mutedForeground,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  const chipRow = {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  } as const;

  // A scrolling chip row, with a fade at its trailing edge (#229). The
  // content inset from #65 keeps the first and last chips clear, but
  // mid-scroll a chip still meets the viewport edge mid-word with
  // nothing saying the row continues; the fade is that signal, and
  // padding is not the lever for it. Stepped bands of the background
  // token at rising opacity — the idiom HeroBand uses — so no gradient
  // module enters the render path and no raw colour appears. Pinned by
  // the logical `end` and laid out as a row, so the opaque band sits on
  // the trailing edge in both directions: right in LTR, left in RTL.
  // pointerEvents="none": decorative only, chips under it stay tappable
  // and the row stays scrollable from the faded strip. The fade is
  // static — it does not track scroll position — so its width matches
  // the content inset (spacing.lg): at full scroll the last chip ends
  // exactly where the fade begins and stays fully legible, instead of
  // sitting half-faded under a wider fade.
  function scrollingChipRow(chips: ReactNode) {
    const fadeSteps = Array.from({ length: 8 }, (_, i) => (i + 1) / 8);
    return (
      <View style={{ marginHorizontal: -theme.spacing.lg }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // Bleed to the screen edge (the wrapper's negative margin),
          // then inset the content by the screen's own padding (#65):
          // without the content inset the last chip is cut mid-word by
          // the edge it scrolls under, and without the bleed the first
          // chip would sit double-indented against the title and search
          // field above it.
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.sm,
          }}
        >
          <View style={chipRow}>{chips}</View>
        </ScrollView>
        <View
          testID="chip-scroll-edge-fade"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            end: 0,
            top: 0,
            bottom: 0,
            width: theme.spacing.lg,
            flexDirection: 'row',
          }}
        >
          {fadeSteps.map((opacity) => (
            <View
              key={opacity}
              style={{
                flex: 1,
                backgroundColor: theme.color.background,
                opacity,
              }}
            />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        gap: theme.spacing.lg,
        padding: theme.spacing.lg,
      }}
    >
      <View style={{ gap: theme.spacing.md }}>
        <Text
          accessibilityRole="header"
          style={{ ...typeStyle('title'), color: theme.color.foreground }}
        >
          {copy.title}
        </Text>
        <PrimaryButton
          title={copy.create}
          onPress={props.onCreate}
          testID="exercises-create"
        />
      </View>
      <TextInput
        accessibilityLabel={copy.searchPlaceholder}
        autoCapitalize="none"
        onChangeText={props.onQueryChange}
        placeholder={copy.searchPlaceholder}
        placeholderTextColor={theme.color.subtleForeground}
        style={{
          height: 44,
          borderRadius: theme.radius.md,
          borderWidth: theme.border.hairline,
          borderColor: theme.color.inputBorder,
          backgroundColor: theme.color.card,
          color: theme.color.foreground,
          paddingHorizontal: theme.spacing.md,
          ...typeStyle('body'),
        }}
        value={props.query}
      />
      <View style={{ gap: theme.spacing.sm }}>
        <View style={chipRow}>
          {chip(
            'alphabetical',
            copy.alphabetical,
            props.mode === 'alphabetical',
            () => props.onModeChange('alphabetical'),
          )}
          {chip('recent', copy.recent, props.mode === 'recent', () =>
            props.onModeChange('recent'),
          )}
        </View>
        {scrollingChipRow(
          <>
            {chip(
              'all-equipment',
              copy.allEquipment,
              props.equipment === null,
              () => props.onEquipmentChange(null),
            )}
            {EQUIPMENT_OPTIONS.map((option) =>
              chip(
                option,
                copy.enumLabels[option] ?? enumLabel(option),
                props.equipment === option,
                () => props.onEquipmentChange(option),
              ),
            )}
          </>,
        )}
        {scrollingChipRow(
          <>
            {chip('all-muscles', copy.allMuscles, props.muscle === null, () =>
              props.onMuscleChange(null),
            )}
            {MUSCLE_OPTIONS.map((option) =>
              chip(
                option,
                copy.enumLabels[option] ?? enumLabel(option),
                props.muscle === option,
                () => props.onMuscleChange(option),
              ),
            )}
          </>,
        )}
      </View>
      {props.loading ? (
        <Text
          style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}
        >
          {copy.loading}
        </Text>
      ) : null}
      {props.error ? (
        <Text
          accessibilityRole="alert"
          style={{ ...typeStyle('body'), color: theme.color.destructive }}
        >
          {props.error}
        </Text>
      ) : null}
      {!props.loading && !props.error && props.exercises.length === 0 ? (
        <Text
          style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}
        >
          {copy.empty}
        </Text>
      ) : null}
      <FlatList
        contentContainerStyle={{ gap: theme.spacing.md }}
        // The search field sits above this list: tapping a row after typing a
        // query must select the row, not dismiss the keyboard (#268).
        keyboardShouldPersistTaps="handled"
        data={[...props.exercises]}
        keyExtractor={(exercise) => exercise.id}
        style={{ flex: 1 }}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onSelect(item)}
            style={{
              gap: theme.spacing.xs,
              padding: theme.spacing.lg,
              borderRadius: theme.radius.lg,
              borderWidth: theme.border.hairline,
              borderColor: theme.color.border,
              backgroundColor: theme.color.card,
            }}
          >
            <Text
              style={{
                ...typeStyle('rowTitle'),
                color: theme.color.cardForeground,
              }}
            >
              {item.name}
              {item.isCustom ? ` (${copy.custom})` : ''}
            </Text>
            <Text
              style={{
                ...typeStyle('meta'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.enumLabels[item.equipment] ?? enumLabel(item.equipment)} ·{' '}
              {copy.enumLabels[item.primaryMuscle] ??
                enumLabel(item.primaryMuscle)}{' '}
              ·{' '}
              {copy.enumLabels[item.exerciseType] ??
                enumLabel(item.exerciseType)}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}
