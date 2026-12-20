import { View, type ViewProps } from 'react-native';

/**
 * Surface container: one radius, one border, one background (#250: class
 * layer). bg-card / rounded-lg / border-border read the roles global.css
 * declares; p-4 is spacing.lg (16) and gap-2 is spacing.sm (8), the values
 * the token style object carried. A caller `style` still wins over the
 * classes, as it won over the token object.
 */
export function Card({ className, ...rest }: ViewProps) {
  return (
    <View
      {...rest}
      className={`bg-card rounded-lg border border-border p-4 gap-2 ${className ?? ''}`}
    />
  );
}
