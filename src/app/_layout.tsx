import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { COLORS, FILLS } from '@/constants/theme';

export default function Layout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <NativeTabs backgroundColor={COLORS.background} indicatorColor={FILLS.cyanIndicator}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon src={require('../../assets/icons/tab_home.png')} />
          <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="tests">
          <NativeTabs.Trigger.Icon src={require('../../assets/icons/tab_tests.png')} />
          <NativeTabs.Trigger.Label>Lab tests</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="stats">
          <NativeTabs.Trigger.Icon src={require('../../assets/icons/tab_stats.png')} />
          <NativeTabs.Trigger.Label>Session stats</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
