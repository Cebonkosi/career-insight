export const CONTACT_EMAIL = 'za.careerinsight@gmail.com'
export const PRIVACY_URL = 'https://cebonkosi.github.io/career-insight/privacy-policy.html'
export const DELETE_ACCOUNT_URL = 'https://cebonkosi.github.io/career-insight/delete-account.html'

/** Set once the Google Play listing is live; until then the page says "coming soon". */
export const PLAY_STORE_URL = import.meta.env.VITE_PLAY_STORE_URL || null
export const APP_CTA = PLAY_STORE_URL ? 'Get the app' : 'Get notified'
