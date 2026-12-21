import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ApiError } from '@/types/api-error';
import { useAppTheme, type AppThemeColors } from '@/context/theme-context';
import { useAppTranslation } from '@/constants/translations';

export function LoadingStateView({
  isRetrying = false,
  message,
}: {
  isRetrying?: boolean;
  message?: string;
}) {
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={s.container}>
      <View style={s.loadingWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={s.stateTitle}>{isRetrying ? t.common.retrying : t.common.loadingData}</Text>
        <Text style={s.stateSub}>
          {message || (isRetrying ? t.common.fetchingLatest : t.common.waitMoment)}
        </Text>
      </View>
    </View>
  );
}

export function ErrorStateView({
  error,
  onRetry,
}: {
  error: ApiError | Error | null;
  onRetry?: () => void;
}) {
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);

  const isApiErr = error instanceof ApiError;
  const isOffline = isApiErr && error.type === 'OFFLINE';
  const isTimeout = isApiErr && error.type === 'TIMEOUT';
  const statusCode = isApiErr ? error.statusCode : undefined;

  let title = t.common.loadFailedTitle;
  let iconName: 'error' | 'wifi-off' | 'access-time' = 'error';
  let defaultMsg = t.common.loadFailedFallback;

  if (isOffline) {
    title = t.common.noInternetTitle;
    iconName = 'wifi-off';
    defaultMsg = t.common.noInternetMsg;
  } else if (isTimeout) {
    title = t.common.timeoutTitle;
    iconName = 'access-time';
    defaultMsg = t.common.timeoutMsg;
  } else if (statusCode === 404) {
    title = t.common.notFoundTitle;
    defaultMsg = t.common.notFoundMsg;
  } else if (statusCode === 401) {
    title = t.common.unauthorizedTitle;
    defaultMsg = t.common.unauthorizedMsg;
  } else if (statusCode && statusCode >= 500) {
    title = `${t.common.serverErrorPrefix} (${statusCode})`;
    defaultMsg = t.common.serverErrorMsg;
  }

  const message = isApiErr ? error.userFriendlyMessage : (error?.message || defaultMsg);

  return (
    <View style={s.container}>
      <View style={s.card}>
        <View style={[s.iconBadge, isOffline ? s.iconBadgeOffline : s.iconBadgeError]}>
          <MaterialIcons name={iconName} size={36} color="#ffffff" />
        </View>

        <Text style={s.errorTitle}>{title}</Text>
        <Text style={s.errorDesc}>{message}</Text>

        {onRetry && (
          <TouchableOpacity style={s.retryBtn} onPress={onRetry} activeOpacity={0.8}>
            <MaterialIcons name="refresh" size={20} color="#ffffff" />
            <Text style={s.retryBtnTxt}>{t.common.tryAgain}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export function EmptyStateView({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const { colors } = useAppTheme();
  const { t } = useAppTranslation();
  const s = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={s.container}>
      <View style={s.card}>
        <View style={s.iconBadgeEmpty}>
          <MaterialCommunityIcons name="inbox-remove-outline" size={36} color={colors.textSecondary} />
        </View>

        <Text style={s.emptyTitle}>{title ?? t.common.noDataTitle}</Text>
        <Text style={s.emptyDesc}>{message ?? t.common.noDataMsg}</Text>

        {onRetry && (
          <TouchableOpacity style={s.retryBtnOutline} onPress={onRetry} activeOpacity={0.8}>
            <MaterialIcons name="refresh" size={18} color={colors.primary} />
            <Text style={s.retryBtnOutlineTxt}>{t.common.reload}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export interface ApiStateViewProps {
  loading: boolean;
  isRetrying?: boolean;
  error: ApiError | Error | null;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  onRetry?: () => void;
  children: React.ReactNode;
}

export function ApiStateView({
  loading,
  isRetrying = false,
  error,
  isEmpty = false,
  emptyTitle,
  emptyMessage,
  onRetry,
  children,
}: ApiStateViewProps) {
  if (loading && !isRetrying) {
    return <LoadingStateView isRetrying={false} />;
  }

  if (error) {
    return <ErrorStateView error={error} onRetry={onRetry} />;
  }

  if (isEmpty) {
    return <EmptyStateView title={emptyTitle} message={emptyMessage} onRetry={onRetry} />;
  }

  return <>{children}</>;
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
    container: {
      paddingVertical: 36,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingVertical: 28,
      paddingHorizontal: 20,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
    },
    loadingWrap: {
      alignItems: 'center',
      paddingVertical: 20,
      gap: 8,
    },
    stateTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
      marginTop: 8,
    },
    stateSub: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    iconBadge: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    iconBadgeError: {
      backgroundColor: colors.error,
    },
    iconBadgeOffline: {
      backgroundColor: '#7c3aed',
    },
    iconBadgeEmpty: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    errorTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.textPrimary,
      textAlign: 'center',
      marginBottom: 8,
    },
    errorDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
      marginBottom: 20,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.textPrimary,
      textAlign: 'center',
      marginBottom: 6,
    },
    emptyDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: 16,
    },
    retryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.error,
      paddingVertical: 12,
      paddingHorizontal: 24,
      borderRadius: 12,
      width: '100%',
      shadowColor: colors.error,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    },
    retryBtnTxt: {
      fontSize: 14,
      fontWeight: '700',
      color: '#ffffff',
    },
    retryBtnOutline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    retryBtnOutlineTxt: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },
  });
}

