import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import DatePickerModal from '../../components/DatePickerModal';
import { formatDate } from '../../src/utils/dates';

describe('DatePickerModal', () => {
  it('returns the exact day tapped in the local calendar', () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    const now = new Date();
    const day = 10;
    const cells = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const targetDay = Math.min(day, cells, now.getDate());
    const expected = formatDate(new Date(now.getFullYear(), now.getMonth(), targetDay));

    render(
      <DatePickerModal
        visible
        title="Date of Birth"
        onClose={onClose}
        onSelect={onSelect}
      />
    );

    fireEvent.press(screen.getByLabelText(expected));
    expect(onSelect).toHaveBeenCalledWith(expected);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
