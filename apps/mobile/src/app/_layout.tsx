import { colors } from '@doctorone/contracts';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Button, Emergency } from '../components/ui';
import { AppStateProvider, useApp } from '../lib/state';

function Shell() {
  const { t, switchLocale } = useApp();
  const router = useRouter();
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <Emergency t={t} />
      <View style={styles.nav}>
        <Button secondary label={t.navSearch} onPress={() => router.navigate('/')} />
        <Button secondary label={t.navHealth} onPress={() => router.navigate('/health')} />
        <Button secondary label={t.navAccount} onPress={() => router.navigate('/account')} />
        <Button secondary label={t.languageSwitch} onPress={switchLocale} />
      </View>
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaView>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <Shell />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 },
});
