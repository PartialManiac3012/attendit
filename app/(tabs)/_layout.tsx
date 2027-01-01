import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Slot, Tabs, usePathname, useRouter } from 'expo-router';
import {
  BarChart3,
  Calculator,
  CalendarDays,
  FolderCheck,
  LayoutDashboard,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
} from 'lucide-react-native';

import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

const NAV_ITEMS = [
  { name: 'index', href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { name: 'schedule', href: '/schedule', label: 'Schedule', icon: CalendarDays },
  { name: 'analytics', href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { name: 'simulator', href: '/simulator', label: 'Simulator', icon: Calculator },
  { name: 'records', href: '/records', label: 'Records', icon: FolderCheck },
] as const;

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const { colors, themeMode, updateThemePreference, state, supabaseReady } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const toggleTheme = () => {
    updateThemePreference(themeMode === 'dark' ? 'light' : 'dark');
  };

  if (isWide) {
    return (
      <View style={[styles.desktopRoot, { backgroundColor: colors.bg }]}>
        <View
          style={[
            styles.sidebar,
            { backgroundColor: colors.surface, borderRightColor: colors.border },
          ]}
        >
          <View style={styles.brandRow}>
            <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
              <ShieldCheck size={18} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.brandName, { color: colors.text }]}>AttendIt</Text>
              <Text style={[styles.brandSub, { color: colors.textMuted }]}>
                Student-Owned Ledger
              </Text>
            </View>
          </View>

          <View style={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/' || pathname === '/index'
                  : pathname.startsWith(item.href);
              return (
                <Pressable
                  key={item.name}
                  onPress={() => router.push(item.href as never)}
                  style={[
                    styles.navItem,
                    active
                      ? { backgroundColor: colors.primarySoft }
                      : { backgroundColor: 'transparent' },
                  ]}
                >
                  <Icon size={18} color={active ? colors.primary : colors.textMuted} />
                  <Text
                    style={[
                      styles.navLabel,
                      {
                        color: active ? colors.primary : colors.textSecondary,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.sidebarFooter, { borderTopColor: colors.border }]}>
            <Pressable
              onPress={() => router.push('/onboarding' as never)}
              style={styles.footerBtn}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                Setup / Onboarding
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings' as never)}
              style={styles.footerBtn}
            >
              <Settings size={16} color={colors.textSecondary} />
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, flex: 1 }}>
                Settings & Exports
              </Text>
            </Pressable>

            <View style={styles.footerMetaRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                  {state.profile?.fullName || 'Student'}
                </Text>
                <Text style={{ fontSize: 10.5, color: colors.textMuted }} numberOfLines={1}>
                  {supabaseReady ? 'Supabase Connected' : 'Local-First Private'}
                </Text>
              </View>
              <Pressable
                onPress={toggleTheme}
                accessibilityLabel="Toggle theme"
                style={[styles.themeBtn, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                {themeMode === 'dark' ? (
                  <Sun size={15} color={colors.text} />
                ) : (
                  <Moon size={15} color={colors.text} />
                )}
              </Pressable>
            </View>
          </View>
        </View>

        <View style={{ flex: 1 }}>
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: 'Schedule',
          tabBarIcon: ({ color, size }) => <CalendarDays size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ color, size }) => <BarChart3 size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="simulator"
        options={{
          title: 'Simulator',
          tabBarIcon: ({ color, size }) => <Calculator size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: 'Records',
          tabBarIcon: ({ color, size }) => <FolderCheck size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 244,
    borderRightWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 6,
    marginBottom: 22,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 11,
  },
  navList: {
    gap: 4,
    flex: 1,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  navLabel: {
    fontSize: 13.5,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  footerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
    marginTop: 4,
  },
  themeBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
