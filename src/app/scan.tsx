import { useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Modal,
  Platform,
  ActivityIndicator,
  TextInput,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useNotificationCenter } from '@/context/notification-context';
import { useIngredients } from '@/hooks/use-ingredients';
import { pluService, type PluItem } from '@/data/services/plu-service';
import {
  CATEGORIES,
  type Category,
  type StorageLocation,
} from '@/types/ingredient';

const C = {
  primary:            '#006c49',
  primaryContainer:   '#10b981',
  onPrimary:          '#ffffff',
  surface:            '#0b1c30',
  surfaceLowest:      '#ffffff',
  onSurface:          '#0b1c30',
  outline:            '#6c7a71',
  error:              '#ba1a1a',
};

function normalizeCategory(raw: string): Category {
  if ((CATEGORIES as string[]).includes(raw)) {
    return raw as Category;
  }
  const lower = raw.toLowerCase();
  if (lower.includes('dairy') || lower.includes('susu') || lower.includes('telur')) return 'Susu & Telur';
  if (lower.includes('daging') || lower.includes('meat') || lower.includes('ikan')) return 'Daging & Olahan';
  if (lower.includes('buah') || lower.includes('fruit')) return 'Buah-buahan';
  if (lower.includes('bumbu') || lower.includes('herb')) return 'Bumbu Dapur';
  if (lower.includes('kering') || lower.includes('kacang') || lower.includes('biji')) return 'Kering';
  return 'Sayuran';
}

