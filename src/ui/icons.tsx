import Svg, { Circle, Path } from 'react-native-svg';

export type IconName = 'today' | 'journal' | 'health' | 'food' | 'guide' | 'family';

// Simple 24x24 line icons, drawn with the colour given by the caller.
const SHAPES: Record<IconName, string[]> = {
  today: ['M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4'],
  journal: ['M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'],
  health: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
  food: ['M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2 1-3 4-3 8h3'],
  guide: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM8 7h7M8 11h7'],
  family: ['M3 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5M14.5 15.3c.8-.3 1.5-.3 2-.3 2.2 0 4 1.6 4 4.5'],
};

export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {SHAPES[name].map((d) => (
        <Path key={d} d={d} />
      ))}
      {name === 'today' && <Circle cx={12} cy={12} r={3.5} />}
      {name === 'family' && <Circle cx={8.5} cy={8} r={3.2} />}
      {name === 'family' && <Circle cx={16.5} cy={9.5} r={2.4} />}
    </Svg>
  );
}
