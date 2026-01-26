import { Tabs } from 'expo-router';
import { AnimatedTabBar } from '@/components/navigation/AnimatedTabBar';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => <AnimatedTabBar {...props} />}
    >
      <Tabs.Screen
        name="today"
        options={{
          title: 'Today',
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          title: 'Coach',
        }}
      />
      <Tabs.Screen
        name="pairing"
        options={{
          title: 'Duel',
        }}
      />
      <Tabs.Screen
        name="compare"
        options={{
          title: 'Compare',
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'Tickets',
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
        }}
      />
    </Tabs>
  );
}