export default function CameraScanScreen() {
  const router = useRouter();
  const { addNotification } = useNotificationCenter();
  const { addIngredient } = useIngredients();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torch, setTorch] = useState<boolean>(false);
  const [scanned, setScanned] = useState<boolean>(false);
  const [showPluModal, setShowPluModal] = useState<boolean>(false);
  const [pluQuery, setPluQuery] = useState<string>('');
  const [scannedItem, setScannedItem] = useState<{
    name: string;
    category: Category;
    storageLocation: StorageLocation;
    quantity: string;
    price: string;
    days: number;
    code: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const pluResults = useMemo(() => pluService.search(pluQuery, 30), [pluQuery]);

  const handleSelectPluItem = useCallback((item: PluItem) => {
    const isOrganic = pluQuery.trim().length === 5 && pluQuery.trim().startsWith('9');
    const mapped = pluService.mapToProduce(item, isOrganic);
    setShowPluModal(false);
    setScanned(true);
    setFormError(null);
    setScannedItem({
      name: mapped.name,
      category: normalizeCategory(mapped.category),
      storageLocation: 'Kulkas',
      quantity: '1 Porsi',
      price: '',
      days: mapped.days,
      code: mapped.code,
    });
  }, [pluQuery]);

  const handleOpenManualAdd = useCallback(() => {
    setFormError(null);
    setScanned(true);
    setScannedItem({
      name: '',
      category: 'Sayuran',
      storageLocation: 'Kulkas',
      quantity: '',
      price: '',
      days: 7,
      code: 'MANUAL',
    });
  }, []);

  const handleBarcodeScanned = useCallback((result: BarcodeScanningResult) => {
    if (scanned) return;
    setScanned(true);
    setFormError(null);

    const code = result.data.trim();
    const pluMatch = pluService.findByCode(code);

    if (pluMatch) {
      const mapped = pluService.mapToProduce(pluMatch.item, pluMatch.isOrganic);
      console.log('[Camera] PLU IFPS terdeteksi:', mapped.code, mapped.name);
      setScannedItem({
        name: mapped.name,
        category: normalizeCategory(mapped.category),
        storageLocation: 'Kulkas',
        quantity: '1 Porsi',
        price: '',
        days: mapped.days,
        code: mapped.code,
      });
      return;
    }

    console.log('[Camera] Barcode terdeteksi:', code);
    setScannedItem({
      name: '',
      category: 'Sayuran',
      storageLocation: 'Kulkas',
      quantity: '',
      price: '',
      days: 7,
      code,
    });
  }, [scanned]);

  const handleSaveToStock = async () => {
    if (!scannedItem) return;
    const trimmedName = scannedItem.name.trim();
    if (!trimmedName) {
      setFormError('Nama bahan wajib diisi.');
      return;
    }

    const priceDigits = scannedItem.price.replace(/[^0-9]/g, '');
    const parsedPrice = priceDigits ? Number(priceDigits) : undefined;

    await addIngredient({
      name: trimmedName,
      category: scannedItem.category,
      storageLocation: scannedItem.storageLocation,
      shelfLifeDays: scannedItem.days,
      quantity: scannedItem.quantity.trim() || undefined,
      price: parsedPrice,
    });

    addNotification({
      title: `Restok ${trimmedName} Berhasil`,
      subtitle: `Disimpan di ${scannedItem.storageLocation} • Estimasi tahan +${scannedItem.days} hari.`,
      iconName: 'barcode-scan',
      iconColor: '#064e3b',
      iconBg: '#dcfce7',
      targetScreen: '/stok',
    });

    setScannedItem(null);
    setScanned(false);
    setFormError(null);
    router.replace('/stok');
  };

  const renderModals = () => (
    <>
      <Modal
        visible={showPluModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPluModal(false)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.pluModalCard}>
            <View style={s.pluModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Cari Kode PLU (IFPS)</Text>
                <Text style={s.pluModalSub}>
                  {pluService.getTotalCount()} data resmi buah & sayur segar
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowPluModal(false)}
                style={s.pluCloseBtn}
              >
                <MaterialIcons name="close" size={20} color={C.onSurface} />
              </TouchableOpacity>
            </View>

            <View style={s.pluSearchBox}>
              <MaterialIcons name="search" size={18} color={C.outline} />
              <TextInput
                style={s.pluSearchInput}
                placeholder="Ketik kode PLU (mis. 4011) atau nama (Apple)..."
                placeholderTextColor="#94a3b8"
                value={pluQuery}
                onChangeText={setPluQuery}
                autoCapitalize="none"
              />
              {pluQuery.length > 0 && (
                <TouchableOpacity onPress={() => setPluQuery('')}>
                  <MaterialIcons name="close" size={18} color={C.outline} />
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={pluResults}
              keyExtractor={(item) => item.plu}
              style={s.pluList}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={s.pluEmptyTxt}>
                  Kode PLU atau bahan &ldquo;{pluQuery}&rdquo; tidak ditemukan.
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={s.pluItemRow}
                  activeOpacity={0.75}
                  onPress={() => handleSelectPluItem(item)}
                >
                  <View style={s.pluBadge}>
                    <Text style={s.pluBadgeTxt}>{item.plu}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.pluItemName} numberOfLines={1}>
                      {item.commodity}{item.variety ? ` • ${item.variety}` : ''}
                    </Text>
                    <Text style={s.pluItemMeta} numberOfLines={1}>
                      {item.category}{item.size ? ` • ${item.size}` : ''}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#94a3b8" />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={scannedItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setScanned(false);
          setScannedItem(null);
        }}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalIconWrap}>
              <MaterialIcons name="check-circle" size={40} color={C.primary} />
            </View>

            <Text style={s.modalTitle}>
              {scannedItem?.code === 'MANUAL' ? 'Tambah Bahan ke Stok' : 'Bahan Makanan Terdeteksi!'}
            </Text>
            {scannedItem?.code !== 'MANUAL' && (
              <Text style={s.modalCodeTxt}>Barcode: {scannedItem?.code}</Text>
            )}

            <View style={s.itemInfoBox}>
              <Text style={s.formLabel}>Nama Bahan</Text>
              <TextInput
                style={s.formInput}
                value={scannedItem?.name ?? ''}
                onChangeText={(text) => {
                  setFormError(null);
                  setScannedItem(prev => (prev ? { ...prev, name: text } : null));
                }}
                placeholder="Contoh: Bayam Hijau"
                placeholderTextColor="#94a3b8"
              />

              <Text style={[s.formLabel, { marginTop: 8 }]}>Kategori</Text>
              <View style={s.chipWrapRow}>
                {(['Sayuran', 'Daging & Olahan', 'Buah-buahan', 'Susu & Telur', 'Bumbu Dapur'] as Category[]).map(cat => {
                  const active = scannedItem?.category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[s.selectChip, active && s.selectChipActive]}
                      onPress={() => setScannedItem(prev => (prev ? { ...prev, category: cat } : null))}
                    >
                      <Text style={[s.selectChipTxt, active && s.selectChipTxtActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[s.formLabel, { marginTop: 8 }]}>Lokasi Penyimpanan</Text>
              <View style={s.chipWrapRow}>
                {(['Kulkas', 'Freezer', 'Suhu Ruang'] as StorageLocation[]).map(loc => {
                  const active = scannedItem?.storageLocation === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      style={[s.selectChip, active && s.selectChipActive]}
                      onPress={() => setScannedItem(prev => (prev ? { ...prev, storageLocation: loc } : null))}
                    >
                      <Text style={[s.selectChipTxt, active && s.selectChipTxtActive]}>
                        {loc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[s.formLabel, { marginTop: 8 }]}>Jumlah / Takaran</Text>
              <TextInput
                style={s.formInput}
                value={scannedItem?.quantity ?? ''}
                onChangeText={(text) => setScannedItem(prev => (prev ? { ...prev, quantity: text } : null))}
                placeholder="Contoh: 2 Ikat / 500 Gram"
                placeholderTextColor="#94a3b8"
              />

              <Text style={[s.formLabel, { marginTop: 8 }]}>Harga (Rp, opsional)</Text>
              <TextInput
                style={s.formInput}
                value={scannedItem?.price ?? ''}
                onChangeText={(text) =>
                  setScannedItem(prev =>
                    prev ? { ...prev, price: text.replace(/[^0-9]/g, '') } : null
                  )
                }
                placeholder="Contoh: 25000"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
              />

              <View style={s.expiryRow}>
                <MaterialIcons name="event" size={16} color={C.primary} />
                <Text style={s.expiryTxt}>
                  Estimasi Daya Simpan: +{scannedItem?.days ?? 7} Hari
                </Text>
              </View>
            </View>

            {formError && <Text style={s.formErrTxt}>{formError}</Text>}

            <TouchableOpacity
              style={s.addStockBtn}
              onPress={() => void handleSaveToStock()}
              activeOpacity={0.8}
            >
              <MaterialIcons name="add-circle" size={20} color="#ffffff" />
              <Text style={s.addStockBtnTxt}>Tambahkan ke Stok Kulkas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.scanAgainBtn}
              onPress={() => {
                setScannedItem(null);
                setScanned(false);
                setFormError(null);
              }}
              activeOpacity={0.7}
            >
              <Text style={s.scanAgainBtnTxt}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );

  if (!permission) {
    return (
      <View style={[s.permissionRoot, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={C.primaryContainer} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={s.permissionRoot}>
        <StatusBar barStyle="light-content" />
        <View style={s.permissionContent}>
          <View style={s.permissionIconWrap}>
            <MaterialIcons name="photo-camera" size={48} color={C.primaryContainer} />
          </View>
          <Text style={s.permissionTitle}>Izin Akses Kamera Diperlukan</Text>
          <Text style={s.permissionDesc}>
            FreshG menggunakan sensor kamera perangkat untuk memindai barcode kemasan dan mencatat stok bahan makanan ke dalam kulkas secara otomatis.
          </Text>

          <TouchableOpacity
            style={s.permissionBtn}
            onPress={requestPermission}
            activeOpacity={0.8}
          >
            <MaterialIcons name="check" size={20} color="#ffffff" />
            <Text style={s.permissionBtnTxt}>Izinkan Akses Kamera</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.permissionBtn, { backgroundColor: '#1f385c', marginTop: 10 }]}
            onPress={handleOpenManualAdd}
            activeOpacity={0.8}
          >
            <MaterialIcons name="add-circle-outline" size={20} color="#ffffff" />
            <Text style={s.permissionBtnTxt}>Tambah Bahan Manual</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.permissionBtn, { backgroundColor: '#1f385c', marginTop: 10 }]}
            onPress={() => setShowPluModal(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="search" size={20} color="#ffffff" />
            <Text style={s.permissionBtnTxt}>Cari Kode PLU ({pluService.getTotalCount()})</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.permissionBackBtn}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/');
              }
            }}
            activeOpacity={0.7}
          >
            <Text style={s.permissionBackTxt}>Kembali ke Halaman Sebelumnya</Text>
          </TouchableOpacity>
        </View>
        {renderModals()}
      </SafeAreaView>
    );
  }

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'code128'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />

      <SafeAreaView style={s.overlay} edges={['top', 'bottom']}>
        <View style={s.topBar}>
          <TouchableOpacity
            style={s.iconCircleBtn}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/');
              }
            }}
            activeOpacity={0.8}
          >
            <MaterialIcons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>

          <View style={s.topTitleWrap}>
            <Text style={s.topTitle}>Pemindai Bahan Makanan</Text>
            <Text style={s.topSub}>Arahkan ke barcode atau kemasan</Text>
          </View>

          <View style={s.topActions}>
            <TouchableOpacity
              style={[s.iconCircleBtn, torch && s.iconCircleBtnActive]}
              onPress={() => setTorch(prev => !prev)}
              activeOpacity={0.8}
            >
              <MaterialIcons
                name={torch ? 'flash-on' : 'flash-off'}
                size={22}
                color={torch ? C.primaryContainer : '#ffffff'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={s.iconCircleBtn}
              onPress={() => setFacing(prev => (prev === 'back' ? 'front' : 'back'))}
              activeOpacity={0.8}
            >
              <MaterialIcons name="flip-camera-android" size={22} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.scannerCenter}>
          <View style={s.scanFrame}>
            <View style={[s.corner, s.cornerTL]} />
            <View style={[s.corner, s.cornerTR]} />
            <View style={[s.corner, s.cornerBL]} />
            <View style={[s.corner, s.cornerBR]} />
            <View style={s.scanLaser} />
          </View>
          <Text style={s.scanInstruction}>
            Posisikan barcode atau makanan di dalam kotak
          </Text>
        </View>

        <View style={s.bottomBar}>
          <View style={s.bottomActionRow}>
            <TouchableOpacity
              style={s.simulateScanBtn}
              onPress={handleOpenManualAdd}
              activeOpacity={0.8}
            >
              <MaterialIcons name="add-circle-outline" size={18} color="#ffffff" />
              <Text style={s.simulateScanTxt}>Tambah Manual</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={s.pluSearchBtn}
              onPress={() => setShowPluModal(true)}
              activeOpacity={0.8}
            >
              <MaterialIcons name="search" size={18} color="#ffffff" />
              <Text style={s.simulateScanTxt}>Cari PLU ({pluService.getTotalCount()})</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      {renderModals()}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  permissionRoot: {
    flex: 1,
    backgroundColor: '#0b1c30',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionContent: {
    backgroundColor: '#15253b',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
    borderWidth: 1,
    borderColor: '#233957',
  },
  permissionIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1f385c',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 10,
  },
  permissionDesc: {
    fontSize: 13,
    color: '#bbcabf',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  permissionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primary,
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  permissionBtnTxt: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  permissionBackBtn: {
    marginTop: 16,
    padding: 8,
  },
  permissionBackTxt: {
    fontSize: 13,
    color: '#bbcabf',
    fontWeight: '600',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topTitleWrap: {
    flex: 1,
    marginLeft: 12,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  topSub: {
    fontSize: 11,
    color: '#cbd5e1',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  scannerCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 260,
    height: 260,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: C.primaryContainer,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 12 },
  scanLaser: {
    width: '90%',
    height: 2,
    backgroundColor: '#34d399',
    shadowColor: '#34d399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  scanInstruction: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 20,
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    alignItems: 'center',
  },
  bottomActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  simulateScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 108, 73, 0.85)',
    borderWidth: 1,
    borderColor: '#34d399',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },
  pluSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: '#94a3b8',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },
  simulateScanTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  pluModalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '78%',
    gap: 12,
  },
  pluModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pluModalSub: {
    fontSize: 12,
    color: C.outline,
    marginTop: 2,
  },
  pluCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pluSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  pluSearchInput: {
    flex: 1,
    fontSize: 13,
    color: C.onSurface,
    paddingVertical: 0,
  },
  pluList: {
    maxHeight: 360,
  },
  pluEmptyTxt: {
    textAlign: 'center',
    color: C.outline,
    fontSize: 13,
    paddingVertical: 24,
  },
  pluItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 10,
  },
  pluBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 56,
    alignItems: 'center',
  },
  pluBadgeTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#064e3b',
  },
  pluItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: C.onSurface,
  },
  pluItemMeta: {
    fontSize: 11,
    color: C.outline,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  modalIconWrap: {
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: C.onSurface,
  },
  modalCodeTxt: {
    fontSize: 12,
    color: C.outline,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  itemInfoBox: {
    backgroundColor: '#f8f9ff',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: '#e5eeff',
    gap: 4,
  },
  itemName: {
    fontSize: 17,
    fontWeight: '800',
    color: C.onSurface,
  },
  itemCategory: {
    fontSize: 13,
    color: C.outline,
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  expiryTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: C.primary,
  },
  addStockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primary,
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    marginTop: 8,
  },
  addStockBtnTxt: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  scanAgainBtn: {
    paddingVertical: 10,
  },
  scanAgainBtnTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: C.outline,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: C.onSurface,
    marginBottom: 4,
  },
  formInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: C.onSurface,
  },
  chipWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  selectChipActive: {
    backgroundColor: '#dcfce7',
    borderColor: C.primary,
  },
  selectChipTxt: {
    fontSize: 11,
    fontWeight: '600',
    color: C.outline,
  },
  selectChipTxtActive: {
    color: C.primary,
    fontWeight: '700',
  },
  formErrTxt: {
    fontSize: 12,
    fontWeight: '600',
    color: C.error,
    alignSelf: 'flex-start',
  },
});

