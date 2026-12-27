import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { CURVES, valueAt, type Lms } from '../domain/growth';
import { colors } from './kit';

const WIDTH = 320;
const HEIGHT = 220;
const PAD = 28;

/** WHO percentile curves from 0 to 24 months, with the child's measurements on top. */
export function GrowthChart({ table, points }: { table: number[][]; points: { months: number; value: number }[] }) {
  const curves = CURVES.map((z) => table.map((lms) => valueAt(lms as Lms, z)));
  const values = [...curves[0]!, ...curves[CURVES.length - 1]!, ...points.map((p) => p.value)];
  const min = Math.floor(Math.min(...values));
  const max = Math.ceil(Math.max(...values));
  const x = (months: number) => PAD + (months / 24) * (WIDTH - PAD - 6);
  const y = (value: number) => HEIGHT - PAD - ((value - min) / (max - min)) * (HEIGHT - PAD - 8);

  return (
    <View>
      <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {[0, 6, 12, 18, 24].map((month) => (
          <SvgText key={month} x={x(month)} y={HEIGHT - 8} fontSize="10" fill={colors.soft} textAnchor="middle">
            {month}
          </SvgText>
        ))}
        {[min, Math.round((min + max) / 2), max].map((value) => (
          <SvgText key={value} x={PAD - 4} y={y(value) + 3} fontSize="10" fill={colors.soft} textAnchor="end">
            {value}
          </SvgText>
        ))}
        <Line x1={PAD} y1={HEIGHT - PAD} x2={WIDTH - 6} y2={HEIGHT - PAD} stroke={colors.line} />
        {curves.map((curve, i) => (
          <Polyline
            key={CURVES[i]}
            points={curve.map((value, month) => `${x(month)},${y(value)}`).join(' ')}
            fill="none"
            stroke={i === 2 ? colors.main : colors.line}
            strokeWidth={i === 2 ? 1.5 : 1}
          />
        ))}
        {points.map((point) => (
          <Circle key={`${point.months}-${point.value}`} cx={x(point.months)} cy={y(point.value)} r={4} fill={colors.alert} />
        ))}
      </Svg>
    </View>
  );
}
