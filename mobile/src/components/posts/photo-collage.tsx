import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PhotoViewer } from '@/components/posts/photo-viewer';
import { Fonts, Radius } from '@/constants/theme';

/** Tiles shown in the feed; any further photos are counted on the last tile and open in the viewer. */
const MAX_TILES = 4;

/**
 * A post's photos. One photo fills the frame; two sit side by side; three are
 * one tall photo beside two stacked; four or more make a 2 × 2 grid. Tapping a
 * tile opens every photo, uncropped, full screen.
 */
export function PhotoCollage({ photos }: { photos: string[] }) {
  const [openAt, setOpenAt] = useState<number | null>(null);

  if (photos.length === 1) {
    return (
      <Image source={photos[0]} style={[styles.frame, styles.single]} contentFit="cover" transition={150} accessibilityLabel="Post image" />
    );
  }

  const hidden = photos.length - MAX_TILES;
  const tile = (index: number) => (
    <Pressable
      key={index}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Open photo ${index + 1} of ${photos.length}`}
      onPress={() => setOpenAt(index)}
      style={styles.tile}>
      <Image source={photos[index]} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      {hidden > 0 && index === MAX_TILES - 1 && (
        <View style={[StyleSheet.absoluteFill, styles.more]}>
          <Text style={styles.moreText}>+{hidden}</Text>
        </View>
      )}
    </Pressable>
  );
  // Tiles by column.
  const columns = photos.length === 2 ? [[0], [1]] : photos.length === 3 ? [[0], [1, 2]] : [[0, 2], [1, 3]];

  return (
    <>
      <View style={[styles.frame, styles.grid]}>
        {columns.map((column) => (
          <View key={column[0]} style={styles.column}>
            {column.map(tile)}
          </View>
        ))}
      </View>
      {openAt !== null && <PhotoViewer photos={photos} startAt={openAt} onClose={() => setOpenAt(null)} />}
    </>
  );
}

const GAP = 3;

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: Radius.control,
    overflow: 'hidden',
  },
  single: {
    aspectRatio: 4 / 3,
  },
  grid: {
    aspectRatio: 1,
    flexDirection: 'row',
    gap: GAP,
  },
  column: {
    flex: 1,
    gap: GAP,
  },
  tile: {
    flex: 1,
    overflow: 'hidden',
  },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  moreText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 28,
  },
});
