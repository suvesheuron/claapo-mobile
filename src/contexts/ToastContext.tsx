/**
 * JS-only toast — no native EventEmitter. Replaces react-native-toast-message
 * to avoid "EventEmitter of undefined" / runtime not ready on startup.
 */
import React, { createContext, useCallback, useContext, useState } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';

const { width } = Dimensions.get('window');

type ToastType = 'success' | 'error' | 'info';
interface ToastOptions {
  type?: ToastType;
  text1: string;
  text2?: string;
}

interface ToastContextValue {
  show: (opts: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION = 3500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [opts, setOpts] = useState<ToastOptions>({ text1: '' });
  const [anim] = useState(() => new Animated.Value(0));

  const show = useCallback((o: ToastOptions) => {
    setOpts({ type: 'info', ...o });
    setVisible(true);
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
    setTimeout(() => {
      Animated.timing(anim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setVisible(false));
    }, TOAST_DURATION);
  }, [anim]);

  const opacity = anim;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });

  const bg = opts.type === 'error' ? '#F40F02' : opts.type === 'success' ? '#22C55E' : '#3B5BDB';

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {visible && (
        <Animated.View
          style={[
            styles.toast,
            { backgroundColor: bg, opacity, transform: [{ translateY }] },
          ]}
        >
          <Text style={styles.text1}>{opts.text1}</Text>
          {opts.text2 ? <Text style={styles.text2}>{opts.text2}</Text> : null}
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) return { show: () => {} };
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  text1: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  text2: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    marginTop: 2,
  },
});
