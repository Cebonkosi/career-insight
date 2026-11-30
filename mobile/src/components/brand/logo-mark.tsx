import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useColorScheme } from '@/hooks/use-color-scheme';

/** Navy on light backgrounds; lightened in dark mode so it stays legible. */
export const LogoColors = { light: '#1B2B5E', dark: '#E8ECF7' } as const;

/** The "Ci" mark that sits beside "Career Insight". */
export function LogoMark({ size = 32, color }: { size?: number; color?: string }) {
  const scheme = useColorScheme();
  const fill = color ?? (scheme === 'dark' ? LogoColors.dark : LogoColors.light);

  return (
    <Svg width={size} height={size} viewBox="16 16 68 68" accessibilityLabel="Career Insight">
      <Path fill={fill} d="M74.02 27.92A33 33 0 1 0 74.02 72.08L61.39 60.71A16 16 0 1 1 61.39 39.29Z" />
      <Rect fill={fill} x={77.5} y={42} width={6} height={34} rx={1.2} />
      <Circle fill={fill} cx={80.5} cy={32} r={3.8} />
    </Svg>
  );
}
