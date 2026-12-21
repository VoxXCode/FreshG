import { useRef, useMemo, useEffect, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { MaterialIcons, Feather } from '@expo/vector-icons';
import { generateMapHtml, type MapStorePoint } from '@/utils/map-html';
import type { LocationCoordinates } from '@/types/location';

interface LocationMapProps {
  userLocation: LocationCoordinates | null;
  stores?: MapStorePoint[];
  selectedStoreId?: string | null;
  onSelectStore?: (storeId: string) => void;
  isDarkMode?: boolean;
  height?: number;
}

export default function LocationMap({
  userLocation,
  stores = [],
  selectedStoreId = null,
  onSelectStore,
  isDarkMode = false,
  height = 280,
}: LocationMapProps) {
  const webViewRef = useRef<WebView<object>>(null);

  const htmlContent = useMemo(() => {
    return generateMapHtml({
      userLocation,
      stores,
      selectedStoreId: null,
      isDarkMode,
      zoom: 13,
    });
  }, [userLocation, stores, isDarkMode]);

  const sendMapCommand = useCallback((action: string, extra: Record<string, unknown> = {}) => {
    if (!webViewRef.current) return;
    const payload = JSON.stringify({ action, ...extra });
    webViewRef.current.injectJavaScript(
      `window.handleMapCommand && window.handleMapCommand(${payload}); true;`
    );
  }, []);

  useEffect(() => {
    if (selectedStoreId) {
      sendMapCommand('focusStore', { storeId: selectedStoreId });
    } else {
      sendMapCommand('clearHighlight');
    }
  }, [selectedStoreId, sendMapCommand]);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const payload = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          storeId?: string;
        };
        if (payload?.type === 'selectStore' && payload.storeId && onSelectStore) {
          onSelectStore(payload.storeId);
        }
      } catch {
        // Ignore malformed messages from WebView
      }
    },
    [onSelectStore]
  );

  const handleCenterUser = () => sendMapCommand('centerUser');
  const handleFitNearest = () => sendMapCommand('fitNearest');
  const handleZoomIn = () => sendMapCommand('zoomIn');
  const handleZoomOut = () => sendMapCommand('zoomOut');

  const overlayBg = isDarkMode ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
  const overlayBorder = isDarkMode ? '#334155' : '#e2e8f0';
  const titleColor = isDarkMode ? '#f8fafc' : '#0b1c30';
  const subColor = isDarkMode ? '#94a3b8' : '#64748b';
  const iconColor = isDarkMode ? '#e2e8f0' : '#0b1c30';
  const brandColor = isDarkMode ? '#4ade80' : '#006c49';

  return (
    <View
      style={[
        styles.container,
        {
          height,
          borderColor: isDarkMode ? '#334155' : '#bbcabf',
          backgroundColor: isDarkMode ? '#0f172a' : '#eff4ff',
        },
      ]}
    >
      <WebView<object>
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: htmlContent }}
        style={styles.webview}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={false}
        onMessage={handleMessage}
        renderLoading={() => (
          <View
            style={[
              styles.loadingWrap,
              { backgroundColor: isDarkMode ? '#0f172a' : '#eff4ff' },
            ]}
          >
            <ActivityIndicator size="small" color={brandColor} />
          </View>
        )}
      />

      <View style={[styles.overlayBadge, { backgroundColor: overlayBg, borderColor: overlayBorder }]}>
        <View style={styles.badgeDot} />
        <View>
          <Text style={[styles.badgeTitle, { color: titleColor }]}>Lokasi Saya</Text>
          <Text style={[styles.badgeCoords, { color: subColor }]}>
            {userLocation
              ? `${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)}`
              : 'Menunggu GPS...'}
          </Text>
        </View>
      </View>

      <View style={styles.controlsCol}>
        <TouchableOpacity
          style={[styles.ctrlBtn, { backgroundColor: overlayBg, borderColor: overlayBorder }]}
          onPress={handleCenterUser}
          activeOpacity={0.8}
          accessibilityLabel="Pusatkan ke Lokasi Saya"
        >
          <MaterialIcons name="my-location" size={20} color={brandColor} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.ctrlBtn, { backgroundColor: overlayBg, borderColor: overlayBorder }]}
          onPress={handleFitNearest}
          activeOpacity={0.8}
          accessibilityLabel="Tampilkan Toko Terdekat"
        >
          <MaterialIcons name="zoom-out-map" size={20} color="#0284c7" />
        </TouchableOpacity>

        <View
          style={[styles.zoomGroup, { backgroundColor: overlayBg, borderColor: overlayBorder }]}
        >
          <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomIn} activeOpacity={0.8}>
            <Feather name="plus" size={18} color={iconColor} />
          </TouchableOpacity>
          <View style={[styles.zoomDivider, { backgroundColor: overlayBorder }]} />
          <TouchableOpacity style={styles.zoomBtn} onPress={handleZoomOut} activeOpacity={0.8}>
            <Feather name="minus" size={18} color={iconColor} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingWrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0284c7',
  },
  badgeTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  badgeCoords: {
    fontSize: 10,
    fontWeight: '500',
  },
  controlsCol: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    gap: 8,
  },
  ctrlBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
    borderWidth: 1,
  },
  zoomGroup: {
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
    borderWidth: 1,
  },
  zoomBtn: {
    width: 38,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: {
    height: 1,
  },
});
