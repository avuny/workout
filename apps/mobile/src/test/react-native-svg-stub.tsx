/**
 * Vitest stand-in for `react-native-svg` (issue 150 stage 2). The real package
 * ships sources vitest cannot parse, and jsdom has no native drawing layer, so
 * the primitives render as host elements carrying their props. That is enough
 * to prove a gradient is a radial gradient with the token's stops rather than a
 * stack of bands, which is the thing the spec actually asks for; the pixels are
 * capture evidence at the exact head.
 */
import type { ReactNode } from 'react';

type Props = Record<string, unknown> & { children?: ReactNode };

const host =
  (tag: string) =>
  ({ children, ...rest }: Props) => {
    const Tag = tag as unknown as 'div';
    const { testID, ...props } = rest as Record<string, unknown>;
    return (
      <Tag {...(props as object)} data-testid={testID as string} data-svg={tag}>
        {children}
      </Tag>
    );
  };

export default host('svg');
export const Defs = host('defs');
export const RadialGradient = host('radialgradient');
export const LinearGradient = host('lineargradient');
export const Stop = host('stop');
export const Rect = host('rect');
export const Path = host('path');
export const Circle = host('circle');
export const G = host('g');
