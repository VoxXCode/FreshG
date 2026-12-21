import { useCallback, useMemo } from 'react';
import { usePreferences } from '@/context/preferences-context';
import type { AppLanguage } from '@/utils/preferences-storage';

export interface TranslationDictionary {
  tabs: {
    home: string;
    stok: string;
    belanja: string;
    profile: string;
    scanCamera: string;
  };
  common: {
    loadingData: string;
    retrying: string;
    waitMoment: string;
    fetchingLatest: string;
    loadFailedTitle: string;
    loadFailedFallback: string;
    noInternetTitle: string;
    noInternetMsg: string;
    timeoutTitle: string;
    timeoutMsg: string;
    notFoundTitle: string;
    notFoundMsg: string;
    unauthorizedTitle: string;
    unauthorizedMsg: string;
    serverErrorPrefix: string;
    serverErrorMsg: string;
    tryAgain: string;
    noDataTitle: string;
    noDataMsg: string;
    reload: string;
    offlineBanner: string;
    cancel: string;
    save: string;
    saving: string;
    close: string;
    edit: string;
    delete: string;
    attention: string;
    error: string;
  };
  home: {
    addLocationFirst: string;
    selectLocationA11y: string;
    greetingPrefix: string;
    defaultUser: string;
    searchPlaceholder: string;
    notificationCenterA11y: string;
    categories: {
      seeAll: string;
      dairy: string;
      meat: string;
      pantry: string;
      veggies: string;
      fruits: string;
    };
    topPicksTitle: string;
    topPicksSubtitle: string;
    showAll: string;
    recipeNotFound: string;
    noRecipeIdeas: string;
    tryAnotherKeyword: string;
    recipeEmptyMsg: string;
    tipCookSoon: string;
    tipFridgeStock: string;
    tipLeftToday: string;
    tipDaysLeftSuffix: string;
    tipCreatePrefix: string;
    tipMsgPrefix: string;
    tipMsgSuffix: string;
    alertTipHeader: string;
    alertIngredientsHeader: string;
    alertEstCookTime: string;
    alertEstSavings: string;
    openTipsRecipes: string;
    minSuffix: string;
    savePrefix: string;
    bannerDealsBtn: string;
    bannerExploreBtn: string;
  };
  stok: {
    title: string;
    scanA11y: string;
    searchPlaceholder: string;
    tabs: {
      all: string;
      veggies: string;
      meat: string;
      fruits: string;
      dairyEggs: string;
      pantry: string;
      fridge: string;
      freezer: string;
      critical: string;
    };
    expired: string;
    today: string;
    daysUnit: string;
    daysLeftSuffix: string;
    emptyTitle: string;
    emptySearchPrefix: string;
    emptyCategoryMsg: string;
    emptyStockTitle: string;
    emptyStockSub: string;
    addIngredientBtn: string;
    shelfLife: string;
    condition: string;
    quantity: string;
    cookSoon: string;
    freshSuffix: string;
    defaultPortion: string;
    markAsUsed: string;
    findLeftoverRecipes: string;
    editIngredient: string;
    ingredientName: string;
    ingredientNamePlaceholder: string;
    quantityLabel: string;
    quantityPlaceholder: string;
    storageZone: string;
    emptyNameWarning: string;
    deleteTitle: string;
    deleteConfirmPrefix: string;
    deleteConfirmSuffix: string;
    useTitle: string;
    useConfirmPrefix: string;
    useConfirmSuffix: string;
    useConfirmBtn: string;
    notifUpdatedTitle: string;
    notifSavedIn: string;
    notifDeletedTitle: string;
    notifDeletedSubPrefix: string;
    notifDeletedSubSuffix: string;
    notifUsedTitleSuffix: string;
    notifUsedSubPrefix: string;
    notifUsedSubSuffix: string;
  };
  todo: {
    title: string;
    addA11y: string;
    searchPlaceholder: string;
    connectingApi: string;
    loadFailedTitle: string;
    loadErrorFallback: string;
    tryAgain: string;
    emptyTitle: string;
    emptyListTitle: string;
    emptyListSub: string;
    addItemBtn: string;
    emptySearchPrefix: string;
    emptyInstruction: string;
    markIncompleteA11y: string;
    markCompleteA11y: string;
    deleteItemA11y: string;
    addModalTitle: string;
    itemLabel: string;
    itemPlaceholder: string;
    emptyTitleWarning: string;
    addedSuccessTitle: string;
    addedSuccessMsg: string;
    addErrorFallback: string;
    toggleErrorFallback: string;
    deleteErrorFallback: string;
    deleteTitle: string;
    deleteConfirmPrefix: string;
    deleteConfirmSuffix: string;
    saveToList: string;
    presets: string[];
    buyPrefix: string;
    notifAddedTitle: string;
    notifAddedSub: string;
    notifCompletedTitle: string;
    notifCompletedSub: string;
    notifDeletedTitle: string;
    notifDeletedSub: string;
  };
  profile: {
    title: string;
    accountSection: string;
    preferencesSection: string;
    supportSection: string;
    manageProfile: string;
    passwordSecurity: string;
    passwordSecurityMsg: string;
    notifications: string;
    language: string;
    aboutUs: string;
    theme: string;
    themeDark: string;
    themeLight: string;
    location: string;
    helpCenter: string;
    helpCenterMsg: string;
    deviceSensors: string;
    simulation: string;
    logOut: string;
    logoutTitle: string;
    logoutConfirm: string;
    logoutWebConfirm: string;
    footerVersion: string;
    simModalTitle: string;
    simModalSub: string;
    simOptions: {
      normal: { label: string; desc: string };
      offline: { label: string; desc: string };
      err500: { label: string; desc: string };
      timeout: { label: string; desc: string };
      empty: { label: string; desc: string };
    };
    aboutModalTitle: string;
    aboutParagraph1: string;
    aboutParagraph2: string;
    editProfileTitle: string;
    editProfileSub: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    chooseAvatarLabel: string;
    avatarUrlPlaceholder: string;
    emptyNameTitle: string;
    emptyNameMsg: string;
  };
  settings: {
    title: string;
    backA11y: string;
    profileBtn: string;
    sectionHeader: string;
    infoText: string;
    items: {
      general: { title: string; subtitle: string };
      sound: { title: string; subtitle: string };
      vibrate: { title: string; subtitle: string };
      stock: { title: string; subtitle: string };
      recipes: { title: string; subtitle: string };
      shopping: { title: string; subtitle: string };
    };
  };
  security: {
    title: string;
    changePasswordSection: string;
    currentPasswordLabel: string;
    currentPasswordPlaceholder: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    strengthLabel: string;
    strengthWeak: string;
    strengthMedium: string;
    strengthStrong: string;
    saveBtn: string;
    savingBtn: string;
    errAllRequired: string;
    errMinLength: string;
    errMismatch: string;
    errSameAsOld: string;
    changeSuccessMsg: string;
    securitySettingsSection: string;
    biometricTitle: string;
    biometricSub: string;
    newDeviceAlertTitle: string;
    newDeviceAlertSub: string;
    activeDevicesSection: string;
    thisDeviceBadge: string;
    signOutDeviceBtn: string;
    signOutAllBtn: string;
    signOutCurrentTitle: string;
    signOutCurrentMsg: string;
    signOutAllTitle: string;
    signOutAllMsg: string;
    signOutAllSuccess: string;
    noOtherDevicesMsg: string;
    dangerZoneSection: string;
    dangerZoneTitle: string;
    dangerZoneDesc: string;
    deleteAccountBtn: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    deleteConfirmAction: string;
    deletingBtn: string;
    biometricReadyNote: string;
    biometricPinOnlyNote: string;
    changePinBtn: string;
    setupPinTitle: string;
    setupPinDesc: string;
    pinInputLabel: string;
    pinInputPlaceholder: string;
    pinErrSixDigits: string;
    otpVerifyBtn: string;
    quickLoginBtn: string;
    quickLoginPinTitle: string;
    quickLoginPinDesc: string;
    quickLoginPinInvalid: string;
    biometricPromptMsg: string;
    biometricFallbackLabel: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  English: {
    tabs: {
      home: 'Home',
      stok: 'Stock',
      belanja: 'Shopping',
      profile: 'Profile',
      scanCamera: 'Scan Camera',
    },
    common: {
      loadingData: 'Loading data...',
      retrying: 'Retrying...',
      waitMoment: 'Please wait a moment',
      fetchingLatest: 'Fetching latest data from server...',
      loadFailedTitle: 'Failed to Fetch Data',
      loadFailedFallback: 'A server error occurred. Please try again.',
      noInternetTitle: 'No Internet Connection',
      noInternetMsg: 'Check your connection and try again.',
      timeoutTitle: 'Request Timeout',
      timeoutMsg: 'The server took too long to respond. Please try again.',
      notFoundTitle: 'Data Not Found (404)',
      notFoundMsg: 'The requested program or ingredient data is unavailable.',
      unauthorizedTitle: 'Access Denied (401)',
      unauthorizedMsg: 'Your session has expired. Please log in again.',
      serverErrorPrefix: 'Server Error',
      serverErrorMsg: 'The server is currently experiencing issues. Please try again later.',
      tryAgain: 'Try Again',
      noDataTitle: 'No Data Yet',
      noDataMsg: 'No data is available right now.',
      reload: 'Reload',
      offlineBanner: 'Offline Mode • No internet connection',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving...',
      close: 'Close',
      edit: 'Edit',
      delete: 'Delete',
      attention: 'Attention',
      error: 'Error',
    },
    home: {
      addLocationFirst: 'Add your location first',
      selectLocationA11y: 'Select Location',
      greetingPrefix: 'Hello',
      defaultUser: 'User',
      searchPlaceholder: 'Search recipe ideas...',
      notificationCenterA11y: 'Notification Center',
      categories: {
        seeAll: 'See All',
        dairy: 'Dairy',
        meat: 'Meat',
        pantry: 'Pantry',
        veggies: 'Veggies',
        fruits: 'Fruits',
      },
      topPicksTitle: 'Top Picks for You',
      topPicksSubtitle: 'Tasty recipe ideas from fridge leftovers',
      showAll: 'Show All',
      recipeNotFound: 'Recipe Not Found',
      noRecipeIdeas: 'No Recipe Ideas Yet',
      tryAnotherKeyword: 'Try using another leftover ingredient keyword.',
      recipeEmptyMsg: 'Leftover ingredient recipe tips will appear here.',
      tipCookSoon: 'Cook Soon',
      tipFridgeStock: 'Fridge Stock',
      tipLeftToday: 'today',
      tipDaysLeftSuffix: 'days left',
      tipCreatePrefix: 'Create with',
      tipMsgPrefix: 'Ingredient',
      tipMsgSuffix: 'Cook soon so it does not go to waste.',
      alertTipHeader: 'Leftover Ingredient Tip:',
      alertIngredientsHeader: 'Ingredients Used:',
      alertEstCookTime: 'Est. Cook Time:',
      alertEstSavings: 'Est. Savings:',
      openTipsRecipes: 'Open Tips & Recipes',
      minSuffix: 'Min',
      savePrefix: 'Save',
      bannerDealsBtn: 'GRAB THE DEALS',
      bannerExploreBtn: 'EXPLORE',
    },
    stok: {
      title: 'Ingredient Stock',
      scanA11y: 'Add or Scan Ingredient',
      searchPlaceholder: 'Search ingredient stock...',
      tabs: {
        all: 'All',
        veggies: 'Veggies',
        meat: 'Meat',
        fruits: 'Fruits',
        dairyEggs: 'Dairy & Eggs',
        pantry: 'Pantry',
        fridge: 'Fridge',
        freezer: 'Freezer',
        critical: 'Critical (≤2 Days)',
      },
      expired: 'Expired',
      today: 'Today',
      daysUnit: 'Days',
      daysLeftSuffix: 'Days Left',
      emptyTitle: 'No ingredients found',
      emptySearchPrefix: 'No stock matches',
      emptyCategoryMsg: 'Ingredient stock for this category is empty.',
      emptyStockTitle: 'No ingredient stock yet',
      emptyStockSub: 'Add ingredients using the camera/scan button',
      addIngredientBtn: 'Add Ingredient',
      shelfLife: 'Shelf Life',
      condition: 'Condition',
      quantity: 'Quantity',
      cookSoon: 'Cook Soon',
      freshSuffix: '% Fresh',
      defaultPortion: '1 Portion',
      markAsUsed: 'Mark as Used',
      findLeftoverRecipes: 'Find Leftover Recipe Ideas',
      editIngredient: 'Edit Ingredient',
      ingredientName: 'Ingredient Name',
      ingredientNamePlaceholder: 'e.g. Green Spinach',
      quantityLabel: 'Quantity / Portion',
      quantityPlaceholder: 'e.g. 2 Bunches',
      storageZone: 'Storage Zone',
      emptyNameWarning: 'Ingredient name cannot be empty.',
      deleteTitle: 'Delete Ingredient',
      deleteConfirmPrefix: 'Are you sure you want to delete',
      deleteConfirmSuffix: 'from stock?',
      useTitle: 'Mark as Used',
      useConfirmPrefix: 'Has',
      useConfirmSuffix: 'already been used for cooking?',
      useConfirmBtn: 'Yes, Used',
      notifUpdatedTitle: 'Updated',
      notifSavedIn: 'Stored in',
      notifDeletedTitle: 'Deleted',
      notifDeletedSubPrefix: 'Ingredient from',
      notifDeletedSubSuffix: 'has been removed from active stock.',
      notifUsedTitleSuffix: 'Finished Cooking 🍳',
      notifUsedSubPrefix: 'Ingredient from',
      notifUsedSubSuffix: 'has been marked as used.',
    },
    todo: {
      title: 'Shopping List',
      addA11y: 'Add New Shopping Item',
      searchPlaceholder: 'Search shopping list...',
      connectingApi: 'Loading shopping list...',
      loadFailedTitle: 'Failed to Load Data',
      loadErrorFallback: 'An error occurred while loading shopping data.',
      tryAgain: 'Try Again',
      emptyTitle: 'Item not found',
      emptyListTitle: 'Shopping list is empty',
      emptyListSub: 'Tap + button to add an item',
      addItemBtn: 'Add Item',
      emptySearchPrefix: 'No items match',
      emptyInstruction: 'Tap + button to add an item.',
      markIncompleteA11y: 'Mark as incomplete',
      markCompleteA11y: 'Mark as completed',
      deleteItemA11y: 'Delete item',
      addModalTitle: 'Add New Shopping Item',
      itemLabel: 'Item / Task Name',
      itemPlaceholder: 'e.g. Buy 1 Kg Fuji Apples',
      emptyTitleWarning: 'Task or shopping item name is required.',
      addedSuccessTitle: 'Successfully Added',
      addedSuccessMsg: 'has been saved to your shopping list.',
      addErrorFallback: 'Failed to add item.',
      toggleErrorFallback: 'Failed to update status.',
      deleteErrorFallback: 'Failed to delete item from server.',
      deleteTitle: 'Delete Item',
      deleteConfirmPrefix: 'Remove',
      deleteConfirmSuffix: 'from shopping list?',
      saveToList: 'Save to List',
      presets: ['Fresh Veggies', 'Chicken Eggs', 'Beef', 'Pantry Spices'],
      buyPrefix: 'Buy',
      notifAddedTitle: 'New Shopping Item Added',
      notifAddedSub: 'has been added to your shopping list.',
      notifCompletedTitle: 'Shopping Item Purchased ✓',
      notifCompletedSub: 'has been marked completed on your shopping list.',
      notifDeletedTitle: 'Shopping Item Removed',
      notifDeletedSub: 'was removed from the shopping list.',
    },
    profile: {
      title: 'Profile',
      accountSection: 'Account',
      preferencesSection: 'Preferences',
      supportSection: 'Support',
      manageProfile: 'Manage Profile',
      passwordSecurity: 'Password & Security',
      passwordSecurityMsg: 'Your account security is encrypted safely via SecureStore.',
      notifications: 'Notifications',
      language: 'Language',
      aboutUs: 'About Us',
      theme: 'Theme',
      themeDark: 'Dark',
      themeLight: 'Light',
      location: 'Location',
      helpCenter: 'Help Center',
      helpCenterMsg: 'Contact our support team via support@freshg.app or visit our integration docs.',
      deviceSensors: 'Device Sensors',
      simulation: 'Simulation',
      logOut: 'Log Out',
      logoutTitle: 'Confirm Log Out',
      logoutConfirm: 'Are you sure you want to log out? Your login session will end.',
      logoutWebConfirm: 'Are you sure you want to log out of your account?',
      footerVersion: 'FreshG App Version 2.4.1 (Build 2024.11)',
      simModalTitle: 'API & Network Simulation',
      simModalSub: 'Choose a server response scenario to test error handling, timeout, and offline mode:',
      simOptions: {
        normal: { label: 'Normal (200 OK)', desc: 'Request succeeds and data loads normally' },
        offline: { label: 'Offline Mode', desc: 'Test response when internet connection is lost' },
        err500: { label: 'Server Error 500', desc: 'Test HTTP 500 response & crash handling' },
        timeout: { label: 'Timeout Request', desc: 'Test 10s timeout limit & cancellation' },
        empty: { label: 'Empty Data []', desc: 'Test empty array response from server' },
      },
      aboutModalTitle: 'About FreshG',
      aboutParagraph1:
        'FreshG is a smart fridge inventory, fresh grocery planning, and food waste prevention app built with Expo React Native.',
      aboutParagraph2:
        'Developed with async REST API integration, accelerometer & camera sensors, location-based services (LBS), and smart notifications.',
      editProfileTitle: 'Manage Profile',
      editProfileSub:
        'Profile changes are saved to global state and automatically synced across Home, Profile, and Settings.',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'Enter full name',
      emailLabel: 'Email',
      emailPlaceholder: 'Enter email',
      chooseAvatarLabel: 'Choose Profile Photo',
      avatarUrlPlaceholder: 'Or paste profile photo URL',
      emptyNameTitle: 'Empty Name',
      emptyNameMsg: 'Please enter a user name.',
    },
    settings: {
      title: 'Notification Settings',
      backA11y: 'Back',
      profileBtn: 'Profile',
      sectionHeader: 'NOTIFICATION PREFERENCES',
      infoText:
        'FreshG smart notifications help prevent food waste with a daily reminder scheduled at 08:00 AM.',
      items: {
        general: {
          title: 'General Notifications',
          subtitle: 'Receive important information and app system updates',
        },
        sound: {
          title: 'Notification Sound',
          subtitle: 'Play a sound when there is a new alert or message',
        },
        vibrate: {
          title: 'Vibration',
          subtitle: 'Vibrate device when a push notification arrives',
        },
        stock: {
          title: 'Stock & Expiry Alerts',
          subtitle: 'Alerts for food items expiring within ≤2 days',
        },
        recipes: {
          title: 'Daily Recipe Recommendations',
          subtitle: 'Automatic cooking ideas from leftover fridge ingredients',
        },
        shopping: {
          title: 'Weekly Shopping Reminder',
          subtitle: 'Regular reminder to check your shopping checklist',
        },
      },
    },
    security: {
      title: 'Password & Security',
      changePasswordSection: 'CHANGE PASSWORD',
      currentPasswordLabel: 'Current Password',
      currentPasswordPlaceholder: 'Enter current password',
      newPasswordLabel: 'New Password',
      newPasswordPlaceholder: 'Minimum 8 characters',
      confirmPasswordLabel: 'Confirm New Password',
      confirmPasswordPlaceholder: 'Repeat new password',
      strengthLabel: 'Password Strength:',
      strengthWeak: 'Weak',
      strengthMedium: 'Medium',
      strengthStrong: 'Strong',
      saveBtn: 'Save',
      savingBtn: 'Saving...',
      errAllRequired: 'All password fields are required.',
      errMinLength: 'New password must be at least 8 characters.',
      errMismatch: 'New password and confirmation do not match.',
      errSameAsOld: 'New password cannot be the same as your current password.',
      changeSuccessMsg: 'Password updated successfully.',
      securitySettingsSection: 'SECURITY SETTINGS',
      biometricTitle: 'Login with Biometrics / PIN',
      biometricSub: 'Use fingerprint, Face ID, or device PIN for quick access',
      newDeviceAlertTitle: 'New Device Login Alerts',
      newDeviceAlertSub: 'Send a security alert whenever your account signs in on a new device',
      activeDevicesSection: 'ACTIVE DEVICES',
      thisDeviceBadge: 'This Device',
      signOutDeviceBtn: 'Sign out of this device',
      signOutAllBtn: 'Sign out of all devices',
      signOutCurrentTitle: 'Sign Out of This Device',
      signOutCurrentMsg: 'Signing out of this device will end your active session on this screen.',
      signOutAllTitle: 'Sign Out of All Devices',
      signOutAllMsg: 'Remove all other logged-in devices from your account?',
      signOutAllSuccess: 'All other devices have been signed out.',
      noOtherDevicesMsg: 'Only this device is currently active.',
      dangerZoneSection: 'DANGER ZONE',
      dangerZoneTitle: 'Delete Account Permanently',
      dangerZoneDesc: 'Deleting your account will erase your profile, security settings, and active sessions permanently.',
      deleteAccountBtn: 'Delete Account',
      deleteConfirmTitle: 'Confirm Account Deletion',
      deleteConfirmDesc: 'Are you sure you want to delete your account? This action cannot be undone.',
      deleteConfirmAction: 'Yes, Delete Account',
      deletingBtn: 'Deleting...',
      biometricReadyNote: 'Active — Device biometrics & 6-digit PIN enabled.',
      biometricPinOnlyNote: 'Active — 6-digit PIN quick login enabled.',
      changePinBtn: 'Change 6-digit PIN',
      setupPinTitle: 'Set 6-Digit Security PIN',
      setupPinDesc: 'This PIN is used to sign in quickly when biometrics are unavailable (e.g. on browser or emulator).',
      pinInputLabel: '6-Digit PIN',
      pinInputPlaceholder: 'Enter 6 digits (e.g. 123456)',
      pinErrSixDigits: 'PIN must be exactly 6 numeric digits.',
      otpVerifyBtn: 'Verify & Sign In',
      quickLoginBtn: 'Sign in with Biometrics / PIN',
      quickLoginPinTitle: 'Verify Security PIN',
      quickLoginPinDesc: 'Enter your 6-digit security PIN to sign in quickly.',
      quickLoginPinInvalid: 'Incorrect PIN. Please check your 6-digit security PIN.',
      biometricPromptMsg: 'Verify your identity to sign in to FreshG',
      biometricFallbackLabel: 'Use PIN',
    },
  },
  Indonesia: {
    tabs: {
      home: 'Beranda',
      stok: 'Stok',
      belanja: 'Belanja',
      profile: 'Profil',
      scanCamera: 'Scan Kamera',
    },
    common: {
      loadingData: 'Memuat data...',
      retrying: 'Mencoba lagi...',
      waitMoment: 'Mohon tunggu sebentar',
      fetchingLatest: 'Mengambil data terbaru dari server...',
      loadFailedTitle: 'Gagal Mengambil Data',
      loadFailedFallback: 'Terjadi kesalahan pada server. Silakan coba lagi.',
      noInternetTitle: 'Tidak Ada Koneksi Internet',
      noInternetMsg: 'Periksa koneksi Anda dan coba lagi.',
      timeoutTitle: 'Waktu Habis (Timeout)',
      timeoutMsg: 'Server terlalu lama merespons. Silakan coba lagi.',
      notFoundTitle: 'Data Tidak Ditemukan (404)',
      notFoundMsg: 'Data program atau bahan yang dicari tidak tersedia.',
      unauthorizedTitle: 'Akses Ditolak (401)',
      unauthorizedMsg: 'Sesi Anda telah berakhir. Silakan login kembali.',
      serverErrorPrefix: 'Terjadi Kesalahan Server',
      serverErrorMsg: 'Server sedang mengalami gangguan. Silakan coba lagi nanti.',
      tryAgain: 'Coba Lagi',
      noDataTitle: 'Belum Ada Data',
      noDataMsg: 'Belum ada data yang tersedia saat ini.',
      reload: 'Muat Ulang',
      offlineBanner: 'Mode Offline • Tidak ada koneksi internet',
      cancel: 'Batal',
      save: 'Simpan',
      saving: 'Menyimpan...',
      close: 'Tutup',
      edit: 'Edit',
      delete: 'Hapus',
      attention: 'Perhatian',
      error: 'Error',
    },
    home: {
      addLocationFirst: 'Tambah lokasi Anda dulu',
      selectLocationA11y: 'Pilih Lokasi',
      greetingPrefix: 'Halo',
      defaultUser: 'Pengguna',
      searchPlaceholder: 'Cari ide resep masakan...',
      notificationCenterA11y: 'Pusat Notifikasi',
      categories: {
        seeAll: 'Semua',
        dairy: 'Susu',
        meat: 'Daging',
        pantry: 'Bumbu',
        veggies: 'Sayuran',
        fruits: 'Buah',
      },
      topPicksTitle: 'Pilihan Terbaik Untukmu',
      topPicksSubtitle: 'Ide resep lezat dari sisa bahan kulkas',
      showAll: 'Lihat Semua',
      recipeNotFound: 'Resep Tidak Ditemukan',
      noRecipeIdeas: 'Belum Ada Ide Resep',
      tryAnotherKeyword: 'Coba gunakan kata kunci bahan sisa yang lain.',
      recipeEmptyMsg: 'Tips olah bahan sisa kulkas akan ditampilkan di sini.',
      tipCookSoon: 'Segera Masak',
      tipFridgeStock: 'Stok Kulkas',
      tipLeftToday: 'hari ini',
      tipDaysLeftSuffix: 'hari lagi',
      tipCreatePrefix: 'Kreasi',
      tipMsgPrefix: 'Bahan',
      tipMsgSuffix: 'Masak segera agar tidak terbuang sia-sia.',
      alertTipHeader: 'Tips Pengolahan Bahan Sisa:',
      alertIngredientsHeader: 'Bahan yang Dimanfaatkan:',
      alertEstCookTime: 'Estimasi Memasak:',
      alertEstSavings: 'Potensi Hemat:',
      openTipsRecipes: 'Buka Tips & Resep',
      minSuffix: 'Mnt',
      savePrefix: 'Hemat',
      bannerDealsBtn: 'AMBIL PROMO',
      bannerExploreBtn: 'JELAJAHI',
    },
    stok: {
      title: 'Stok Bahan',
      scanA11y: 'Tambah atau Pindai Bahan',
      searchPlaceholder: 'Cari stok bahan makanan...',
      tabs: {
        all: 'Semua',
        veggies: 'Sayuran',
        meat: 'Daging',
        fruits: 'Buah',
        dairyEggs: 'Susu & Telur',
        pantry: 'Bumbu',
        fridge: 'Kulkas',
        freezer: 'Freezer',
        critical: 'Kritis (≤2 Hari)',
      },
      expired: 'Kedaluwarsa',
      today: 'Hari ini',
      daysUnit: 'Hari',
      daysLeftSuffix: 'Hari Lagi',
      emptyTitle: 'Tidak ada bahan ditemukan',
      emptySearchPrefix: 'Tidak ada stok yang cocok dengan kata kunci',
      emptyCategoryMsg: 'Stok bahan makanan untuk kategori ini masih kosong.',
      emptyStockTitle: 'Belum ada stok bahan',
      emptyStockSub: 'Tambahkan bahan lewat tombol kamera/scan',
      addIngredientBtn: 'Tambah Bahan',
      shelfLife: 'Masa Simpan',
      condition: 'Kondisi',
      quantity: 'Jumlah',
      cookSoon: 'Segera Olah',
      freshSuffix: '% Segar',
      defaultPortion: '1 Porsi',
      markAsUsed: 'Tandai Sudah Digunakan',
      findLeftoverRecipes: 'Cari Ide Resep Olahan Sisa',
      editIngredient: 'Edit Bahan',
      ingredientName: 'Nama Bahan',
      ingredientNamePlaceholder: 'Contoh: Bayam Hijau',
      quantityLabel: 'Jumlah / Takaran',
      quantityPlaceholder: 'Contoh: 2 Ikat',
      storageZone: 'Zona Penyimpanan',
      emptyNameWarning: 'Nama bahan tidak boleh kosong.',
      deleteTitle: 'Hapus Bahan',
      deleteConfirmPrefix: 'Apakah Anda yakin ingin menghapus',
      deleteConfirmSuffix: 'dari stok?',
      useTitle: 'Tandai Digunakan',
      useConfirmPrefix: 'Bahan',
      useConfirmSuffix: 'sudah digunakan untuk memasak?',
      useConfirmBtn: 'Ya, Digunakan',
      notifUpdatedTitle: 'Diperbarui',
      notifSavedIn: 'Disimpan di',
      notifDeletedTitle: 'Dihapus',
      notifDeletedSubPrefix: 'Bahan dari',
      notifDeletedSubSuffix: 'telah dihapus dari daftar stok aktif.',
      notifUsedTitleSuffix: 'Selesai Dimasak 🍳',
      notifUsedSubPrefix: 'Bahan dari',
      notifUsedSubSuffix: 'telah ditandai habis digunakan.',
    },
    todo: {
      title: 'Daftar Belanja',
      addA11y: 'Tambah Belanjaan Baru',
      searchPlaceholder: 'Cari daftar belanjaan...',
      connectingApi: 'Memuat daftar belanja...',
      loadFailedTitle: 'Gagal Memuat Data',
      loadErrorFallback: 'Terjadi kesalahan saat memuat daftar belanja.',
      tryAgain: 'Coba Lagi',
      emptyTitle: 'Item tidak ditemukan',
      emptyListTitle: 'Daftar belanja masih kosong',
      emptyListSub: 'Tekan tombol + untuk menambahkan item',
      addItemBtn: 'Tambah Item',
      emptySearchPrefix: 'Tidak ada item yang cocok dengan',
      emptyInstruction: 'Tekan tombol + untuk menambahkan item.',
      markIncompleteA11y: 'Tandai belum selesai',
      markCompleteA11y: 'Tandai selesai',
      deleteItemA11y: 'Hapus item',
      addModalTitle: 'Tambah Belanjaan Baru',
      itemLabel: 'Nama Bahan / Tugas',
      itemPlaceholder: 'Contoh: Beli Apel Fuji 1 Kg',
      emptyTitleWarning: 'Nama tugas atau bahan belanjaan wajib diisi.',
      addedSuccessTitle: 'Sukses Ditambahkan',
      addedSuccessMsg: 'berhasil disimpan ke daftar belanja.',
      addErrorFallback: 'Gagal menambahkan tugas.',
      toggleErrorFallback: 'Gagal memperbarui status.',
      deleteErrorFallback: 'Gagal menghapus item dari server.',
      deleteTitle: 'Hapus Item',
      deleteConfirmPrefix: 'Hapus',
      deleteConfirmSuffix: 'dari daftar belanja?',
      saveToList: 'Simpan ke Daftar',
      presets: ['Sayuran Segar', 'Telur Ayam', 'Daging Sapi', 'Bumbu Dapur'],
      buyPrefix: 'Beli',
      notifAddedTitle: 'Belanjaan Baru Ditambahkan',
      notifAddedSub: 'telah masuk ke daftar belanja Anda.',
      notifCompletedTitle: 'Belanjaan Selesai Dibeli ✓',
      notifCompletedSub: 'telah ditandai selesai pada daftar belanja.',
      notifDeletedTitle: 'Item Belanja Dihapus',
      notifDeletedSub: 'dihapus dari daftar belanja.',
    },
    profile: {
      title: 'Profil',
      accountSection: 'Akun',
      preferencesSection: 'Preferensi',
      supportSection: 'Dukungan',
      manageProfile: 'Kelola Profil',
      passwordSecurity: 'Kata Sandi & Keamanan',
      passwordSecurityMsg: 'Sistem keamanan akun Anda terenkripsi dengan aman via SecureStore.',
      notifications: 'Notifikasi',
      language: 'Bahasa',
      aboutUs: 'Tentang Kami',
      theme: 'Tema',
      themeDark: 'Gelap',
      themeLight: 'Terang',
      location: 'Lokasi',
      helpCenter: 'Pusat Bantuan',
      helpCenterMsg: 'Hubungi tim bantuan kami via email support@freshg.app atau kunjungi dokumentasi integrasi.',
      deviceSensors: 'Sensor Perangkat',
      simulation: 'Simulasi',
      logOut: 'Keluar',
      logoutTitle: 'Konfirmasi Keluar',
      logoutConfirm: 'Apakah Anda yakin ingin keluar dari akun? Sesi login Anda akan diakhiri.',
      logoutWebConfirm: 'Apakah Anda yakin ingin keluar dari akun?',
      footerVersion: 'FreshG Aplikasi Versi 2.4.1 (Build 2024.11)',
      simModalTitle: 'Simulasi API & Jaringan',
      simModalSub: 'Pilih skenario respon server untuk menguji error handling, timeout, dan mode offline pada aplikasi:',
      simOptions: {
        normal: { label: 'Normal (200 OK)', desc: 'Request berhasil dan data termuat normal' },
        offline: { label: 'Mode Offline', desc: 'Uji respon saat koneksi internet terputus' },
        err500: { label: 'Server Error 500', desc: 'Uji respon HTTP 500 & penanganan crash' },
        timeout: { label: 'Timeout Request', desc: 'Uji batas waktu 10 detik & pembatalan' },
        empty: { label: 'Data Kosong []', desc: 'Uji respon array kosong dari server' },
      },
      aboutModalTitle: 'Tentang FreshG',
      aboutParagraph1:
        'FreshG adalah aplikasi pintar manajemen persediaan kulkas, perencanaan belanja segar, dan pencegahan food waste berbasis Expo React Native.',
      aboutParagraph2:
        'Dikembangkan dengan integrasi REST API asinkron, sensor akselerometer & kamera, layanan berbasis lokasi (LBS), serta notifikasi pintar.',
      editProfileTitle: 'Kelola Profil',
      editProfileSub:
        'Perubahan pada profil disimpan ke global state dan otomatis tersinkron ke Home, Profile, dan Settings.',
      fullNameLabel: 'Nama Lengkap',
      fullNamePlaceholder: 'Masukkan nama lengkap',
      emailLabel: 'Email',
      emailPlaceholder: 'Masukkan email',
      chooseAvatarLabel: 'Pilih Foto Profil',
      avatarUrlPlaceholder: 'Atau tempel URL foto profil',
      emptyNameTitle: 'Nama Kosong',
      emptyNameMsg: 'Silakan masukkan nama pengguna.',
    },
    settings: {
      title: 'Pengaturan Notifikasi',
      backA11y: 'Kembali',
      profileBtn: 'Profil',
      sectionHeader: 'PREFERENSI PEMBERITAHUAN',
      infoText:
        'Notifikasi pintar FreshG membantu mencegah makanan terbuang sia-sia dengan jadwal pengingat pukul 08:00 pagi setiap hari.',
      items: {
        general: {
          title: 'Notifikasi Umum',
          subtitle: 'Terima informasi penting dan pembaruan sistem aplikasi',
        },
        sound: {
          title: 'Suara Notifikasi',
          subtitle: 'Bunyikan nada saat ada peringatan atau pesan baru',
        },
        vibrate: {
          title: 'Getaran',
          subtitle: 'Getar perangkat saat notifikasi push masuk',
        },
        stock: {
          title: 'Peringatan Stok & Kedaluwarsa',
          subtitle: 'Peringatan bahan makanan yang mendekati masa kedaluwarsa ≤2 hari',
        },
        recipes: {
          title: 'Rekomendasi Resep Harian',
          subtitle: 'Ide kreasi masakan otomatis dari bahan sisa kulkas Anda',
        },
        shopping: {
          title: 'Pengingat Belanja Mingguan',
          subtitle: 'Pengingat rutin untuk mengecek checklist bahan belanjaan',
        },
      },
    },
    security: {
      title: 'Kata Sandi & Keamanan',
      changePasswordSection: 'UBAH PASSWORD',
      currentPasswordLabel: 'Password Lama',
      currentPasswordPlaceholder: 'Masukkan password lama',
      newPasswordLabel: 'Password Baru',
      newPasswordPlaceholder: 'Minimal 8 karakter',
      confirmPasswordLabel: 'Konfirmasi Password Baru',
      confirmPasswordPlaceholder: 'Ulangi password baru',
      strengthLabel: 'Kekuatan Password:',
      strengthWeak: 'Lemah',
      strengthMedium: 'Sedang',
      strengthStrong: 'Kuat',
      saveBtn: 'Simpan',
      savingBtn: 'Menyimpan...',
      errAllRequired: 'Semua kolom password wajib diisi.',
      errMinLength: 'Password baru minimal harus 8 karakter.',
      errMismatch: 'Konfirmasi password tidak cocok dengan password baru.',
      errSameAsOld: 'Password baru tidak boleh sama dengan password lama.',
      changeSuccessMsg: 'Password berhasil diperbarui.',
      securitySettingsSection: 'PENGATURAN KEAMANAN',
      biometricTitle: 'Login dengan Biometrik / PIN',
      biometricSub: 'Gunakan sidik jari, Face ID, atau PIN perangkat untuk akses cepat',
      newDeviceAlertTitle: 'Notifikasi Login dari Perangkat Baru',
      newDeviceAlertSub: 'Kirim peringatan keamanan saat akun masuk di perangkat baru',
      activeDevicesSection: 'PERANGKAT AKTIF',
      thisDeviceBadge: 'Perangkat Ini',
      signOutDeviceBtn: 'Keluar dari perangkat ini',
      signOutAllBtn: 'Keluar dari semua perangkat',
      signOutCurrentTitle: 'Keluar dari Perangkat Ini',
      signOutCurrentMsg: 'Keluar dari perangkat ini akan mengakhiri sesi aktif Anda dan kembali ke halaman login.',
      signOutAllTitle: 'Keluar dari Semua Perangkat',
      signOutAllMsg: 'Keluarkan semua sesi perangkat lain yang sedang login ke akun ini?',
      signOutAllSuccess: 'Semua perangkat lain berhasil dikeluarkan.',
      noOtherDevicesMsg: 'Hanya perangkat ini yang sedang aktif.',
      dangerZoneSection: 'ZONA BERBAHAYA',
      dangerZoneTitle: 'Hapus Akun Permanen',
      dangerZoneDesc: 'Menghapus akun akan menghapus profil, pengaturan keamanan, dan seluruh sesi aktif secara permanen.',
      deleteAccountBtn: 'Hapus Akun',
      deleteConfirmTitle: 'Konfirmasi Hapus Akun',
      deleteConfirmDesc: 'Apakah Anda yakin ingin menghapus akun secara permanen? Tindakan ini tidak dapat dibatalkan.',
      deleteConfirmAction: 'Ya, Hapus Akun',
      deletingBtn: 'Menghapus...',
      biometricReadyNote: 'Aktif — Biometrik perangkat & PIN 6 digit siap digunakan.',
      biometricPinOnlyNote: 'Aktif — Login cepat dengan PIN 6 digit aktif.',
      changePinBtn: 'Ubah PIN 6 Digit',
      setupPinTitle: 'Atur PIN Keamanan 6 Digit',
      setupPinDesc: 'PIN ini digunakan untuk login cepat ketika biometrik tidak tersedia (misalnya di browser atau emulator).',
      pinInputLabel: 'PIN 6 Digit',
      pinInputPlaceholder: 'Masukkan 6 angka (cth: 123456)',
      pinErrSixDigits: 'PIN harus berupa 6 digit angka.',
      otpVerifyBtn: 'Verifikasi & Masuk',
      quickLoginBtn: 'Masuk dengan Biometrik / PIN',
      quickLoginPinTitle: 'Verifikasi PIN Keamanan',
      quickLoginPinDesc: 'Masukkan PIN keamanan 6 digit untuk masuk dengan cepat.',
      quickLoginPinInvalid: 'PIN salah. Periksa kembali PIN 6 digit Anda.',
      biometricPromptMsg: 'Verifikasi identitas Anda untuk masuk ke FreshG',
      biometricFallbackLabel: 'Gunakan PIN',
    },
  },
};

export function useAppTranslation() {
  const {
    preferences: { language },
    setLanguage,
  } = usePreferences();

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => (prev === 'English' ? 'Indonesia' : 'English'));
  }, [setLanguage]);

  const t = useMemo(() => TRANSLATIONS[language], [language]);

  return {
    language,
    setLanguage,
    toggleLanguage,
    t,
  };
}
