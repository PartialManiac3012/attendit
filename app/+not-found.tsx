import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';

import { useApp } from '../src/store/AppContext';

export default function NotFoundScreen() {
  const { colors } = useApp();
  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Text style={[styles.title, { color: colors.text }]}>This page doesn't exist.</Text>
      <Link href="/" style={[styles.link, { color: colors.primary }]}>
        Return to Dashboard
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  link: {
    fontSize: 14,
    fontWeight: '600',
  },
});
