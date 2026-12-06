import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../../constants/Fonts';

export interface RecordSearchResultItemProps {
  recordId: string;
  title: string;
  text: string;
  keyword: string;
  showTitle: boolean;
  onPress: (recordId: string, keyword: string) => void;
}

function HighlightedText({ text, keyword }: { text: string; keyword: string }) {
  const parts = text.split(new RegExp(`(${keyword})`, 'gi'));

  return (
    <Text style={styles.searchResultText}>
      {parts.map((part, index) =>
        part.toLowerCase() === keyword.toLowerCase() ? (
          <Text key={index} style={styles.highlightedKeyword}>
            {part}
          </Text>
        ) : (
          <Text key={index}>{part}</Text>
        )
      )}
    </Text>
  );
}

/** Memoised row for the doctor record-search modal. */
function RecordSearchResultItemBase({
  recordId,
  title,
  text,
  keyword,
  showTitle,
  onPress,
}: RecordSearchResultItemProps) {
  return (
    <View style={styles.searchResultGroup}>
      {showTitle ? <Text style={styles.searchResultTitle}>{title}</Text> : null}
      <TouchableOpacity
        style={styles.searchResultItem}
        onPress={() => onPress(recordId, keyword)}
      >
        <HighlightedText text={text} keyword={keyword} />
        <Text style={styles.searchResultArrow}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

export const RecordSearchResultItem = React.memo(RecordSearchResultItemBase);

const styles = StyleSheet.create({
  searchResultGroup: {
    marginBottom: 20,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0F8B8D',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  searchResultItem: {
    backgroundColor: '#F3F9F9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchResultText: {
    fontSize: 14,
    color: '#12343B',
    fontFamily: Fonts.system,
    lineHeight: 20,
    flex: 1,
    marginRight: 8,
  },
  searchResultArrow: {
    fontSize: 18,
    color: '#D6E6E8',
    fontWeight: 'bold',
  },
  highlightedKeyword: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    fontWeight: 'bold',
    paddingHorizontal: 2,
  },
});
