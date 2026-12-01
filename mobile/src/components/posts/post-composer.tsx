import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Film, ImagePlus, Lock, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { POST_TYPES } from '@/constants/options';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useRole } from '@/hooks/use-role';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/format';
import { MAX_POLL_OPTIONS, MAX_POLL_OPTION_LENGTH, MIN_POLL_OPTIONS, type PostInput } from '@/services/posts';
import {
  MAX_POST_VIDEO_SECONDS,
  UploadRejected,
  isPostVideoUrl,
  makeVideoThumbnail,
  postVideoPoster,
  uploadPostImage,
  uploadPostVideo,
  validateAsset,
  validatePostVideo,
} from '@/services/storage';
import type { Post, PostType } from '@/types/models';

export const MAX_POST_LENGTH = 2000;

type PostComposerProps = {
  initial?: Pick<Post, 'content' | 'post_type' | 'media_urls'>;
  submitLabel: string;
  onSubmit: (input: PostInput) => Promise<void>;
};

/**
 * Post form shared by the Post tab and editing. Categories are only offered to
 * admins and approved contributors and tutors (POST-005). Choosing "Poll" swaps
 * the image picker for 2–4 answer options; a poll's options and category are
 * fixed once published, so editing a poll changes only its question. Approved
 * contributors and tutors can attach a short video instead of an image; it is
 * compressed on the phone before upload to keep data costs down.
 */
