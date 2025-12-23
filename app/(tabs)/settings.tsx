import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '../../src/context/ThemeContext';
import { useDocumentStore } from '../../src/context/store';
import { EnhancementMode, ExportFormat, ExportQuality } from '../../src/types';

type IconName = keyof typeof Ionicons.glyphMap;

interface SettingItemProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  showChevron?: boolean;
}

export default function SettingsScreen() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { settings, updateSettings, updateScanSettings, documents } = useDocumentStore();

  const [biometricAvailable, setBiometricAvailable] = useState(false);

  React.useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    setBiometricAvailable(compatible && enrolled);
  };

  const handleToggleBiometric = async () => {
    if (!biometricAvailable) {
      Alert.alert(
        'Biometric Not Available',
        'Your device does not support biometric authentication or it is not set up.'
      );
      return;
    }

    if (!settings.biometricEnabled) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to enable biometric lock',
      });

      if (result.success) {
        updateSettings({ biometricEnabled: true, appLockEnabled: true });
      }
    } else {
      updateSettings({ biometricEnabled: false });
    }
  };

  const handleToggleAppLock = () => {
    if (!settings.appLockEnabled) {
      // Note: Alert.prompt is iOS-only. For cross-platform, use a custom modal.
      Alert.alert(
        'Enable App Lock',
        'App lock will require authentication to open the app.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Enable',
            onPress: () => {
              updateSettings({ appLockEnabled: true });
            },
          },
        ]
      );
    } else {
      updateSettings({ appLockEnabled: false, biometricEnabled: false });
    }
  };

  const SettingItem: React.FC<SettingItemProps> = ({
    icon,
    title,
    subtitle,
    onPress,
    rightElement,
    showChevron = true,
  }) => (
    <TouchableOpacity
      style={[styles.settingItem, { borderBottomColor: theme.colors.borderLight }]}
      onPress={onPress}
      disabled={!onPress && !rightElement}
    >
      <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryLight }]}>
        <Ionicons name={icon} size={20} color={theme.colors.primary} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingTitle, { color: theme.colors.text }]}>{title}</Text>
        {subtitle && (
          <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {rightElement || (
        showChevron && onPress && (
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textTertiary} />
        )
      )}
    </TouchableOpacity>
  );

  const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
    <Text style={[styles.sectionHeader, { color: theme.colors.textSecondary }]}>
      {title}
    </Text>
  );

  const formatEnhancementMode = (mode: EnhancementMode): string => {
    const labels: Record<EnhancementMode, string> = {
      original: 'Original',
      auto: 'Auto Enhance',
      blackAndWhite: 'Black & White',
      grayscale: 'Grayscale',
      colorBoost: 'Color Boost',
    };
    return labels[mode];
  };

  const formatExportFormat = (format: ExportFormat): string => {
    return format.toUpperCase();
  };

  const formatExportQuality = (quality: ExportQuality): string => {
    return quality.charAt(0).toUpperCase() + quality.slice(1);
  };

  const showEnhancementPicker = () => {
    const options: EnhancementMode[] = ['auto', 'original', 'blackAndWhite', 'grayscale', 'colorBoost'];
    Alert.alert(
      'Default Enhancement',
      'Choose the default enhancement mode for scanned documents',
      options.map((mode) => ({
        text: formatEnhancementMode(mode),
        onPress: () => updateScanSettings({ defaultEnhancement: mode }),
      }))
    );
  };

  const showFormatPicker = () => {
    const options: ExportFormat[] = ['pdf', 'jpeg', 'png', 'txt'];
    Alert.alert(
      'Default Export Format',
      'Choose the default format for exporting documents',
      options.map((format) => ({
        text: formatExportFormat(format),
        onPress: () => updateScanSettings({ defaultExportFormat: format }),
      }))
    );
  };

  const showQualityPicker = () => {
    const options: ExportQuality[] = ['low', 'medium', 'high', 'maximum'];
    Alert.alert(
      'Default Export Quality',
      'Choose the default quality for exported documents',
      options.map((quality) => ({
        text: formatExportQuality(quality),
        onPress: () => updateScanSettings({ defaultExportQuality: quality }),
      }))
    );
  };

  const totalPages = documents.reduce((acc, doc) => acc + doc.pages.length, 0);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Stats Card */}
      <View style={[styles.statsCard, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: theme.colors.primary }]}>
            {documents.length}
          </Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            Documents
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: theme.colors.borderLight }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: theme.colors.primary }]}>
            {totalPages}
          </Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            Pages
          </Text>
        </View>
      </View>

      {/* Appearance */}
      <SectionHeader title="APPEARANCE" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="moon-outline"
          title="Dark Mode"
          subtitle={isDark ? 'On' : 'Off'}
          rightElement={
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            />
          }
          showChevron={false}
        />
      </View>

      {/* Scanning */}
      <SectionHeader title="SCANNING" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="scan-outline"
          title="Auto Capture"
          subtitle="Automatically capture when document is detected"
          rightElement={
            <Switch
              value={settings.scanSettings.autoCapture}
              onValueChange={(value) => updateScanSettings({ autoCapture: value })}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            />
          }
          showChevron={false}
        />
        <SettingItem
          icon="grid-outline"
          title="Show Grid"
          subtitle="Display alignment grid while scanning"
          rightElement={
            <Switch
              value={settings.scanSettings.showGrid}
              onValueChange={(value) => updateScanSettings({ showGrid: value })}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            />
          }
          showChevron={false}
        />
        <SettingItem
          icon="color-wand-outline"
          title="Default Enhancement"
          subtitle={formatEnhancementMode(settings.scanSettings.defaultEnhancement)}
          onPress={showEnhancementPicker}
        />
      </View>

      {/* Export */}
      <SectionHeader title="EXPORT" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="document-outline"
          title="Default Format"
          subtitle={formatExportFormat(settings.scanSettings.defaultExportFormat)}
          onPress={showFormatPicker}
        />
        <SettingItem
          icon="sparkles-outline"
          title="Default Quality"
          subtitle={formatExportQuality(settings.scanSettings.defaultExportQuality)}
          onPress={showQualityPicker}
        />
      </View>

      {/* Security */}
      <SectionHeader title="SECURITY" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="lock-closed-outline"
          title="App Lock"
          subtitle="Require authentication to open app"
          rightElement={
            <Switch
              value={settings.appLockEnabled}
              onValueChange={handleToggleAppLock}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            />
          }
          showChevron={false}
        />
        {biometricAvailable && (
          <SettingItem
            icon="finger-print-outline"
            title="Biometric Unlock"
            subtitle="Use Face ID or fingerprint"
            rightElement={
              <Switch
                value={settings.biometricEnabled}
                onValueChange={handleToggleBiometric}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                disabled={!settings.appLockEnabled}
              />
            }
            showChevron={false}
          />
        )}
      </View>

      {/* Storage */}
      <SectionHeader title="STORAGE" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="cloud-upload-outline"
          title="Auto Backup"
          subtitle="Automatically backup scans to cloud"
          rightElement={
            <Switch
              value={settings.autoBackup}
              onValueChange={(value) => updateSettings({ autoBackup: value })}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            />
          }
          showChevron={false}
        />
        <SettingItem
          icon="cloud-outline"
          title="Cloud Services"
          subtitle="Connect Google Drive, Dropbox, etc."
          onPress={() => Alert.alert('Coming Soon', 'Cloud service integration will be available in a future update.')}
        />
      </View>

      {/* About */}
      <SectionHeader title="ABOUT" />
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        <SettingItem
          icon="information-circle-outline"
          title="Version"
          subtitle="1.0.0"
          showChevron={false}
        />
        <SettingItem
          icon="star-outline"
          title="Rate App"
          onPress={() => Alert.alert('Thank You!', 'Thanks for your support!')}
        />
        <SettingItem
          icon="help-circle-outline"
          title="Help & Support"
          onPress={() => Alert.alert('Support', 'Email us at support@docscanner.com')}
        />
        <SettingItem
          icon="shield-outline"
          title="Privacy Policy"
          onPress={() => Alert.alert('Privacy', 'Your documents are stored locally on your device.')}
        />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: theme.colors.textTertiary }]}>
          DocScanner Pro
        </Text>
        <Text style={[styles.footerText, { color: theme.colors.textTertiary }]}>
          Made with care
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 14,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 8,
    marginHorizontal: 16,
    letterSpacing: 0.5,
  },
  section: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
    marginTop: 32,
    paddingBottom: 20,
  },
  footerText: {
    fontSize: 13,
    marginBottom: 4,
  },
});
