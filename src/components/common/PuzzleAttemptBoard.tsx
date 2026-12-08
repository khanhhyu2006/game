import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import type { FolkPuzzle, PuzzleStep } from '../../types/puzzle';

export type PuzzleAttempt = Omit<PuzzleStep, 'description'>;

export function PuzzleAttemptBoard({ puzzle, disabled, onAttempt }: {
  puzzle: FolkPuzzle;
  disabled?: boolean;
  onAttempt: (attempt: PuzzleAttempt) => boolean;
}) {
  const { theme: { colors } } = useTheme();
  const [selected, setSelected] = useState<{ row: number; col: number }>();
  const [pit, setPit] = useState<number>();
  const [feedback, setFeedback] = useState('');
  const [played, setPlayed] = useState<PuzzleAttempt>();

  const attempt = (move: PuzzleAttempt) => {
    if (disabled || played) return;
    if (onAttempt(move)) {
      setPlayed(move);
      setFeedback('');
    } else {
      setFeedback('Nước này chưa đạt mục tiêu. Thử lại nhé.');
    }
  };

  function cell(label: string, text: string, onPress: () => void, locked = false, active = false) {
    return (
      <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
        disabled={locked || disabled || !!played} onPress={onPress}
        style={[styles.cell, { borderColor: active ? colors.primary : colors.border,
          backgroundColor: active ? colors.cellActive : colors.surfaceAlt }]}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{text}</Text>
      </Pressable>
    );
  }

  let board;
  if (puzzle.gameType === 'caro') {
    const grid = puzzle.initialState.board as (string | null)[][];
    const pieces = grid.flatMap((row, r) => row.flatMap((value, c) => value ? [{ r, c }] : []));
    const rows = pieces.map(({ r }) => r);
    const cols = pieces.map(({ c }) => c);
    const originRow = Math.max(0, Math.min(...rows) - 1);
    const originCol = Math.max(0, Math.min(...cols) - 1);
    const finalRow = Math.min(grid.length, Math.max(...rows) + 2);
    const finalCol = Math.min(grid[0].length, Math.max(...cols) + 2);
    board = grid.slice(originRow, finalRow).map((row, i) => (
      <View style={styles.row} key={i}>
        {row.slice(originCol, finalCol).map((value, j) => {
          const r = originRow + i;
          const c = originCol + j;
          const placed = played?.row === r && played.col === c;
          return cell(`Ô Caro ${r}, ${c}`, value || (placed ? 'X' : '·'), () => attempt({ row: r, col: c }), !!value, placed);
        })}
      </View>
    ));
  } else if (puzzle.gameType === 'coganh') {
    const pieces = puzzle.initialState.pieces as { row: number; col: number; side: 'blue' | 'red' }[];
    board = Array.from({ length: 5 }, (_, row) => (
      <View style={styles.row} key={row}>
        {Array.from({ length: 5 }, (_, col) => {
          const piece = pieces.find((item) => item.row === row && item.col === col);
          const isSelected = selected?.row === row && selected.col === col;
          return cell(`Ô Cờ Gánh ${row}, ${col}`, piece ? (piece.side === 'blue' ? '🔵' : '🔴') : '·', () => {
            if (piece?.side === 'blue') setSelected({ row, col });
            else if (selected) {
              attempt({ fromRow: selected.row, fromCol: selected.col, toRow: row, toCol: col });
              setSelected(undefined);
            }
          }, piece?.side === 'red' || (!piece && !selected), isSelected);
        })}
      </View>
    ));
  } else {
    const pits = puzzle.initialState.pits as number[];
    board = (
      <>
        {[[11, 10, 9, 8, 7, 6], [0, 1, 2, 3, 4, 5]].map((row) => (
          <View style={styles.row} key={row[0]}>
            {row.map((index) => cell(`Ô sỏi ${index}`, String(pits[index]), () => setPit(index),
              index > 4 || pits[index] === 0, pit === index))}
          </View>
        ))}
        {pit !== undefined && !played && (
          <View style={styles.row}>
            {(['clockwise', 'counter_clockwise'] as const).map((direction) => (
              <Pressable key={direction} accessibilityRole="button" disabled={disabled}
                onPress={() => attempt({ pitIndex: pit, direction })}
                style={[styles.direction, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  {direction === 'clockwise' ? 'Thuận chiều' : 'Ngược chiều'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </>
    );
  }

  return (
    <View style={styles.container}>
      {board}
      {!!feedback && <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{feedback}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 4, paddingVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 3 },
  cell: { width: 31, height: 33, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  direction: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 8 },
});
