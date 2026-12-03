import { Fonts } from '../constants/Fonts';
import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { parseDateInput } from '../src/utils/validation';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type GridMode = 'days' | 'months' | 'years';

interface DatePickerModalProps {
  visible: boolean;
  /** Currently selected date in DD/MM/YYYY (or any format parseDateInput accepts). */
  value?: string;
  title?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  onClose: () => void;
  onSelect: (formattedDate: string) => void;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDate(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}/${date.getFullYear()}`;
}

function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/**
 * A compact calendar shown in a modal.
 *
 * Tapping the month or year in the header switches to a month/year grid, so
 * selecting a birth date decades in the past takes only a couple of taps.
 * Dates outside `minimumDate`/`maximumDate` are shown but cannot be selected.
 */
export default function DatePickerModal({
  visible,
  value,
  title = 'Select Date',
  minimumDate,
  maximumDate,
  onClose,
  onSelect,
}: DatePickerModalProps) {
  const initialDate = useMemo(() => parseDateInput(value ?? '') ?? new Date(), [value]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [mode, setMode] = useState<GridMode>('days');

  // Re-centre the calendar on the current value each time it opens.
  useEffect(() => {
    if (!visible) return;
    const next = parseDateInput(value ?? '') ?? new Date();
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setMode('days');
    Keyboard.dismiss();
  }, [visible, value]);

  const min = startOfDay(minimumDate ?? new Date(1900, 0, 1)).getTime();
  const max = startOfDay(maximumDate ?? new Date()).getTime();
  const selected = parseDateInput(value ?? '');
  const today = startOfDay(new Date());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const dayCells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i += 1) dayCells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) dayCells.push(day);
  while (dayCells.length % 7 !== 0) dayCells.push(null);

  const yearPageStart = Math.floor(viewYear / 12) * 12;

  const goBack = () => {
    if (mode === 'days') {
      if (viewMonth === 0) {
        setViewMonth(11);
        setViewYear((year) => year - 1);
      } else {
        setViewMonth((month) => month - 1);
      }
    } else if (mode === 'months') {
      setViewYear((year) => year - 1);
    } else {
      setViewYear((year) => year - 12);
    }
  };

  const goForward = () => {
    if (mode === 'days') {
      if (viewMonth === 11) {
        setViewMonth(0);
        setViewYear((year) => year + 1);
      } else {
        setViewMonth((month) => month + 1);
      }
    } else if (mode === 'months') {
      setViewYear((year) => year + 1);
    } else {
      setViewYear((year) => year + 12);
    }
  };

  const selectDay = (day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    const time = date.getTime();
    if (time < min || time > max) return;
    onSelect(formatDate(date));
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.header}>
            <TouchableOpacity
              style={styles.navButton}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel={mode === 'days' ? 'Previous month' : 'Previous'}
            >
              <Text style={styles.navText}>‹</Text>
            </TouchableOpacity>

            {mode === 'days' ? (
              <View style={styles.headerCenter}>
                <TouchableOpacity
                  style={styles.headerLabelButton}
                  onPress={() => setMode('months')}
                  accessibilityRole="button"
                  accessibilityLabel="Choose month"
                >
                  <Text style={styles.headerLabel}>{MONTH_NAMES[viewMonth]}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.headerLabelButton}
                  onPress={() => setMode('years')}
                  accessibilityRole="button"
                  accessibilityLabel="Choose year"
                >
                  <Text style={styles.headerLabel}>{viewYear}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.headerLabel}>
                {mode === 'months' ? viewYear : `${yearPageStart} – ${yearPageStart + 11}`}
              </Text>
            )}

            <TouchableOpacity
              style={styles.navButton}
              onPress={goForward}
              accessibilityRole="button"
              accessibilityLabel={mode === 'days' ? 'Next month' : 'Next'}
            >
              <Text style={styles.navText}>›</Text>
            </TouchableOpacity>
          </View>

          {mode === 'days' && (
            <>
              <View style={styles.weekdayRow}>
                {WEEKDAY_LABELS.map((label) => (
                  <Text key={label} style={styles.weekdayLabel}>
                    {label}
                  </Text>
                ))}
              </View>

              {chunk(dayCells, 7).map((row, rowIndex) => (
                <View key={`week-${rowIndex}`} style={styles.dayRow}>
                  {row.map((day, columnIndex) => {
                    if (day === null) {
                      return <View key={`empty-${rowIndex}-${columnIndex}`} style={styles.dayCell} />;
                    }

                    const date = new Date(viewYear, viewMonth, day);
                    const time = date.getTime();
                    const disabled = time < min || time > max;
                    const isSelected = sameDay(date, selected);
                    const isToday = sameDay(date, today);

                    return (
                      <TouchableOpacity
                        key={`day-${day}`}
                        style={[
                          styles.dayCell,
                          isToday && !isSelected ? styles.dayCellToday : null,
                          isSelected ? styles.dayCellSelected : null,
                        ]}
                        onPress={() => selectDay(day)}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityState={{ disabled, selected: isSelected }}
                        accessibilityLabel={formatDate(date)}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            disabled ? styles.dayTextMuted : null,
                            isSelected ? styles.dayTextSelected : null,
                          ]}
                        >
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </>
          )}

          {mode === 'months' && (
            <View style={styles.grid}>
              {MONTH_NAMES.map((month, index) => (
                <TouchableOpacity
                  key={month}
                  style={styles.gridCell}
                  onPress={() => {
                    setViewMonth(index);
                    setMode('days');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={month}
                >
                  <Text style={styles.gridCellText}>{month.slice(0, 3)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {mode === 'years' && (
            <View style={styles.grid}>
              {Array.from({ length: 12 }, (_, index) => yearPageStart + index).map((year) => (
                <TouchableOpacity
                  key={year}
                  style={styles.gridCell}
                  onPress={() => {
                    setViewYear(year);
                    setMode('days');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={String(year)}
                >
                  <Text style={styles.gridCellText}>{year}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <TouchableOpacity style={styles.cancelButton} onPress={onClose} accessibilityRole="button">
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#12343B',
    textAlign: 'center',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  navButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  navText: {
    fontSize: 26,
    color: '#0F8B8D',
    fontWeight: '700',
    lineHeight: 30,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  headerLabelButton: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  headerLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F8B8D',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  dayRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    height: 40,
    margin: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: '#0F8B8D',
  },
  dayCellSelected: {
    backgroundColor: '#0F8B8D',
  },
  dayText: {
    fontSize: 15,
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  dayTextMuted: {
    color: '#B8C7C9',
  },
  dayTextSelected: {
    color: '#ffffff',
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  gridCell: {
    width: '33.33%',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  gridCellText: {
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
    fontWeight: '600',
  },
  cancelButton: {
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#5A7378',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts.system,
  },
});
