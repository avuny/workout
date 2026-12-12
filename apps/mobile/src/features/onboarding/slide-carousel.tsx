import { useEffect, useState } from 'react';
import { FlatList, Image, Text, View, useWindowDimensions } from 'react-native';
import type { PublicSlide } from '@avuny/workout-contracts';
import { loadCarousel, type CarouselStorage } from './carousel';
import { expoCarouselStorage } from './expo-cache-db';

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

/**
 * Onboarding carousel (Slice 2, #10). One slide per page, swipe to move, dots
 * under it. The data comes from `loadCarousel`, so the first paint uses the last
 * cached payload (or the bundled set) and the network refreshes it.
 */
export function SlideCarousel({ slides }: { slides: PublicSlide[] }): React.JSX.Element | null {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  if (slides.length === 0) return null;
  return (
    <View>
      <FlatList
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(slide) => slide.id}
        onMomentumScrollEnd={(event) => {
          setIndex(Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)));
        }}
        renderItem={({ item }) => (
          <View style={{ width, alignItems: 'center', padding: 16 }}>
            <Image
              accessibilityIgnoresInvertColors
              accessibilityLabel={item.title}
              source={{ uri: item.imageUrl }}
              style={{ width: width - 64, height: 180, resizeMode: 'contain' }}
            />
            <Text style={{ fontSize: 20, marginTop: 12, textAlign: 'center' }}>{item.title}</Text>
            {item.subtitle ? (
              <Text style={{ marginTop: 6, textAlign: 'center' }}>{item.subtitle}</Text>
            ) : null}
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 }}>
        {slides.map((slide, dot) => (
          <View
            key={slide.id}
            accessibilityRole="image"
            accessibilityLabel={
              dot === index
                ? `Slide ${dot + 1} of ${slides.length}, current`
                : `Slide ${dot + 1} of ${slides.length}`
            }
            style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot === index ? '#111' : '#bbb' }}
          />
        ))}
      </View>
    </View>
  );
}

export interface OnboardingCarouselProps {
  /** Injected in tests; defaults to the local SQLite cache. */
  storage?: () => Promise<CarouselStorage>;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  bundled?: PublicSlide[];
}

/**
 * Loads the carousel for the launch path. Never blocks or breaks the screen
 * behind it: a failure leaves the slides empty and the form usable.
 */
export function OnboardingCarousel({
  storage = expoCarouselStorage,
  fetchFn = fetch,
  baseUrl = API_BASE_URL,
  // No bundled set ships in this slice (a content decision, spec section 12),
  // so a cold first launch with no network renders no carousel rather than
  // inventing slide copy. Pass `bundled` here once the set exists.
  bundled = [],
}: OnboardingCarouselProps): React.JSX.Element | null {
  const [slides, setSlides] = useState<PublicSlide[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await loadCarousel({ fetchFn, baseUrl, storage: await storage(), bundled });
        if (!cancelled) setSlides(result.slides);
      } catch {
        // The carousel is decoration: a failure must not surface as an error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchFn, baseUrl, storage, bundled]);

  return <SlideCarousel slides={slides} />;
}
