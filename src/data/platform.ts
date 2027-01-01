// Cross-platform helpers for file export, PDF generation, document picking, and notifications.
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { sha256Hex } from '../domain/crypto';

export interface PickedDocument {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  uri: string;
  localDataUrl?: string;
  textContent?: string;
  checksum: string;
}

export async function pickUserDocument(): Promise<PickedDocument | null> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    type: [
      'application/pdf',
      'image/*',
      'text/plain',
      'text/csv',
      'text/calendar',
      'application/json',
    ],
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let localDataUrl: string | undefined;
  let textContent: string | undefined;
  let checksumSeed = `${asset.name}|${asset.size ?? 0}|${Date.now()}`;

  try {
    if (Platform.OS === 'web' && asset.file) {
      const file = asset.file;
      if (
        file.type.startsWith('text/') ||
        file.name.endsWith('.csv') ||
        file.name.endsWith('.ics') ||
        file.name.endsWith('.txt') ||
        file.name.endsWith('.json')
      ) {
        textContent = await file.text();
        checksumSeed = textContent.slice(0, 4096) + file.size;
      }
      if (file.size <= 2 * 1024 * 1024) {
        localDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
    } else if (asset.uri) {
      const mime = asset.mimeType ?? '';
      if (mime.startsWith('text/') || asset.name.endsWith('.csv') || asset.name.endsWith('.txt')) {
        textContent = await FileSystem.readAsStringAsync(asset.uri);
        checksumSeed = textContent.slice(0, 4096);
      }
      localDataUrl = asset.uri;
    }
  } catch {
    // Non-fatal: still return metadata
  }

  return {
    fileName: asset.name,
    mimeType: asset.mimeType || 'application/octet-stream',
    fileSizeBytes: asset.size ?? 0,
    uri: asset.uri,
    localDataUrl,
    textContent,
    checksum: sha256Hex(checksumSeed),
  };
}

export async function downloadTextFile(
  fileName: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return true;
    }

    const dir = (FileSystem as unknown as { documentDirectory?: string; cacheDirectory?: string }).documentDirectory ??
      (FileSystem as unknown as { cacheDirectory?: string }).cacheDirectory ?? '';
    const fileUri = `${dir}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, content);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, { mimeType, dialogTitle: fileName });
    }
    return true;
  } catch {
    return false;
  }
}

export async function exportHtmlAsPdf(html: string, fileName = 'attendit-report.pdf'): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const win = window.open('', '_blank', 'width=960,height=720');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
        return true;
      }
      return await downloadTextFile(fileName.replace(/\.pdf$/, '.html'), html, 'text/html;charset=utf-8');
    }

    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: fileName,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  platformMessage: string;
}> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { granted: false, platformMessage: 'Browser notifications are not supported here.' };
    }
    const perm = await window.Notification.requestPermission();
    return {
      granted: perm === 'granted',
      platformMessage:
        perm === 'granted'
          ? 'Browser notifications enabled.'
          : 'Browser notification permission denied.',
    };
  }

  const { status } = await Notifications.requestPermissionsAsync();
  return {
    granted: status === 'granted',
    platformMessage:
      status === 'granted'
        ? 'Push notifications enabled via Expo Notifications.'
        : 'Notification permission not granted.',
  };
}

export async function sendTestNotification(title: string, body: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification(title, { body });
        return true;
      }
      return false;
    }

    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