export function PostComposer({ initial, submitLabel, onSubmit }: PostComposerProps) {
  const theme = useTheme();
  const { session } = useAuth();
  const { canCategorisePosts, awaitingApproval } = useRole();
  const [content, setContent] = useState(initial?.content ?? '');
  const [postType, setPostType] = useState<PostType | null>(initial?.post_type ?? null);
  const [existingMedia, setExistingMedia] = useState<string | null>(initial?.media_urls?.[0] ?? null);
  // An existing video post's poster frame, kept when the post is edited.
  const [existingPoster, setExistingPoster] = useState<string | null>(() => postVideoPoster(initial?.media_urls));
  // A picked image or video; `picked.type` tells which.
  const [picked, setPicked] = useState<ImagePicker.ImagePickerAsset | null>(null);
  // Still frame of the picked video, shown in the preview and uploaded as its poster.
  const [thumbnail, setThumbnail] = useState<{ video: string; uri: string } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [pollOptions, setPollOptions] = useState<string[]>(() => Array(MIN_POLL_OPTIONS).fill(''));
  const [submitting, setSubmitting] = useState(false);

  const editing = Boolean(initial);
  const editingPoll = initial?.post_type === 'poll';
  const isPoll = postType === 'poll';
  // A new poll can be chosen when creating; an existing post can't switch into or out of being a poll.
  const categories = POST_TYPES.filter((t) => (t.value === 'poll' ? !editing || editingPoll : !editingPoll));

  const trimmed = content.trim();
  const tooLong = content.length > MAX_POST_LENGTH;
  const filledOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const pollReady = !isPoll || editing || filledOptions.length >= MIN_POLL_OPTIONS;

  function setOption(index: number, value: string) {
    setPollOptions((opts) => opts.map((o, i) => (i === index ? value : o)));
  }

  async function pickVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo access needed', 'Allow photo and video access in your device settings to add a video.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: MAX_POST_VIDEO_SECONDS,
      // iOS converts to 720p H.264 while picking; Android is compressed before upload.
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    try {
      validatePostVideo(asset);
      setPicked(asset);
      setExistingMedia(null);
      setExistingPoster(null);
      setThumbnail(null);
      makeVideoThumbnail(asset.uri).then((uri) => {
        if (uri) setThumbnail({ video: asset.uri, uri });
      });
    } catch (error) {
      Alert.alert("That video can't be used", errorMessage(error, 'Please choose another video.'));
    }
  }

  async function pickImage() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo access needed', 'Allow photo access in your device settings to add an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    const asset = result.assets[0];
    try {
      validateAsset(asset, 'image');
      setPicked(asset);
      setExistingMedia(null);
      setExistingPoster(null);
      setThumbnail(null);
    } catch (error) {
      Alert.alert("That image can't be used", errorMessage(error, 'Please choose another image.'));
    }
  }

  async function submit() {
    if (!trimmed || tooLong || !pollReady || !session) return;
    setSubmitting(true);
    try {
      const newPoll = isPoll && !editing && canCategorisePosts;
      let mediaUrls: string[] = !newPoll && existingMedia ? [existingMedia, ...(existingPoster ? [existingPoster] : [])] : [];
      if (!newPoll && picked?.type === 'video') {
        setProgress('Compressing video…');
        mediaUrls = await uploadPostVideo(
          session.user.id,
          picked,
          (p) => setProgress(p >= 1 ? 'Uploading video…' : `Compressing video… ${Math.round(p * 100)}%`),
          thumbnail?.video === picked.uri ? thumbnail.uri : null,
        );
      } else if (!newPoll && picked) {
        mediaUrls = [await uploadPostImage(session.user.id, picked)];
      }
      await onSubmit({
        content: trimmed,
        post_type: canCategorisePosts || editingPoll ? postType : null,
        media_urls: mediaUrls,
        ...(newPoll && { poll_options: filledOptions }),
      });
      setContent('');
      setPostType(null);
      setPollOptions(Array(MIN_POLL_OPTIONS).fill(''));
      setPicked(null);
      setExistingMedia(null);
      setExistingPoster(null);
      setThumbnail(null);
    } catch (error) {
      Alert.alert(
        error instanceof UploadRejected
          ? `That ${picked?.type === 'video' ? 'video' : 'image'} can't be used`
          : 'Could not save your post',
        errorMessage(error, 'Please try again.'),
      );
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  }

  const preview = picked?.uri ?? existingMedia;
  const previewIsVideo = picked ? picked.type === 'video' : Boolean(existingMedia && isPostVideoUrl(existingMedia));
  const seconds = picked?.duration ? Math.round(picked.duration / 1000) : null;
  const videoPoster = picked ? (thumbnail?.video === picked.uri ? thumbnail.uri : null) : existingPoster;

  return (
    <View style={styles.form}>
      <Card style={styles.editor}>
        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder={isPoll ? 'Ask your poll question…' : 'Share a question, a tip or something you learned…'}
          placeholderTextColor={theme.textMuted}
          multiline
          textAlignVertical="top"
          accessibilityLabel={isPoll ? 'Poll question' : 'Post text'}
          style={[styles.input, { color: theme.text }]}
        />
        <ThemedText type="caption" themeColor={tooLong ? 'danger' : 'textMuted'} style={styles.counter}>
          {content.length}/{MAX_POST_LENGTH}
        </ThemedText>
      </Card>

      {isPoll ? (
        editing ? (
          <ThemedText type="caption" themeColor="textMuted">
            Poll options can&apos;t be changed after publishing, so votes stay accurate.
          </ThemedText>
        ) : (
          <View style={styles.categories}>
            <ThemedText type="smallBold">Options</ThemedText>
            {pollOptions.map((option, index) => (
              <View key={index} style={[styles.option, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                <TextInput
                  value={option}
                  onChangeText={(v) => setOption(index, v)}
                  placeholder={`Option ${index + 1}`}
                  placeholderTextColor={theme.textMuted}
                  maxLength={MAX_POLL_OPTION_LENGTH}
                  accessibilityLabel={`Poll option ${index + 1}`}
                  style={[styles.optionInput, { color: theme.text }]}
                />
                {pollOptions.length > MIN_POLL_OPTIONS && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove option ${index + 1}`}
                    hitSlop={10}
                    onPress={() => setPollOptions((opts) => opts.filter((_, i) => i !== index))}>
                    <X color={theme.textSecondary} size={18} />
                  </Pressable>
                )}
              </View>
            ))}
            {pollOptions.length < MAX_POLL_OPTIONS && (
              <Button title="Add option" variant="outline" icon={Plus} onPress={() => setPollOptions((opts) => [...opts, ''])} />
            )}
          </View>
        )
      ) : (
        <>
          {preview ? (
            <View>
              {previewIsVideo ? (
                <View style={[styles.preview, styles.videoPreview]}>
                  {videoPoster && (
                    <Image source={videoPoster} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Video preview" />
                  )}
                  <View style={styles.videoBadge}>
                    <Film color="#FFFFFF" size={28} />
                  </View>
                  <ThemedText type="small" style={styles.videoText}>
                    {seconds ? `Video · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Video attached'}
                  </ThemedText>
                </View>
              ) : (
                <Image source={preview} style={styles.preview} contentFit="cover" accessibilityLabel="Selected image" />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={previewIsVideo ? 'Remove video' : 'Remove image'}
                onPress={() => {
                  setPicked(null);
                  setExistingMedia(null);
                  setExistingPoster(null);
                  setThumbnail(null);
                }}
                style={[styles.removeImage, { backgroundColor: theme.backgroundElement }]}>
                <X color={theme.text} size={18} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.mediaButtons}>
              <Button title="Add an image" variant="outline" icon={ImagePlus} onPress={pickImage} style={styles.flex} />
              {canCategorisePosts && (
                <Button title="Add a video" variant="outline" icon={Film} onPress={pickVideo} style={styles.flex} />
              )}
            </View>
          )}
          <ThemedText type="caption" themeColor="textMuted">
            {canCategorisePosts
              ? `Images: JPG, PNG or WebP, up to 5 MB. Videos: up to ${MAX_POST_VIDEO_SECONDS} seconds, made smaller before upload.`
              : 'JPG, PNG or WebP, up to 5 MB.'}
          </ThemedText>
        </>
      )}

      {canCategorisePosts ? (
        <View style={styles.categories}>
          <ThemedText type="smallBold">Category</ThemedText>
          <View style={styles.chips}>
            {categories.map((t) => (
              <Chip
                key={t.value}
                label={t.label}
                outlined
                selected={postType === t.value}
                onPress={() => !editingPoll && setPostType(postType === t.value ? null : t.value)}
              />
            ))}
          </View>
        </View>
      ) : awaitingApproval ? (
        <View style={styles.lockRow}>
          <Lock color={theme.textMuted} size={14} />
          <ThemedText type="caption" themeColor="textMuted">
            Categories unlock once your account is approved.
          </ThemedText>
        </View>
      ) : null}

      <Button title={submitLabel} onPress={submit} loading={submitting} disabled={!trimmed || tooLong || !pollReady} />
      {progress && (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.progress}>
          {progress}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  editor: {
    padding: Spacing.three,
  },
  input: {
    minHeight: 140,
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 23,
  },
  counter: {
    alignSelf: 'flex-end',
  },
  preview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.card,
  },
  videoPreview: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  videoBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  videoText: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
  },
  mediaButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  progress: {
    textAlign: 'center',
  },
  removeImage: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categories: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
  },
  optionInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 15,
    paddingVertical: Spacing.two,
  },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
});
