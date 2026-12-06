import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import DashboardScreen from '../screens/DashboardScreen';
import LibraryStack from './LibraryStack';
import AddSessionScreen from '../screens/AddSessionScreen';
import StatsScreen from '../screens/StatsScreen';
import SettingsStack from './SettingsStack';
import {
  DashboardIcon, LibraryIcon, AddIcon, StatsIcon, SettingsIcon,
} from '../components/icons/TabIcons';
import AppTabBar from './AppTabBar';
import { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

export default function TabNavigator() {
  const { t } = useTranslation('common');

  return (
    <Tab.Navigator
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={() => ({
          tabBarLabel: t('nav.dashboard'),
          tabBarIcon: ({ color, size }) => <DashboardIcon color={color} size={size} />,
        })}
      />
      <Tab.Screen
        name="Library"
        component={LibraryStack}
        options={() => ({
          tabBarLabel: t('nav.library'),
          tabBarIcon: ({ color, size }) => <LibraryIcon color={color} size={size} />,
        })}
      />
      <Tab.Screen
        name="AddSession"
        component={AddSessionScreen}
        options={() => ({
          tabBarLabel: t('nav.addSession'),
          tabBarIcon: ({ color, size }) => <AddIcon color={color} size={size} />,
        })}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={() => ({
          tabBarLabel: t('nav.stats'),
          tabBarIcon: ({ color, size }) => <StatsIcon color={color} size={size} />,
        })}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsStack}
        options={() => ({
          tabBarLabel: t('nav.settings'),
          tabBarIcon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
        })}
      />
    </Tab.Navigator>
  );
}
