import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';

/**
 * A post's video. Only its small poster image loads while scrolling; the video
 * itself isn't downloaded until the viewer taps play, which keeps data use low.
 * Videos posted before posters existed show a plain dark tile.
 */
export function PostVideo({ uri, poster }: { uri: string; poster?: string | null }) {
  const [started, setStarted] = useState(false);

  if (started) return <Player uri={uri} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Play video"
      onPress={() => setStarted(true)}
      style={[styles.frame, styles.poster]}>
      {poster ? (
        <>
          <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
        </>
      ) : null}
      <View style={styles.playButton}>
        <Play color="#FFFFFF" fill="#FFFFFF" size={26} />
      </View>
      <ThemedText type="caption" style={styles.hint}>
        Tap to play
      </ThemedText>
    </Pressable>
  );
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri }, (p) => p.play());
  return (
    <VideoView
      player={player}
      style={styles.frame}
      nativeControls
      contentFit="contain"
      fullscreenOptions={{ enable: true }}
      accessibilityLabel="Post video"
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: Radius.control,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  poster: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  playButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  scrim: {
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  hint: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
  },
});
