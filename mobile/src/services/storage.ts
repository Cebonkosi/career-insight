import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { requireOptionalNativeModule } from 'expo';
import { Platform, TurboModuleRegistry } from 'react-native';

import { supabase } from '@/lib/supabase';

// Limits match the storage buckets set in migration 0004 (UAT POST-012).
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
export const MAX_RECORDING_BYTES = 50 * 1024 * 1024;
/** Post videos: about a minute, and no more than 50 MB after compression (bucket limit, migration 0008). */
export const MAX_POST_VIDEO_SECONDS = 60;
export const MAX_POST_VIDEO_BYTES = 50 * 1024 * 1024;
const POST_VIDEO_BUCKET = 'post-videos';

export class UploadRejected extends Error {}

function extensionFor(mime: string) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov' }[
    mime
  ];
}

/** Throws UploadRejected with a learner-friendly message when the asset isn't allowed. */
export function validateAsset(asset: ImagePickerAsset, kind: 'image' | 'video') {
  const types = kind === 'image' ? IMAGE_TYPES : VIDEO_TYPES;
  const max = kind === 'image' ? MAX_IMAGE_BYTES : MAX_RECORDING_BYTES;
  const mime = asset.mimeType ?? '';
  if (!types.includes(mime)) {
    throw new UploadRejected(
      kind === 'image' ? 'Please choose a JPG, PNG or WebP image.' : 'Please choose an MP4 or MOV video.'
    );
  }
  if (asset.fileSize && asset.fileSize > max) {
    throw new UploadRejected(`That file is too large. The limit is ${Math.round(max / 1024 / 1024)} MB.`);
  }
  return mime;
}

async function assetBytes(asset: Pick<ImagePickerAsset, 'uri'>) {
  if (Platform.OS === 'web') {
    return await (await fetch(asset.uri)).arrayBuffer();
  }
  return await new File(asset.uri).bytes();
}

async function upload(bucket: string, folder: string, asset: Pick<ImagePickerAsset, 'uri'>, mime: string) {
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extensionFor(mime)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, await assetBytes(asset), {
    contentType: mime,
    upsert: false,
  });
  if (error) {
    // The bucket's own type/size limits are the final check.
    throw new UploadRejected(error.message);
  }
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export function uploadPostImage(userId: string, asset: ImagePickerAsset) {
  return upload('public-media', `posts/${userId}`, asset, validateAsset(asset, 'image'));
}

export function uploadAvatar(userId: string, asset: ImagePickerAsset) {
  return upload('public-media', `avatars/${userId}`, asset, validateAsset(asset, 'image'));
}

export function uploadRecording(userId: string, asset: ImagePickerAsset) {
  return upload('recordings', userId, asset, validateAsset(asset, 'video'));
}

/** True when a post media URL points at an uploaded post video rather than an image. */
export function isPostVideoUrl(url: string) {
  return url.includes(`/${POST_VIDEO_BUCKET}/`);
}

/**
 * A video post stores [video URL, poster image URL]; older video posts have no
 * poster. Returns the poster for a post's media, or null.
 */
export function postVideoPoster(mediaUrls: string[] | null | undefined) {
  const [first, second] = mediaUrls ?? [];
  return first && isPostVideoUrl(first) && second && !isPostVideoUrl(second) ? second : null;
}

/**
 * Grabs a still frame from a local video file (about a second in, past any
 * fade from black) as a JPG. Returns null when it can't, e.g. in an app build
 * from before the thumbnail module was added, so posting still works.
 */
export async function makeVideoThumbnail(uri: string) {
  if (Platform.OS === 'web' || !requireOptionalNativeModule('ExpoVideoThumbnails')) return null;
  try {
    const { getThumbnailAsync } = await import('expo-video-thumbnails');
    const frame = await getThumbnailAsync(uri, { time: 1000, quality: 0.7 });
    return frame.uri;
  } catch {
    return null;
  }
}

/** Uploads a video's poster frame next to post images. Never blocks the post: returns null on failure. */
async function uploadVideoPoster(userId: string, thumbnailUri: string | null) {
  if (!thumbnailUri) return null;
  try {
    return await upload('public-media', `posts/${userId}`, { uri: thumbnailUri }, 'image/jpeg');
  } catch {
    return null;
  }
}

/** Checks a picked post video before any work is done on it. */
export function validatePostVideo(asset: ImagePickerAsset) {
  const mime = asset.mimeType ?? '';
  if (mime && !VIDEO_TYPES.includes(mime)) throw new UploadRejected('Please choose an MP4 or MOV video.');
  // Allow a second of slack for videos trimmed to exactly a minute.
  if (asset.duration && asset.duration > (MAX_POST_VIDEO_SECONDS + 1) * 1000) {
    throw new UploadRejected(`Videos can be up to ${MAX_POST_VIDEO_SECONDS} seconds. Trim it in your gallery and try again.`);
  }
}

/**
 * Shrinks a video on the phone (to roughly 720p H.264, like messaging apps do)
 * so uploads and every later view use far less data. Falls back to the
 * original file when compression isn't available, e.g. in Expo Go or an app
 * build from before the compressor was added.
 */
async function compressVideo(uri: string, onProgress?: (progress: number) => void) {
  // Loading the compressor in a build without its native code logs a red error,
  // so check for the native module first and quietly skip compression instead.
  if (Platform.OS === 'web' || !TurboModuleRegistry.get('NitroModules')) return uri;
  try {
    const { Video } = await import('react-native-compressor');
    // preserveMetadata: false also drops the GPS location phones embed in videos.
    return await Video.compress(uri, { compressionMethod: 'auto', preserveMetadata: false }, onProgress);
  } catch {
    return uri;
  }
}

function fileSize(uri: string) {
  if (Platform.OS === 'web') return null;
  try {
    return new File(uri).size;
  } catch {
    return null;
  }
}

/**
 * Compresses then uploads a post video into the uploader's folder, plus a poster
 * frame so feeds can show a preview without downloading the video. Returns the
 * post's media_urls: [video] or [video, poster]. Approved contributors, tutors and admins only.
 */
export async function uploadPostVideo(
  userId: string,
  asset: ImagePickerAsset,
  onProgress?: (progress: number) => void,
  thumbnailUri?: string | null,
) {
  validatePostVideo(asset);
  const thumbnail = thumbnailUri ?? (await makeVideoThumbnail(asset.uri));
  const compressed = await compressVideo(asset.uri, onProgress);
  const size = compressed === asset.uri ? asset.fileSize ?? fileSize(asset.uri) : fileSize(compressed);
  if (size && size > MAX_POST_VIDEO_BYTES) {
    throw new UploadRejected('That video is still larger than 50 MB. Try a shorter clip.');
  }
  // The compressor always writes MP4; an uncompressed original keeps its own type.
  const mime = compressed === asset.uri ? asset.mimeType ?? 'video/mp4' : 'video/mp4';
  const videoUrl = await upload(POST_VIDEO_BUCKET, userId, { uri: compressed }, mime);
  const posterUrl = await uploadVideoPoster(userId, thumbnail);
  return posterUrl ? [videoUrl, posterUrl] : [videoUrl];
}
