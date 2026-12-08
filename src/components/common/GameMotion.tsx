import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

const profiles = {
  stamp: { duration: 300, scale: [0.64, 1.12, 1], opacity: [0.5, 1, 1], lift: 7 },
  slide: { duration: 250, scale: [1, 1.06, 1], opacity: [1, 1, 1], lift: 7 },
  flip: { duration: 280, scale: [0.25, 1.12, 1], opacity: [0.65, 1, 1], lift: 0 },
  burst: { duration: 540, scale: [0.35, 1.12, 1.6], opacity: [0.95, 0.7, 0], lift: 0 },
  ripple: { duration: 570, scale: [0.45, 1.14, 1.8], opacity: [0.8, 0.48, 0], lift: 0 },
  reveal: { duration: 360, scale: [0.9, 1.04, 1], opacity: [0.55, 1, 1], lift: 10 },
  pebble: { duration: 170, scale: [0.85, 1.12, 0.58], opacity: [0.8, 1, 0], lift: 11 },
} as const;

type MotionVariant = keyof typeof profiles;

export function useReduceGameMotion() {
  const [reduced, setReduced] = useState(() =>
    Platform.OS === 'web' && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
      const update = (event: MediaQueryListEvent) => setReduced(event.matches);
      query?.addEventListener?.('change', update);
      return () => query?.removeEventListener?.('change', update);
    }
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduced(enabled);
    }).catch(() => {});
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

type GameMotionProps = PropsWithChildren<{
  variant: MotionVariant;
  eventKey?: string | number;
  style?: StyleProp<ViewStyle>;
  fromX?: number;
  fromY?: number;
  duration?: number;
}>;

export function GameMotion({ variant, eventKey, style, fromX = 0, fromY = 0, duration, children }: GameMotionProps) {
  const reduced = useReduceGameMotion();
  const [progress] = useState(() => new Animated.Value(1));
  const profile = profiles[variant];
  const transient = variant === 'burst' || variant === 'ripple' || variant === 'pebble';

  useEffect(() => {
    if (reduced) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: duration ?? profile.duration,
      easing: variant === 'pebble' ? Easing.linear : Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [duration, eventKey, profile.duration, progress, reduced, variant]);

  if (reduced) return transient ? null : <View style={style}>{children}</View>;

  const inputRange = [0, 0.63, 1];
  const scale = progress.interpolate({ inputRange, outputRange: [...profile.scale] });
  return (
    <Animated.View testID={`game-motion-${variant}`} pointerEvents="none" style={[style, {
      opacity: progress.interpolate({ inputRange, outputRange: [...profile.opacity] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [fromX, 0] }) },
        { translateY: progress.interpolate({
          inputRange,
          outputRange: [fromY + (variant === 'reveal' ? profile.lift : 0), fromY * 0.37 - profile.lift, 0],
        }) },
        variant === 'flip' ? { scaleX: scale } : { scale },
      ],
    }]}>
      {children}
    </Animated.View>
  );
}


